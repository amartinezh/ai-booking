import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@agenia/database';
import {
  LIMITES_CRONICOS as L,
  documentoSinCerosIniciales,
  haceMeses,
  leerExamenesExigidos,
  ordenarPorPrioridad,
  seguimientoCronico,
  validarCronicoDelHospital,
  validarPacienteDelListado,
} from '@agenia/shared';
import type {
  CronicoGuardado,
  CronicosInput,
  EstadoCronicosAgente,
  ExamenCronico,
  FilaCronico,
  PacienteDelListado,
} from '@agenia/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { SystemLogService } from '../system-log/system-log.service';

const MS_HORA = 3_600_000;

export interface ListadoCronicos {
  id: string;
  nombre: string;
  personas: number;
  consultadas: number;
  cargadoEn: string;
}

export interface SeguimientoDelListado {
  listado: ListadoCronicos;
  exigidos: ExamenCronico[];
  /** `AAAA-MM-DD` en la hora de la clínica: con qué día se calculó. */
  hoy: string;
  filas: FilaCronico[];
}

/**
 * 🫀 Seguimiento de pacientes crónicos (docs/PLAN_CRONICOS.md).
 *
 * El administrador carga el listado de una EPS; el agente responde, por cada
 * persona, cuándo fue su último control de crónicos y qué exámenes le ordenaron
 * y se hizo. Aquí se cruza eso con las citas de AgenIA. Solo lee del HIS y no
 * le escribe a ningún paciente.
 *
 * Sin listados no se le pide nada al agente: borrar el último apaga la lectura.
 */
