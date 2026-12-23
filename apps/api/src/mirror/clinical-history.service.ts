import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash } from 'crypto';
import {
  LIMITES_HISTORIA_CLINICA as L,
  LIMITES_ANTECEDENTES,
  antecedentesDe,
  contenidoClinicoDeLaHistoria,
  desdeDondeLeer,
  documentoSinCerosIniciales,
  leerHistoriaEncendida,
  tocaLeerPaciente,
  validarHistoriaClinica,
} from '@agenia/shared';
import type {
  AntecedentesDelPaciente,
  EstadoHistoriaAgente,
  FichaCronica,
  HistoriaClinicaHis,
  HistoriaClinicaInput,
  HistoriaClinicaResult,
} from '@agenia/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { SystemLogService } from '../system-log/system-log.service';
import { ChronicFollowupService } from './chronic-followup.service';

const MS_DIA = 86_400_000;

export type AntecedentesDeLaCita = AntecedentesDelPaciente & {
  alDiaDesde: string | null;
  /** `null` = no se pudo armar: lo demás se muestra igual. */
  cronico: FichaCronica | null;
};

export interface HistoriaEnLista {
  id: string;
  hisKey: string;
  parentKey: string | null;
  kind: string;
  attendedAt: string;
  serviceName: string | null;
  doctorName: string | null;
  version: number;
}

/**
 * 🩺 Historia clínica del hospital para el médico que va a atender
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 1: del HIS a AgenIA, solo lectura).
 *
 * ═══ De quién se trae ═══
 * Solo de los pacientes con una cita vigente en AgenIA entre ayer y tres días
 * adelante. Con la lectura apagada no se pide ninguno, y si llega un envío se
 * rechaza: nada clínico entra con el interruptor apagado.
 *
 * ═══ No se cruza ni se pisa ═══
 * Cada historia debe traer el documento del paciente que se pidió. La misma dos
 * veces no se duplica; si cambió en el HIS, sube la versión y la anterior queda
 * en `ClinicalHistoryRevision`.
 *
 * ═══ Quién la ve ═══
 * El médico de una cita vigente con ese paciente, hasta 30 días después de
 * ella. Nadie más, ni el administrador. Cada consulta queda anotada, sin
 * contenido.
 */
@Injectable()
export class ClinicalHistoryService {
  private readonly logger = new Logger(ClinicalHistoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    @Optional() private readonly bitacora?: SystemLogService,
    @Optional() private readonly cronicos?: ChronicFollowupService,
  ) {}

  private async encendida(organizationId: string): Promise<boolean> {
    const fila = await this.prisma.hospitalMirrorConfig.findUnique({
      where: { organizationId },
      select: { historiaClinica: true },
    });
    return leerHistoriaEncendida(fila?.historiaClinica);
  }

