import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@agenia/database';
import {
  CATALOGOS_CLINICOS,
  LIMITES_CATALOGO,
  LIMITES_HISTORIA_CLINICA,
  asistenteIaEncendido,
  diaLocal,
  esCatalogoClinico,
  leerMedicosEnEnsayo,
  normalizarBusqueda,
  plantillaAtencion,
  revisarAtencion,
  validarContenidoAtencion,
} from '@agenia/shared';
import type {
  CatalogoClinico,
  ContenidoAtencion,
  PlantillaAtencion,
  RenglonCatalogo,
  SexoPaciente,
} from '@agenia/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { SystemLogService } from '../system-log/system-log.service';

const MS_DIA = 86_400_000;

export interface AtencionGuardada {
  plantilla: number;
  estado: 'DRAFT' | 'FINISHED';
  revision: number;
  guardadaIso: string;
  terminadaIso: string | null;
  contenido: ContenidoAtencion;
}

export interface AtencionDeLaCita {
  hoy: string;
  cita: { inicioIso: string; servicio: string | null };
  paciente: {
    nombre: string;
    documento: string;
    sexo: SexoPaciente | null;
    fechaNacimiento: string | null;
    direccion: string | null;
    telefono: string | null;
    eps: string | null;
  };
  /** Cuántos renglones hay para buscar; 0 = el agente no lo ha traído. */
  catalogos: Record<CatalogoClinico, number>;
  /** El Administrador encendió el asistente de IA. */
  asistenteIa: boolean;
  atencion: AtencionGuardada | null;
}

/**
 * 🩺 La atención que escribe el médico en AgenIA
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 2: MODO ENSAYO).
 *
 * ═══ Lo que NO hace ═══
 * No escribe en el hospital, no cambia la cita ni la asistencia, no le avisa a
 * nadie y no es la historia clínica. Lo único que toca es `ClinicalAttention`.
 *
 * ═══ Quién ═══
 * Solo un médico que el Administrador puso en el ensayo (M8), y solo en sus
 * citas vigentes. Se comprueba en CADA llamada: quitarlo del ensayo corta ya.
 *
 * ═══ Dos pestañas ═══
 * Cada guardado trae la revisión sobre la que escribió. Si ya hay otra, se
 * responde 409 y no se pisa nada.
 */
