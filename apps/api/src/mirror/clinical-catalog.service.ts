import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  CATALOGOS_CLINICOS,
  LIMITES_CATALOGO,
  leerMedicosEnEnsayo,
  normalizarBusqueda,
  validarCatalogoClinico,
} from '@agenia/shared';
import type {
  CatalogoClinicoInput,
  EstadoCatalogosAgente,
} from '@agenia/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * 📚 Los catálogos del hospital para la atención médica
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Los sube el agente; sin ningún médico
 * en el ensayo no se piden ni se reciben. No tienen datos de pacientes.
 */
@Injectable()
export class ClinicalCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  private async encendida(organizationId: string): Promise<boolean> {
    const fila = await this.prisma.hospitalMirrorConfig.findUnique({
      where: { organizationId },
      select: { atencionMedica: true },
    });
    return leerMedicosEnEnsayo(fila?.atencionMedica).length > 0;
  }

  /** GET /mirror/clinical-catalogs/state */
  async estadoParaElAgente(
    organizationId: string,
    ahora: Date = new Date(),
  ): Promise<EstadoCatalogosAgente> {
    if (!(await this.encendida(organizationId))) return { leer: [] };
    const leidos = await this.prisma.clinicalCatalogSync.findMany({
      where: { organizationId },
    });
    const vence = ahora.getTime() - LIMITES_CATALOGO.refrescoHoras * 3_600_000;
    return {
      leer: CATALOGOS_CLINICOS.filter((k) => {
        const l = leidos.find((x) => x.kind === k);
        return !l || l.syncedAt.getTime() <= vence;
      }),
    };
  }

  /** POST /mirror/clinical-catalogs */
  async recibir(
    organizationId: string,
    body: CatalogoClinicoInput,
  ): Promise<{ recibidos: number }> {
    if (!(await this.encendida(organizationId)))
      throw new ForbiddenException(
        'La atención médica está apagada para esta clínica.',
      );
    const invalido = validarCatalogoClinico(body);
    if (invalido) throw new BadRequestException(`Catálogo: ${invalido}.`);

    const { catalogo: kind, renglones } = body;
    const seenAt = new Date(body.corridaIso);
    // Un código repetido en el mismo envío haría fallar el ON CONFLICT entero.
    const unicos = [...new Map(renglones.map((r) => [r.codigo, r])).values()];
    if (unicos.length > 0) {
      // La hora va como texto y en UTC: la sesión de la base puede estar en otra
      // zona (en producción lo está) y un `Date` quedaría corrido.
      // Un solo viaje por envío: son decenas de miles de renglones.
      await this.prisma.$executeRaw`
        INSERT INTO "ClinicalCatalogItem"
               ("id", "organizationId", "kind", "code", "name", "search", "active", "seenAt")
        SELECT gen_random_uuid()::text, ${organizationId}, ${kind}, x.code, x.name, x.search, true,
               (${seenAt.toISOString()}::text)::timestamptz AT TIME ZONE 'UTC'
          FROM unnest(${unicos.map((r) => r.codigo)}::text[],
                      ${unicos.map((r) => r.nombre)}::text[],
                      ${unicos.map((r) => normalizarBusqueda(`${r.codigo} ${r.nombre}`))}::text[]) AS x(code, name, search)
        ON CONFLICT ("organizationId", "kind", "code") DO UPDATE
           SET "name" = EXCLUDED."name", "search" = EXCLUDED."search",
               "active" = true, "seenAt" = EXCLUDED."seenAt"`;
    }
    if (body.completo) {
      const count = await this.prisma.clinicalCatalogItem.count({
        where: { organizationId, kind, seenAt },
      });
      // Una lectura vacía es un problema, no un catálogo vacío: no apaga nada
      // y se vuelve a intentar.
      if (count > 0) {
        await this.prisma.$transaction([
          this.prisma.clinicalCatalogItem.updateMany({
            where: {
              organizationId,
              kind,
              active: true,
              seenAt: { lt: seenAt },
            },
            data: { active: false },
          }),
          this.prisma.clinicalCatalogSync.upsert({
            where: { organizationId_kind: { organizationId, kind } },
            create: { organizationId, kind, syncedAt: seenAt, count },
            update: { syncedAt: seenAt, count },
          }),
        ]);
      }
    }
    return { recibidos: unicos.length };
  }
}