@Injectable()
export class ChronicFollowupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    @Optional() private readonly bitacora?: SystemLogService,
  ) {}

  private async hoy(organizationId: string, ahora: Date): Promise<string> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { timezone: true },
    });
    // `en-CA` da AAAA-MM-DD.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: org?.timezone ?? 'America/Bogota',
    }).format(ahora);
  }

  // ── El agente ──────────────────────────────────────────────

  /** GET /mirror/chronic-followup/state */
  async estadoParaElAgente(
    organizationId: string,
    ahora: Date = new Date(),
  ): Promise<EstadoCronicosAgente> {
    const [hoy, filas] = await Promise.all([
      this.hoy(organizationId, ahora),
      this.prisma.chronicPatient.findMany({
        where: {
          organizationId,
          OR: [
            { hisSyncedAt: null },
            {
              hisSyncedAt: {
                lt: new Date(ahora.getTime() - L.refrescoHoras * MS_HORA),
              },
            },
          ],
        },
        // Primero quien nunca se ha consultado; después, el más viejo.
        orderBy: { hisSyncedAt: { sort: 'asc', nulls: 'first' } },
        take: L.pacientesPorVuelta,
        select: { document: true },
      }),
    ]);
    const documentos = [...new Set(filas.map((f) => f.document))];
    return {
      leer: documentos.length > 0,
      documentos,
      desde: haceMeses(hoy, L.mesesHaciaAtras),
    };
  }

  /** POST /mirror/chronic-followup */
  async recibir(
    organizationId: string,
    body: CronicosInput,
    ahora: Date = new Date(),
  ): Promise<{ guardados: number; rechazados: number }> {
    if (
      typeof body?.laboratorioLeido !== 'boolean' ||
      !Array.isArray(body.pacientes) ||
      body.pacientes.length > L.pacientesPorVuelta
    )
      throw new BadRequestException(
        `Se espera laboratorioLeido y hasta ${L.pacientesPorVuelta} pacientes.`,
      );
    const r = { guardados: 0, rechazados: 0 };
    for (const x of body.pacientes) {
      const p = validarCronicoDelHospital(x);
      if (!p) {
        r.rechazados++;
        continue;
      }
      const datos: CronicoGuardado = {
        ultimoControl: p.ultimoControl,
        examenes: p.examenes,
        laboratorioLeido: body.laboratorioLeido,
      };
      // El mismo documento puede estar en dos listados: se actualizan los dos.
      // Uno que ya no está en ninguno no se guarda.
      const { count } = await this.prisma.chronicPatient.updateMany({
        where: { organizationId, document: p.documento },
        data: {
          hisData: this.crypto.encrypt(JSON.stringify(datos)),
          hisSyncedAt: ahora,
        },
      });
      if (count > 0) r.guardados++;
      else r.rechazados++;
    }
    return r;
  }

  // ── El panel (administrador) ───────────────────────────────

  private async exigirEspejo(organizationId: string): Promise<void> {
    const espejo = await this.prisma.hospitalMirrorConfig.findUnique({
      where: { organizationId },
      select: { enabled: true, driverKey: true },
    });
    if (!espejo?.enabled || espejo.driverKey !== 'cnt-sanvicente-anserma')
      throw new ForbiddenException(
        'El seguimiento de crónicos no está disponible para esta clínica.',
      );
  }

  /** GET /chronic-followup/lists */
  async listados(organizationId: string): Promise<ListadoCronicos[]> {
    await this.exigirEspejo(organizationId);
    const [listas, consultadas] = await Promise.all([
      this.prisma.chronicList.findMany({
        where: { organizationId },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          updatedAt: true,
          _count: { select: { patients: true } },
        },
      }),
      this.prisma.chronicPatient.groupBy({
        by: ['listId'],
        where: { organizationId, hisSyncedAt: { not: null } },
        _count: { _all: true },
      }),
    ]);
    const porLista = new Map(consultadas.map((c) => [c.listId, c._count._all]));
    return listas.map((l) => ({
      id: l.id,
      nombre: l.name,
      personas: l._count.patients,
      consultadas: porLista.get(l.id) ?? 0,
      cargadoEn: l.updatedAt.toISOString(),
    }));
  }

  /**
   * POST /chronic-followup/lists — cargar un listado. Con el nombre de uno que
   * ya existe lo reemplaza completo, pero conserva los exámenes exigidos y lo
   * que el hospital ya respondió de quienes siguen.
   */
  async cargar(
    organizationId: string,
    userId: string,
    body: { nombre?: unknown; pacientes?: unknown },
  ): Promise<{ id: string; personas: number }> {
    await this.exigirEspejo(organizationId);
    const nombre =
      typeof body?.nombre === 'string'
        ? body.nombre.trim().replace(/\s+/g, ' ')
        : '';
    if (nombre.length < 3 || nombre.length > 80)
      throw new BadRequestException(
        'El nombre del listado debe tener entre 3 y 80 letras.',
      );
    if (
      !Array.isArray(body.pacientes) ||
      body.pacientes.length === 0 ||
      body.pacientes.length > L.maxPacientes
    )
      throw new BadRequestException(
        `Se esperan entre 1 y ${L.maxPacientes} personas.`,
      );
    const porDocumento = new Map<string, PacienteDelListado>();
    for (const x of body.pacientes) {
      const p = validarPacienteDelListado(x);
      if (!p)
        throw new BadRequestException(
          'El listado trae una persona con datos que no se entienden. Vuelva a cargar el archivo.',
        );
      porDocumento.set(p.documento, p);
    }

    const id = await this.prisma.$transaction(
      async (tx) => {
        const lista = await tx.chronicList.upsert({
          where: { organizationId_name: { organizationId, name: nombre } },
          create: { organizationId, name: nombre, createdByUserId: userId },
          update: { createdByUserId: userId, updatedAt: new Date() },
          select: { id: true },
        });
        const anteriores = await tx.chronicPatient.findMany({
          where: { listId: lista.id },
          select: { document: true, hisData: true, hisSyncedAt: true },
        });
        const his = new Map(anteriores.map((a) => [a.document, a]));
        await tx.chronicPatient.deleteMany({ where: { listId: lista.id } });
        await tx.chronicPatient.createMany({
          data: [...porDocumento.values()].map((p) => ({
            organizationId,
            listId: lista.id,
            document: p.documento,
            listData: this.crypto.encrypt(JSON.stringify(p)),
            hisData: his.get(p.documento)?.hisData ?? null,
            hisSyncedAt: his.get(p.documento)?.hisSyncedAt ?? null,
          })),
        });
        return lista.id;
      },
      { timeout: 30_000 },
    );
    await this.anotar(
      'CHRONIC_LIST_UPLOADED',
      organizationId,
      userId,
      `Cargó el listado de crónicos «${nombre}» (${porDocumento.size} personas).`,
      { listId: id },
    );
    return { id, personas: porDocumento.size };
  }

  private async lista(organizationId: string, id: string) {
    await this.exigirEspejo(organizationId);
    const lista = await this.prisma.chronicList.findFirst({
      where: { id, organizationId },
      select: { id: true, name: true, requiredExams: true, updatedAt: true },
    });
    if (!lista) throw new NotFoundException('El listado no existe.');
    return lista;
  }

  /** GET /chronic-followup/lists/:id — cada persona con su estado de hoy. */
  async seguimiento(
    organizationId: string,
    userId: string,
    id: string,
    ahora: Date = new Date(),
  ): Promise<SeguimientoDelListado> {
    const lista = await this.lista(organizationId, id);
    const exigidos = leerExamenesExigidos(lista.requiredExams);
    const [hoy, personas] = await Promise.all([
      this.hoy(organizationId, ahora),
      this.prisma.chronicPatient.findMany({
        where: { listId: lista.id, organizationId },
        select: {
          id: true,
          document: true,
          listData: true,
          hisData: true,
          hisSyncedAt: true,
        },
      }),
    ]);
    const citas = await this.proximasCitas(
      organizationId,
      personas.map((p) => p.document),
      ahora,
    );
    const filas = personas.map((fila): FilaCronico => {
      const p = JSON.parse(
        this.crypto.decrypt(fila.listData),
      ) as PacienteDelListado;
      const his = fila.hisData
        ? (JSON.parse(this.crypto.decrypt(fila.hisData)) as CronicoGuardado)
        : null;
      return {
        ...seguimientoCronico(p, his, exigidos, hoy),
        id: fila.id,
        documento: fila.document,
        nombre: p.nombre,
        celular: p.celular,
        hipertension: p.hipertension,
        diabetes: p.diabetes,
        enfermedadRenal: p.enfermedadRenal,
        proximoControl: p.proximoControl,
        proximaCita:
          citas.get(documentoSinCerosIniciales(fila.document)) ?? null,
        consultadoEn: fila.hisSyncedAt?.toISOString() ?? null,
        laboratorioLeido: his?.laboratorioLeido ?? false,
      };
    });
    await this.anotar(
      'CHRONIC_LIST_VIEWED',
      organizationId,
      userId,
      `Consultó el seguimiento de crónicos «${lista.name}».`,
      { listId: id },
    );
    return {
      listado: {
        id: lista.id,
        nombre: lista.name,
        personas: filas.length,
        consultadas: filas.filter((f) => f.consultadoEn).length,
        cargadoEn: lista.updatedAt.toISOString(),
      },
      exigidos,
      hoy,
      filas: ordenarPorPrioridad(filas),
    };
  }

  /** La próxima cita vigente de cada documento, con o sin ceros a la izquierda. */
  private async proximasCitas(
    organizationId: string,
    documentos: string[],
    ahora: Date,
  ): Promise<Map<string, { fechaIso: string; servicio: string }>> {
    const r = new Map<string, { fechaIso: string; servicio: string }>();
    if (documentos.length === 0) return r;
    const variantes = [
      ...new Set(documentos.flatMap((d) => [d, documentoSinCerosIniciales(d)])),
    ];
    const citas = await this.prisma.appointment.findMany({
      where: {
        organizationId,
        status: 'SCHEDULED',
        patient: { cedula: { in: variantes } },
        scheduleSlot: { startTime: { gte: ahora } },
      },
      orderBy: { scheduleSlot: { startTime: 'asc' } },
      select: {
        patient: { select: { cedula: true } },
        scheduleSlot: {
          select: { startTime: true, service: { select: { name: true } } },
        },
      },
    });
    for (const c of citas) {
      const d = documentoSinCerosIniciales(c.patient.cedula.trim());
      if (!r.has(d))
        r.set(d, {
          fechaIso: c.scheduleSlot.startTime.toISOString(),
          servicio: c.scheduleSlot.service?.name ?? 'Cita',
        });
    }
    return r;
  }

  /** PATCH /chronic-followup/lists/:id — qué exámenes se exigen. */
  async cambiarExamenes(
    organizationId: string,
    userId: string,
    id: string,
    examenes: unknown,
  ): Promise<{ exigidos: ExamenCronico[] }> {
    const lista = await this.lista(organizationId, id);
    if (!Array.isArray(examenes) || examenes.length === 0)
      throw new BadRequestException('Elija al menos un examen.');
    const exigidos = leerExamenesExigidos(examenes);
    if (exigidos.length !== new Set(examenes).size)
      throw new BadRequestException('Hay un examen que no existe.');
    // `updateMany`: cambiar los exámenes no es volver a cargar el listado, así que
    // la fecha de carga se conserva.
    await this.prisma.chronicList.updateMany({
      where: { id, organizationId },
      data: {
        requiredExams: exigidos as Prisma.InputJsonValue,
        updatedAt: lista.updatedAt,
      },
    });
    await this.anotar(
      'CHRONIC_LIST_CONFIG_CHANGED',
      organizationId,
      userId,
      `Cambió los exámenes exigidos en «${lista.name}» (${exigidos.length}).`,
      { listId: id },
    );
    return { exigidos };
  }

  /** POST /chronic-followup/lists/:id/exported — la descarga a Excel queda anotada. */
  async anotarDescarga(
    organizationId: string,
    userId: string,
    id: string,
    personas: unknown,
  ): Promise<{ ok: true }> {
    const lista = await this.lista(organizationId, id);
    const n = Number.isInteger(personas) ? Number(personas) : 0;
    await this.anotar(
      'CHRONIC_LIST_EXPORTED',
      organizationId,
      userId,
      `Descargó a Excel el seguimiento de crónicos «${lista.name}» (${n} personas).`,
      { listId: id },
    );
    return { ok: true };
  }

  /** DELETE /chronic-followup/lists/:id */
  async borrar(
    organizationId: string,
    userId: string,
    id: string,
  ): Promise<{ ok: true }> {
    const lista = await this.lista(organizationId, id);
    await this.prisma.chronicList.deleteMany({ where: { id, organizationId } });
    await this.anotar(
      'CHRONIC_LIST_DELETED',
      organizationId,
      userId,
      `Borró el listado de crónicos «${lista.name}».`,
      { listId: id },
    );
    return { ok: true };
  }

  private async anotar(
    action: string,
    organizationId: string,
    userId: string,
    message: string,
    metadata: Record<string, string>,
  ): Promise<void> {
    await this.bitacora?.event({
      action,
      message,
      userId,
      organizationId,
      metadata,
    });
  }
}
