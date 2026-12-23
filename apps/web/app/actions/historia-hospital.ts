'use server';

// ─────────────────────────────────────────────────────────────
// HISTORIA CLÍNICA DEL HOSPITAL — docs/PLAN_ATENCION_MEDICA.md, Fase 1.
//
//  - El médico: la lista y cada historia se le piden a la API, que las descifra,
//    comprueba que la cita sea de ESE médico y anota quién abrió qué.
//  - El administrador: solo el interruptor y conteos. Nunca ve el contenido.
// ─────────────────────────────────────────────────────────────

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { leerHistoriaEncendida, type AntecedentesDelPaciente, type FichaCronica, type HistoriaClinicaHis } from '@agenia/shared';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { adminDelResumen } from '@/lib/resumen/acceso';
import { INTERNAL_API_URL } from '@/lib/resumen/api';
import { registrarActividad } from '@/lib/actividad/registrar';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export interface HistoriasDeLaCita {
    encendida: boolean;
    paciente: { nombre: string; documento: string };
    alDiaDesde: string | null;
    historias: HistoriaEnLista[];
}

type Respuesta<T> = { success: true; datos: T } | { success: false; error: string };

async function pedir<T>(ruta: string, noExiste: string): Promise<Respuesta<T>> {
    const token = (await cookies()).get('auth_token')?.value;
    let res: Response;
    try {
        res = await fetch(`${INTERNAL_API_URL}/clinical-history${ruta}`, {
            headers: token ? { Cookie: `auth_token=${token}` } : {},
            cache: 'no-store',
        });
    } catch {
        return { success: false, error: 'No se pudo contactar al servidor. Intente de nuevo.' };
    }
    if (res.status === 404) return { success: false, error: noExiste };
    if (res.status === 401 || res.status === 403) return { success: false, error: 'Sin permisos.' };
    if (!res.ok) return { success: false, error: `El servidor respondió ${res.status}.` };
    return { success: true, datos: (await res.json()) as T };
}

/** Las historias del hospital del paciente de una cita del médico. */
export async function listarHistoriasDeLaCitaAction(citaId: string): Promise<Respuesta<HistoriasDeLaCita>> {
    const session = await getSession();
    if (session?.role !== 'DOCTOR') return { success: false, error: 'Acceso denegado.' };
    const noExiste = 'Esta cita no es suya, se canceló o pasó hace más de 30 días.';
    if (typeof citaId !== 'string' || !UUID.test(citaId)) return { success: false, error: noExiste };
    return pedir(`/appointments/${citaId}`, noExiste);
}

export type AntecedentesDeLaCita = AntecedentesDelPaciente & { alDiaDesde: string | null; cronico: FichaCronica | null };

/** Las alergias y los exámenes que el hospital ya tiene escritos, y si es un paciente crónico. */
export async function antecedentesDeLaCitaAction(citaId: string): Promise<Respuesta<AntecedentesDeLaCita>> {
    const session = await getSession();
    if (session?.role !== 'DOCTOR') return { success: false, error: 'Acceso denegado.' };
    const noExiste = 'Esta cita no es suya, se canceló o pasó hace más de 30 días.';
    if (typeof citaId !== 'string' || !UUID.test(citaId)) return { success: false, error: noExiste };
    return pedir(`/appointments/${citaId}/background`, noExiste);
}

/** Una historia completa. La API anota que se abrió. */
export async function abrirHistoriaDelHospitalAction(
    citaId: string,
    historiaId: string,
): Promise<Respuesta<HistoriaClinicaHis>> {
    const session = await getSession();
    if (session?.role !== 'DOCTOR') return { success: false, error: 'Acceso denegado.' };
    const noExiste = 'La historia no existe.';
    if (![citaId, historiaId].every((x) => typeof x === 'string' && UUID.test(x)))
        return { success: false, error: noExiste };
    return pedir(`/appointments/${citaId}/records/${historiaId}`, noExiste);
}

export interface EstadoHistoriaHospital {
    encendida: boolean;
    historias: number;
    pacientesAlDia: number;
    ultimaLecturaIso: string | null;
}

/** Para el administrador: si está encendida y cuánto se ha traído. */
export async function getEstadoHistoriaHospitalAction(): Promise<EstadoHistoriaHospital | null> {
    const auth = await adminDelResumen();
    if (!auth) return null;
    const donde = { organizationId: auth.organizationId };
    const [fila, historias, lecturas] = await Promise.all([
        prisma.hospitalMirrorConfig.findUnique({ where: donde, select: { historiaClinica: true } }),
        prisma.clinicalHistoryRecord.count({ where: donde }),
        prisma.clinicalHistorySync.aggregate({ where: donde, _count: { _all: true }, _max: { syncedAt: true } }),
    ]);
    return {
        encendida: leerHistoriaEncendida(fila?.historiaClinica),
        historias,
        pacientesAlDia: lecturas._count._all,
        ultimaLecturaIso: lecturas._max.syncedAt?.toISOString() ?? null,
    };
}

export async function cambiarHistoriaHospitalAction(
    encender: boolean,
): Promise<{ success: true } | { success: false; error: string }> {
    const auth = await adminDelResumen();
    if (!auth) return { success: false, error: 'Acceso denegado.' };
    if (typeof encender !== 'boolean') return { success: false, error: 'Valor inválido.' };
    await prisma.hospitalMirrorConfig.update({
        where: { organizationId: auth.organizationId },
        data: { historiaClinica: { leerDelHospital: encender } },
    });
    await registrarActividad({
        action: 'CLINICAL_HISTORY_CONFIG_CHANGED',
        message: encender
            ? 'Encendió la historia clínica del hospital para los médicos'
            : 'Apagó la historia clínica del hospital para los médicos',
        actor: { userId: auth.userId, role: auth.role },
        organizationId: auth.organizationId,
        metadata: { detalle: encender ? 'encendida' : 'apagada' },
    });
    revalidatePath('/dashboard/espejo/resumen-atencion');
    return { success: true };
}
