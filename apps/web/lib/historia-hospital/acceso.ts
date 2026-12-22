import { leerHistoriaEncendida } from '@agenia/shared';
import { prisma } from '@/lib/prisma';

/**
 * ¿La clínica trae la historia del hospital (docs/PLAN_ATENCION_MEDICA.md, Fase 1)?
 * Decide si el médico ve el botón en sus citas. El permiso de cada historia lo
 * comprueba la API con la cita: esto solo es para no mostrar un botón vacío.
 */
export async function historiaDelHospitalEncendida(organizationId: string | null | undefined): Promise<boolean> {
    if (!organizationId) return false;
    const fila = await prisma.hospitalMirrorConfig.findUnique({
        where: { organizationId },
        select: { enabled: true, historiaClinica: true },
    });
    return !!fila?.enabled && leerHistoriaEncendida(fila.historiaClinica);
}