@Injectable()
export class ClinicalAttentionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    @Optional() private readonly bitacora?: SystemLogService,
  ) {}

  private async exigirEnsayo(
    organizationId: string,
    userId: string,
  ): Promise<void> {
    const [config, medico] = await Promise.all([
      this.prisma.hospitalMirrorConfig.findUnique({
        where: { organizationId },
        select: { enabled: true, atencionMedica: true },
      }),
      this.prisma.doctorProfile.findFirst({
        where: { userId, organizationId },
        select: { id: true },
      }),
    ]);
    if (
      !config?.enabled ||
      !medico ||
      !leerMedicosEnEnsayo(config.atencionMedica).includes(medico.id)
    )
      throw new ForbiddenException(
        'La atención médica en AgenIA no está encendida para este médico.',
      );
  }

  private async citaDelMedico(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ) {
    const dias = LIMITES_HISTORIA_CLINICA.accesoDiasDespuesDeLaCita;
    const cita = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        organizationId,
        status: 'SCHEDULED',
        scheduleSlot: {
          doctor: { userId },
          startTime: { gte: new Date(Date.now() - dias * MS_DIA) },
        },
      },
      select: {
        id: true,
        organization: { select: { timezone: true } },
        scheduleSlot: {
          select: {
            startTime: true,
            // El de la cita: un médico puede atender más de un servicio.
            service: { select: { name: true } },
          },
        },
        patient: {
          select: {
            id: true,
            fullName: true,
            cedula: true,
            gender: true,
            dateOfBirth: true,
            address: true,
            whatsappId: true,
            eps: { select: { name: true } },
          },
        },
        eps: { select: { name: true } },
        clinicalAttention: true,
      },
    });
    // La misma respuesta si no existe o es de otro: no se revela cuál.
    if (!cita) throw new NotFoundException('La cita no existe.');
    // La cita pudo pasar a otro médico después de empezar.
    if (
      cita.clinicalAttention &&
      cita.clinicalAttention.doctorUserId !== userId
    )
      throw new ForbiddenException('Esta atención la empezó otro médico.');
    return cita;
  }

  /** Todas las llamadas sobre una cita empiezan igual. */
  private async abrir(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ) {
    await this.exigirEnsayo(organizationId, userId);
    return this.citaDelMedico(organizationId, userId, appointmentId);
  }

  /** GET /clinical-attention/appointments/:id */
  async ver(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ): Promise<AtencionDeLaCita> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    const [syncs, config] = await Promise.all([
      this.prisma.clinicalCatalogSync.findMany({
        where: { organizationId },
        select: { kind: true, count: true },
      }),
      this.prisma.hospitalMirrorConfig.findUnique({
        where: { organizationId },
        select: { atencionMedica: true },
      }),
    ]);
    const a = cita.clinicalAttention;
    if (a)
      await this.anotar(
        organizationId,
        userId,
        'CLINICAL_ATTENTION_OPENED',
        appointmentId,
        'Abrió la atención de ensayo',
      );
    const p = cita.patient;
    return {
      hoy: diaLocal(new Date(), cita.organization?.timezone ?? undefined),
      cita: {
        inicioIso: cita.scheduleSlot.startTime.toISOString(),
        servicio: cita.scheduleSlot.service.name,
      },
      paciente: {
        nombre: p.fullName,
        documento: p.cedula,
        sexo: p.gender === 'M' || p.gender === 'F' ? p.gender : null,
        fechaNacimiento: p.dateOfBirth?.toISOString().slice(0, 10) ?? null,
        direccion: p.address,
        telefono: p.whatsappId,
        eps: cita.eps?.name ?? p.eps?.name ?? null,
      },
      catalogos: Object.fromEntries(
        CATALOGOS_CLINICOS.map((k) => [
          k,
          syncs.find((s) => s.kind === k)?.count ?? 0,
        ]),
      ) as Record<CatalogoClinico, number>,
      asistenteIa: asistenteIaEncendido(config?.atencionMedica),
      atencion: a && {
        plantilla: a.templateCode,
        estado: a.status === 'FINISHED' ? 'FINISHED' : 'DRAFT',
        revision: a.revision,
        guardadaIso: a.updatedAt.toISOString(),
        terminadaIso: a.finishedAt?.toISOString() ?? null,
        contenido: JSON.parse(
          this.crypto.decrypt(a.content),
        ) as ContenidoAtencion,
      },
    };
  }

  /**
   * Lo que el asistente de IA necesita de la atención GUARDADA. Es la misma
   * puerta de siempre: ensayo encendido y cita propia. No anota: lo hace él.
   */
  async contextoDelAsistente(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ): Promise<{
    hoy: string;
    plantilla: PlantillaAtencion;
    contenido: ContenidoAtencion;
    paciente: { nombre: string; documento: string; telefono: string | null };
  }> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    const a = cita.clinicalAttention;
    const plantilla = a && plantillaAtencion(a.templateCode);
    if (!a || !plantilla)
      throw new BadRequestException(
        'Primero elija qué consulta es: el asistente trabaja sobre esa plantilla.',
      );
    return {
      hoy: diaLocal(new Date(), cita.organization?.timezone ?? undefined),
      plantilla,
      contenido: JSON.parse(
        this.crypto.decrypt(a.content),
      ) as ContenidoAtencion,
      paciente: {
        nombre: cita.patient.fullName,
        documento: cita.patient.cedula,
        telefono: cita.patient.whatsappId,
      },
    };
  }

  /** PUT /clinical-attention/appointments/:id — `revision` 0 = la primera vez. */
  async guardar(
    organizationId: string,
    userId: string,
    appointmentId: string,
    body: { plantilla?: unknown; revision?: unknown; contenido?: unknown },
  ): Promise<{ revision: number; guardadaIso: string }> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    const plantilla =
      typeof body?.plantilla === 'number'
        ? plantillaAtencion(body.plantilla)
        : null;
    if (!plantilla) throw new BadRequestException('Plantilla desconocida.');
    if (!Number.isInteger(body.revision))
      throw new BadRequestException('Falta la revisión.');
    const invalido = validarContenidoAtencion(plantilla, body.contenido);
    if (invalido) throw new BadRequestException(`No se guardó: ${invalido}.`);

    const revision = body.revision as number;
    const content = this.crypto.encrypt(JSON.stringify(body.contenido));
    if (!cita.clinicalAttention) {
      if (revision !== 0) throw this.conflicto();
      try {
        const nueva = await this.prisma.clinicalAttention.create({
          data: {
            organizationId,
            appointmentId,
            patientProfileId: cita.patient.id,
            doctorUserId: userId,
            templateCode: plantilla.codigo,
            content,
          },
          select: { revision: true, updatedAt: true },
        });
        await this.anotar(
          organizationId,
          userId,
          'CLINICAL_ATTENTION_STARTED',
          appointmentId,
          `Empezó una atención de ensayo (${plantilla.nombre})`,
        );
        return {
          revision: nueva.revision,
          guardadaIso: nueva.updatedAt.toISOString(),
        };
      } catch (error: unknown) {
        // Otra pestaña la creó en el mismo instante.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        )
          throw this.conflicto();
        throw error;
      }
    }

    const ahora = new Date();
    const { count } = await this.prisma.clinicalAttention.updateMany({
      where: {
        id: cita.clinicalAttention.id,
        revision,
        status: 'DRAFT',
        templateCode: plantilla.codigo,
      },
      data: { content, revision: { increment: 1 }, updatedAt: ahora },
    });
    if (count === 0) throw this.conflicto();
    return { revision: revision + 1, guardadaIso: ahora.toISOString() };
  }

  /**
   * POST …/finish — revisa LO GUARDADO, no lo que diga la pantalla. Con errores
   * responde 422 y la lista; no cambia nada.
   */
  async terminar(
    organizationId: string,
    userId: string,
    appointmentId: string,
    revision: unknown,
  ): Promise<{ revision: number; terminadaIso: string }> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    const a = cita.clinicalAttention;
    if (!a) throw new NotFoundException('No hay una atención empezada.');
    if (a.revision !== revision || a.status !== 'DRAFT') throw this.conflicto();
    const plantilla = plantillaAtencion(a.templateCode);
    if (!plantilla) throw new BadRequestException('Plantilla desconocida.');

    const ahora = new Date();
    const r = revisarAtencion(
      plantilla,
      JSON.parse(this.crypto.decrypt(a.content)) as ContenidoAtencion,
      diaLocal(ahora, cita.organization?.timezone ?? undefined),
    );
    if (r.errores.length > 0)
      throw new UnprocessableEntityException({
        message: 'Faltan datos para terminar.',
        ...r,
      });
    await this.cambiarEstado(a.id, a.revision, 'DRAFT', {
      status: 'FINISHED',
      finishedAt: ahora,
    });
    await this.anotar(
      organizationId,
      userId,
      'CLINICAL_ATTENTION_FINISHED',
      appointmentId,
      `Terminó una atención de ensayo (${plantilla.nombre})`,
    );
    return { revision: a.revision + 1, terminadaIso: ahora.toISOString() };
  }

  /** POST …/reopen — solo existe en ensayo: una historia firmada no se reabre (M2). */
  async reabrir(
    organizationId: string,
    userId: string,
    appointmentId: string,
    revision: unknown,
  ): Promise<{ revision: number }> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    const a = cita.clinicalAttention;
    if (!a) throw new NotFoundException('No hay una atención empezada.');
    if (a.revision !== revision) throw this.conflicto();
    await this.cambiarEstado(a.id, a.revision, 'FINISHED', {
      status: 'DRAFT',
      finishedAt: null,
    });
    await this.anotar(
      organizationId,
      userId,
      'CLINICAL_ATTENTION_REOPENED',
      appointmentId,
      'Volvió a abrir una atención de ensayo',
    );
    return { revision: a.revision + 1 };
  }

  /** DELETE — el médico borra su ensayo; no hay nada de esto en el hospital. */
  async descartar(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ): Promise<void> {
    const cita = await this.abrir(organizationId, userId, appointmentId);
    if (!cita.clinicalAttention) return;
    await this.prisma.clinicalAttention.deleteMany({
      where: { id: cita.clinicalAttention.id, doctorUserId: userId },
    });
    await this.anotar(
      organizationId,
      userId,
      'CLINICAL_ATTENTION_DISCARDED',
      appointmentId,
      'Borró una atención de ensayo',
    );
  }

  /** GET /clinical-attention/catalogs/:kind?q= */
  async buscarEnCatalogo(
    organizationId: string,
    userId: string,
    kind: string,
    q: string,
  ): Promise<RenglonCatalogo[]> {
    await this.exigirEnsayo(organizationId, userId);
    if (!esCatalogoClinico(kind))
      throw new BadRequestException('Catálogo desconocido.');
    const buscado = normalizarBusqueda(String(q ?? '').slice(0, 80));
    if (buscado.length < LIMITES_CATALOGO.minimoParaBuscar) return [];
    // «5%» es un texto, no un comodín de LIKE: Prisma no lo escapa.
    const literal = (t: string) => t.replace(/[\\%_]/g, '\\$&');
    const base = { organizationId, kind, active: true };
    const [empiezan, contienen] = await Promise.all(
      [
        // «I10» primero encuentra el código; las palabras, en cualquier orden.
        { ...base, search: { startsWith: literal(buscado) } },
        {
          ...base,
          AND: buscado
            .split(' ')
            .map((t) => ({ search: { contains: literal(t) } })),
        },
      ].map((where) =>
        this.prisma.clinicalCatalogItem.findMany({
          where,
          orderBy: { name: 'asc' },
          take: LIMITES_CATALOGO.resultados,
          select: { code: true, name: true },
        }),
      ),
    );
    const vistos = new Map(
      [...empiezan, ...contienen].map((x) => [
        x.code,
        { codigo: x.code, nombre: x.name },
      ]),
    );
    return [...vistos.values()].slice(0, LIMITES_CATALOGO.resultados);
  }

  private async cambiarEstado(
    id: string,
    revision: number,
    desde: 'DRAFT' | 'FINISHED',
    data: { status: string; finishedAt: Date | null },
  ): Promise<void> {
    const { count } = await this.prisma.clinicalAttention.updateMany({
      where: { id, revision, status: desde },
      data: { ...data, revision: { increment: 1 } },
    });
    if (count === 0) throw this.conflicto();
  }

  private conflicto(): ConflictException {
    return new ConflictException(
      'La atención cambió en otra ventana. Vuelva a cargar la página.',
    );
  }

  private async anotar(
    organizationId: string,
    userId: string,
    action: string,
    appointmentId: string,
    que: string,
  ): Promise<void> {
    await this.bitacora?.event({
      action,
      message: `${que}, cita ${appointmentId}.`,
      userId,
      organizationId,
      metadata: { appointmentId },
    });
  }
}
