import { leerMedicosEnEnsayo } from '@agenia/shared';
import { prisma } from '@/lib/prisma';

/**
 * ¿Este médico está en el ensayo de la atención (docs/PLAN_ATENCION_MEDICA.md,
 * Fase 2)? Decide si ve el botón «Atender (ensayo)». El permiso lo comprueba la
 * API en cada llamada: esto es para no mostrar un botón que no abre.
 */
export async function atencionEnEnsayo(organizationId: string | null | undefined, userId: string): Promise<boolean> {
    if (!organizationId) return false;
    const [espejo, medico] = await Promise.all([
        prisma.hospitalMirrorConfig.findUnique({
            where: { organizationId },
            select: { enabled: true, atencionMedica: true },
        }),
        prisma.doctorProfile.findFirst({ where: { userId, organizationId }, select: { id: true } }),
    ]);
    return !!espejo?.enabled && !!medico && leerMedicosEnEnsayo(espejo.atencionMedica).includes(medico.id);
}
