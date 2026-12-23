import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@agenia/database';
import {
  EXAMEN_POR_CODIGO,
  LIMITES_CRONICOS as L,
  LIMITES_HISTORIA_CLINICA,
  cronicoDeLasHistorias,
  documentoSinCerosIniciales,
  haceMeses,
  leerExamenesExigidos,
  leerHistoriaEncendida,
  ordenarPorPrioridad,
  resultadosDeCronicos,
  seguimientoCronico,
  unirDelHospital,
  validarCronicoDelHospital,
  validarPacienteDelListado,
} from '@agenia/shared';
import type {
  AntecedentesDelPaciente,
  CronicoGuardado,
  CronicosInput,
  EstadoCronicosAgente,
  ExamenCronico,
  FichaCronica,
  FilaCronico,
  HistoriaClinicaHis,
  PacienteDelListado,
} from '@agenia/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { SystemLogService } from '../system-log/system-log.service';

const MS_HORA = 3_600_000;
const MS_DIA = 24 * MS_HORA;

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
 * También se leen los pacientes con cita cerca, para avisarle al médico que los
 * atiende (`ficha`), pero solo con la historia del hospital encendida. Sin
 * listados y con ella apagada no se le pide nada al agente.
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
    const antesDe = new Date(ahora.getTime() - L.refrescoHoras * MS_HORA);
    const [hoy, conCita, filas] = await Promise.all([
      this.hoy(organizationId, ahora),
      this.conCitaCerca(organizationId, antesDe, ahora),
      this.prisma.chronicPatient.findMany({
        where: {
          organizationId,
          OR: [{ hisSyncedAt: null }, { hisSyncedAt: { lt: antesDe } }],
        },
        // Primero quien nunca se ha consultado; después, el más viejo.
        orderBy: { hisSyncedAt: { sort: 'asc', nulls: 'first' } },
        take: L.pacientesPorVuelta,
        select: { document: true },
      }),
    ]);
    // Primero quien va a consulta: el médico lo abre hoy.
    const documentos = [
      ...new Set([...conCita, ...filas.map((f) => f.document)]),
    ].slice(0, L.pacientesPorVuelta);
    return {
      leer: documentos.length > 0,
      documentos,
      desde: haceMeses(hoy, L.mesesHaciaAtras),
    };
  }

  private async historiaEncendida(organizationId: string): Promise<boolean> {
    const fila = await this.prisma.hospitalMirrorConfig.findUnique({
      where: { organizationId },
      select: { historiaClinica: true },
    });
    return leerHistoriaEncendida(fila?.historiaClinica);
  }

  /** Los mismos a los que se les trae la historia, si les toca lectura. */
  private async conCitaCerca(
    organizationId: string,
    antesDe: Date,
    ahora: Date,
  ): Promise<string[]> {
    if (!(await this.historiaEncendida(organizationId))) return [];
    const { diasAtras, diasAdelante } = LIMITES_HISTORIA_CLINICA;
    const citas = await this.prisma.appointment.findMany({
      where: {
        organizationId,
        status: 'SCHEDULED',
        scheduleSlot: {
          startTime: {
            gte: new Date(ahora.getTime() - diasAtras * MS_DIA),
            lte: new Date(ahora.getTime() + diasAdelante * MS_DIA),
          },
        },
        patient: {
          OR: [
            { chronicData: null },
            { chronicData: { hisSyncedAt: { lt: antesDe } } },
          ],
        },
      },
      orderBy: { scheduleSlot: { startTime: 'asc' } },
      select: { patient: { select: { cedula: true } } },
    });
    return (
      citas
        .map((c) => c.patient.cedula)
        // Con espacios no se reconocería al volver y se pediría sin fin.
        .filter((d) => d && d === d.trim() && d.length <= 20)
    );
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
    const paraElMedico = await this.historiaEncendida(organizationId);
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
      const hisData = this.crypto.encrypt(JSON.stringify(datos));
      // El mismo documento puede estar en dos listados: se actualizan los dos.
      // Uno que ya no está en ninguno, ni es paciente de la clínica, no se guarda.
      const { count } = await this.prisma.chronicPatient.updateMany({
        where: { organizationId, document: p.documento },
        data: { hisData, hisSyncedAt: ahora },
      });
      const fichas = paraElMedico
        ? await this.prisma.patientProfile.findMany({
            where: { organizationId, cedula: p.documento },
            select: { id: true },
          })
        : [];
      for (const { id } of fichas)
        await this.prisma.patientChronicData.upsert({
          where: { patientProfileId: id },
          create: {
            patientProfileId: id,
            organizationId,
            hisData,
            hisSyncedAt: ahora,
          },
          update: { hisData, hisSyncedAt: ahora },
        });
      if (count + fichas.length > 0) r.guardados++;
      else r.rechazados++;
    }
    return r;
  }

  // ── El médico que lo atiende ───────────────────────────────

  /**
   * Lo que se sabe de un paciente como crónico, para el aviso de la atención.
   * Quien llama ya comprobó que la cita sea de ese médico.
   */
  async ficha(
    organizationId: string,
    paciente: { id: string; cedula: string },
    historias: HistoriaClinicaHis[],
    examenes: AntecedentesDelPaciente['examenes'],
    ahora: Date = new Date(),
  ): Promise<FichaCronica> {
    const cedula = paciente.cedula.trim();
    const codigos = [...EXAMEN_POR_CODIGO.keys()];
    const [hoy, leido, enListas, catalogo] = await Promise.all([
      this.hoy(organizationId, ahora),
      this.prisma.patientChronicData.findUnique({
        where: { patientProfileId: paciente.id },
        select: { hisData: true, hisSyncedAt: true },
      }),
      this.prisma.chronicPatient.findMany({
        where: {
          organizationId,
          document: { in: [cedula, documentoSinCerosIniciales(cedula)] },
        },
        select: {
          listData: true,
          hisData: true,
          hisSyncedAt: true,
          list: { select: { name: true, requiredExams: true } },
        },
        // Si está en dos listados, manda el que se cargó de último.
        orderBy: { list: { updatedAt: 'desc' } },
      }),
      this.prisma.clinicalCatalogItem.findMany({
        where: {
          organizationId,
          kind: 'SERVICIO',
          active: true,
          code: { in: codigos },
        },
        select: { code: true, name: true },
      }),
    ]);

    const deHistorias = cronicoDeLasHistorias(historias);
    let hospital = deHistorias.hospital;
    let laboratorioIso: string | null = null;
    for (const f of [leido, ...enListas]) {
      if (!f?.hisData || !f.hisSyncedAt) continue;
      const g = JSON.parse(this.crypto.decrypt(f.hisData)) as CronicoGuardado;
      hospital = unirDelHospital(hospital, g);
      const iso = f.hisSyncedAt.toISOString();
      if (g.laboratorioLeido && iso > (laboratorioIso ?? ''))
        laboratorioIso = iso;
    }

    const ordenables: FichaCronica['ordenables'] = {};
    for (const c of catalogo.sort(
      (a, b) => codigos.indexOf(a.code) - codigos.indexOf(b.code),
    )) {
      const clave = EXAMEN_POR_CODIGO.get(c.code);
      if (clave) ordenables[clave] ??= { codigo: c.code, nombre: c.name };
    }

    let delListado: FichaCronica['delListado'] = null;
    if (enListas[0]) {
      const p = JSON.parse(
        this.crypto.decrypt(enListas[0].listData),
      ) as PacienteDelListado;
      // Sin nombre, documento ni celular: la pantalla no los necesita de aquí.
      delListado = {
        hipertension: p.hipertension,
        diabetes: p.diabetes,
        enfermedadRenal: p.enfermedadRenal,
        ultimoControl: p.ultimoControl,
        proximoControl: p.proximoControl,
        presion: p.presion,
        filtracion: p.filtracion,
        examenes: p.examenes,
      };
    }
    return {
      hoy,
      enfermedades: deHistorias.enfermedades,
      tratamiento: deHistorias.tratamiento,
      hospital,
      laboratorioIso,
      resultados: resultadosDeCronicos(examenes),
      listados: enListas.map((x) => x.list.name),
      delListado,
      exigidos: enListas[0]
        ? leerExamenesExigidos(enListas[0].list.requiredExams)
        : null,
      ordenables,
    };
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