  /** GET /mirror/clinical-history/state */
  async estadoParaElAgente(
    organizationId: string,
    ahora: Date = new Date(),
  ): Promise<EstadoHistoriaAgente> {
    if (!(await this.encendida(organizationId)))
      return { leer: false, pacientes: [] };

    const citas = await this.prisma.appointment.findMany({
      where: {
        organizationId,
        status: 'SCHEDULED',
        scheduleSlot: {
          startTime: {
            gte: new Date(ahora.getTime() - L.diasAtras * MS_DIA),
            lte: new Date(ahora.getTime() + L.diasAdelante * MS_DIA),
          },
        },
      },
      // Las citas más próximas primero: son las que el médico va a abrir antes.
      orderBy: { scheduleSlot: { startTime: 'asc' } },
      select: {
        scheduleSlot: { select: { startTime: true } },
        patient: {
          select: {
            id: true,
            cedula: true,
            clinicalHistorySync: { select: { syncedAt: true } },
          },
        },
      },
    });

    const porPaciente = new Map<
      string,
      { documento: string; citas: Date[]; leidoEn: Date | null }
    >();
    for (const c of citas) {
      const p = porPaciente.get(c.patient.id) ?? {
        documento: c.patient.cedula.trim(),
        citas: [],
        leidoEn: c.patient.clinicalHistorySync?.syncedAt ?? null,
      };
      p.citas.push(c.scheduleSlot.startTime);
      porPaciente.set(c.patient.id, p);
    }
    const toca = [...porPaciente.entries()]
      .filter(([, p]) => p.documento && p.documento.length <= 20)
      .filter(([, p]) => tocaLeerPaciente(p.citas, p.leidoEn, ahora))
      // Primero quien nunca se ha leído (el orden por cita se conserva).
      .sort(([, a], [, b]) => Number(!!a.leidoEn) - Number(!!b.leidoEn))
      .slice(0, L.pacientesPorVuelta);
    if (toca.length === 0) return { leer: true, pacientes: [] };

    const guardadas = await this.prisma.clinicalHistoryRecord.findMany({
      where: {
        organizationId,
        patientProfileId: { in: toca.map(([id]) => id) },
      },
      select: { patientProfileId: true, hisKey: true, attendedAt: true },
    });
    return {
      leer: true,
      pacientes: toca.map(([pacienteId, p]) => ({
        pacienteId,
        documento: p.documento,
        // Sin una lectura completa se empieza de nuevo: un envío a medias pudo
        // dejar huecos por debajo de la última guardada.
        desde: p.leidoEn
          ? desdeDondeLeer(
              guardadas
                .filter((g) => g.patientProfileId === pacienteId)
                .map((g) => ({ numero: g.hisKey, fecha: g.attendedAt })),
              ahora,
            )
          : null,
      })),
    };
  }

  /** POST /mirror/clinical-history */
  async recibir(
    organizationId: string,
    body: HistoriaClinicaInput,
  ): Promise<HistoriaClinicaResult> {
    if (!(await this.encendida(organizationId)))
      throw new ForbiddenException(
        'La lectura de historias clínicas está apagada para esta clínica.',
      );
    if (
      typeof body?.pacienteId !== 'string' ||
      typeof body.completo !== 'boolean' ||
      !Array.isArray(body.historias) ||
      body.historias.length > L.maxPorLote
    )
      throw new BadRequestException(
        `Se espera pacienteId, completo y hasta ${L.maxPorLote} historias.`,
      );
    const paciente = await this.prisma.patientProfile.findFirst({
      where: { id: body.pacienteId, organizationId },
      select: { id: true, cedula: true },
    });
    if (!paciente) throw new NotFoundException('El paciente no existe.');
    const documento = documentoSinCerosIniciales(paciente.cedula.trim());

    const r: HistoriaClinicaResult = {
      nuevas: 0,
      actualizadas: 0,
      sinCambios: 0,
      rechazadas: [],
    };
    let fallo = false;
    for (const h of body.historias) {
      const numero = h?.resumen?.historia?.numero;
      const numeroSeguro =
        typeof numero === 'string' ? numero.slice(0, 18) : null;
      const invalida = validarHistoriaClinica(h);
      if (invalida) {
        r.rechazadas.push({ numero: numeroSeguro, motivo: invalida });
        continue;
      }
      if (
        documentoSinCerosIniciales(h.resumen.paciente.documento.trim()) !==
        documento
      ) {
        r.rechazadas.push({
          numero: numeroSeguro,
          motivo: 'es de otro paciente',
        });
        continue;
      }
      try {
        r[await this.guardar(organizationId, paciente.id, h)]++;
      } catch (error: unknown) {
        fallo = true;
        const motivo = error instanceof Error ? error.name : 'error';
        this.logger.error(
          `No se guardó la historia ${numeroSeguro ?? '?'}: ${motivo}`,
        );
        r.rechazadas.push({ numero: numeroSeguro, motivo: 'error al guardar' });
      }
    }

    // Con una que no se pudo guardar el paciente NO queda al día: se reintenta.
    if (body.completo && !fallo) {
      const syncedAt = new Date();
      await this.prisma.clinicalHistorySync.upsert({
        where: { patientProfileId: paciente.id },
        create: { patientProfileId: paciente.id, organizationId, syncedAt },
        update: { syncedAt },
      });
    }
    return r;
  }

  private async guardar(
    organizationId: string,
    patientProfileId: string,
    h: HistoriaClinicaHis,
  ): Promise<'nuevas' | 'actualizadas' | 'sinCambios'> {
    const hisKey = h.resumen.historia.numero;
    const contentHash = createHash('sha256')
      .update(JSON.stringify(contenidoClinicoDeLaHistoria(h)))
      .digest('hex');
    const datos = {
      parentKey: h.padre,
      kind: h.tipo,
      attendedAt: new Date(h.resumen.historia.guardadaIso),
      serviceCode: h.resumen.historia.servicio,
      serviceName: h.resumen.historia.nombreServicio,
      doctorName: h.resumen.medico.nombre,
      contentHash,
    };
    const llave = { organizationId_hisKey: { organizationId, hisKey } };
    const existente = await this.prisma.clinicalHistoryRecord.findUnique({
      where: llave,
      select: {
        id: true,
        contentHash: true,
        version: true,
        content: true,
        patientProfileId: true,
      },
    });
    if (!existente) {
      await this.prisma.clinicalHistoryRecord.create({
        data: {
          ...datos,
          organizationId,
          patientProfileId,
          hisKey,
          content: this.crypto.encryptCompressed(JSON.stringify(h)),
        },
      });
      return 'nuevas';
    }
    // Dos fichas de AgenIA con el mismo documento (con y sin ceros): la historia
    // sigue en la primera; no se mueve en silencio.
    if (existente.contentHash === contentHash) return 'sinCambios';
    await this.prisma.$transaction([
      this.prisma.clinicalHistoryRevision.create({
        data: {
          recordId: existente.id,
          version: existente.version,
          content: existente.content,
        },
      }),
      this.prisma.clinicalHistoryRecord.update({
        where: { id: existente.id },
        data: {
          ...datos,
          content: this.crypto.encryptCompressed(JSON.stringify(h)),
          version: { increment: 1 },
        },
      }),
    ]);
    return 'actualizadas';
  }

  /** La cita da el acceso: vigente, de ESE médico y no más vieja que 30 días. */
  private async citaDelMedico(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ) {
    const cita = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        organizationId,
        status: 'SCHEDULED',
        scheduleSlot: {
          doctor: { userId },
          startTime: {
            gte: new Date(Date.now() - L.accesoDiasDespuesDeLaCita * MS_DIA),
          },
        },
      },
      select: {
        id: true,
        patient: {
          select: {
            id: true,
            fullName: true,
            cedula: true,
            clinicalHistorySync: { select: { syncedAt: true } },
          },
        },
      },
    });
    // La misma respuesta si no existe o es de otro: no se revela cuál.
    if (!cita) throw new NotFoundException('La cita no existe.');
    return cita;
  }

  /** GET /clinical-history/appointments/:id */
  async listarPorCita(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ): Promise<{
    encendida: boolean;
    paciente: { nombre: string; documento: string };
    alDiaDesde: string | null;
    historias: HistoriaEnLista[];
  }> {
    const cita = await this.citaDelMedico(
      organizationId,
      userId,
      appointmentId,
    );
    const [encendida, filas] = await Promise.all([
      this.encendida(organizationId),
      this.prisma.clinicalHistoryRecord.findMany({
        where: { organizationId, patientProfileId: cita.patient.id },
        orderBy: { attendedAt: 'desc' },
        take: 500,
        select: {
          id: true,
          hisKey: true,
          parentKey: true,
          kind: true,
          attendedAt: true,
          serviceName: true,
          doctorName: true,
          version: true,
        },
      }),
    ]);
    await this.anotar(
      organizationId,
      userId,
      `Consultó la lista de historias del hospital de la cita ${appointmentId}.`,
      { appointmentId },
    );
    return {
      encendida,
      paciente: {
        nombre: cita.patient.fullName,
        documento: cita.patient.cedula,
      },
      alDiaDesde:
        cita.patient.clinicalHistorySync?.syncedAt.toISOString() ?? null,
      historias: filas.map((f) => ({
        ...f,
        attendedAt: f.attendedAt.toISOString(),
      })),
    };
  }

  /** GET /clinical-history/appointments/:id/records/:recordId */
  async abrir(
    organizationId: string,
    userId: string,
    appointmentId: string,
    recordId: string,
  ): Promise<HistoriaClinicaHis> {
    const cita = await this.citaDelMedico(
      organizationId,
      userId,
      appointmentId,
    );
    const fila = await this.prisma.clinicalHistoryRecord.findFirst({
      where: {
        id: recordId,
        organizationId,
        patientProfileId: cita.patient.id,
      },
      select: { hisKey: true, content: true },
    });
    if (!fila) throw new NotFoundException('La historia no existe.');
    const historia = JSON.parse(
      this.crypto.decryptCompressed(fila.content),
    ) as HistoriaClinicaHis;
    await this.anotar(
      organizationId,
      userId,
      `Abrió la historia ${fila.hisKey} del hospital desde la cita ${appointmentId}.`,
      { appointmentId, recordId, hisKey: fila.hisKey },
    );
    return historia;
  }

  /**
   * GET /clinical-history/appointments/:id/background — las alergias y los
   * exámenes que el hospital ya tiene escritos, y si es un paciente crónico. Se
   * sacan al pedirlos: nada de esto se guarda aparte. Sin las notas de
   * enfermería, que no los traen.
   */
  async antecedentesDeLaCita(
    organizationId: string,
    userId: string,
    appointmentId: string,
  ): Promise<AntecedentesDeLaCita> {
    const cita = await this.citaDelMedico(
      organizationId,
      userId,
      appointmentId,
    );
    const filas = await this.prisma.clinicalHistoryRecord.findMany({
      where: {
        organizationId,
        patientProfileId: cita.patient.id,
        kind: { not: 'NEN' },
      },
      orderBy: { attendedAt: 'desc' },
      take: LIMITES_ANTECEDENTES.atenciones,
      select: { attendedAt: true, doctorName: true, content: true },
    });
    const historias = filas.map(
      (f) =>
        JSON.parse(
          this.crypto.decryptCompressed(f.content),
        ) as HistoriaClinicaHis,
    );
    const antecedentes = antecedentesDe(
      filas.map((f, i) => ({
        fechaIso: f.attendedAt.toISOString(),
        medico: f.doctorName,
        campos: historias[i].campos,
      })),
    );
    let cronico: FichaCronica | null = null;
    try {
      cronico =
        (await this.cronicos?.ficha(
          organizationId,
          cita.patient,
          historias,
          antecedentes.examenes,
        )) ?? null;
    } catch (error: unknown) {
      // Las alergias no se pierden porque esto falle.
      this.logger.error(
        `No se armó el aviso de crónico: ${error instanceof Error ? error.name : 'error'}`,
      );
    }
    await this.anotar(
      organizationId,
      userId,
      `Vio las alergias, los exámenes y el seguimiento de crónico desde la cita ${appointmentId}.`,
      { appointmentId },
    );
    return {
      ...antecedentes,
      cronico,
      alDiaDesde:
        cita.patient.clinicalHistorySync?.syncedAt.toISOString() ?? null,
    };
  }

  private async anotar(
    organizationId: string,
    userId: string,
    message: string,
    metadata: Record<string, string>,
  ): Promise<void> {
    await this.bitacora?.event({
      action: 'CLINICAL_HISTORY_VIEWED',
      message,
      userId,
      organizationId,
      metadata,
    });
  }
}
