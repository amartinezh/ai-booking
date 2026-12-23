'use server';

// ─────────────────────────────────────────────────────────────
// ATENCIÓN MÉDICA EN AGENIA — docs/PLAN_ATENCION_MEDICA.md, Fase 2 (MODO ENSAYO).
//
//  - El médico: todo pasa por la API, que cifra, comprueba que esté en el ensayo
//    y que la cita sea suya, y anota. Aquí no se lee ni se guarda contenido.
//  - El administrador: solo quiénes están en el ensayo y conteos.
// ─────────────────────────────────────────────────────────────

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import {
    CATALOGOS_CLINICOS,
    asistenteIaEncendido,
    leerMedicosEnEnsayo,
    type AnalisisIa,
    type CatalogoClinico,
    type ContenidoAtencion,
    type MensajeAsistente,
    type PropuestaIa,
    type RenglonCatalogo,
    type RevisionAtencion,
    type SexoPaciente,
} from '@agenia/shared';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { adminDelResumen } from '@/lib/resumen/acceso';
import { INTERNAL_API_URL } from '@/lib/resumen/api';
import { registrarActividad } from '@/lib/actividad/registrar';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AtencionGuardada {
    plantilla: number;
    estado: 'DRAFT' | 'FINISHED';
    revision: number;
    guardadaIso: string;
    terminadaIso: string | null;
    contenido: ContenidoAtencion;
}

export interface DatosDeLaAtencion {
    /** AAAA-MM-DD en la zona de la clínica. */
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
    catalogos: Record<CatalogoClinico, number>;
    /** El Administrador encendió el asistente de IA. */
    asistenteIa: boolean;
    atencion: AtencionGuardada | null;
}

type Respuesta<T> =
    | { success: true; datos: T }
    // `conflicto`: otra ventana guardó antes. `revision`: qué falta para terminar.
    | { success: false; error: string; conflicto?: boolean; revision?: RevisionAtencion };

async function pedir<T>(metodo: string, ruta: string, body?: unknown): Promise<Respuesta<T>> {
    const session = await getSession();
    if (!session) return { success: false, error: 'Su sesión se cerró. Entre de nuevo en otra pestaña y vuelva a esta: lo escrito sigue aquí.' };
    if (session.role !== 'DOCTOR') return { success: false, error: 'Acceso denegado.' };
    const token = (await cookies()).get('auth_token')?.value;
    let res: Response;
    try {
        res = await fetch(`${INTERNAL_API_URL}/clinical-attention${ruta}`, {
            method: metodo,
            headers: {
                ...(token && { Cookie: `auth_token=${token}` }),
                ...(body !== undefined && { 'Content-Type': 'application/json' }),
            },
            ...(body !== undefined && { body: JSON.stringify(body) }),
            cache: 'no-store',
        });
    } catch {
        return { success: false, error: 'No se pudo contactar al servidor.' };
    }
    if (res.status === 204) return { success: true, datos: undefined as T };
    const json = (await res.json().catch(() => null)) as (T & { message?: string } & Partial<RevisionAtencion>) | null;
    if (res.ok && json) return { success: true, datos: json };
    if (res.status === 404) return { success: false, error: 'Esta cita no es suya, se canceló o pasó hace más de 30 días.' };
    if (res.status === 409) return { success: false, conflicto: true, error: json?.message ?? 'La atención cambió en otra ventana.' };
    if (res.status === 422 && json?.errores)
        return { success: false, error: 'Faltan datos para terminar.', revision: { errores: json.errores, avisos: json.avisos ?? [] } };
    if (res.status === 400 || res.status === 403)
        return { success: false, error: typeof json?.message === 'string' ? json.message : 'Sin permisos.' };
    if (res.status === 401) return { success: false, error: 'Su sesión se cerró. Entre de nuevo.' };
    return { success: false, error: `El servidor respondió ${res.status}.` };
}

const NO_EXISTE = { success: false as const, error: 'La cita no existe.' };
const esId = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);

export async function verAtencionAction(citaId: string): Promise<Respuesta<DatosDeLaAtencion>> {
    return esId(citaId) ? pedir('GET', `/appointments/${citaId}`) : NO_EXISTE;
}

export async function guardarAtencionAction(
    citaId: string,
    datos: { plantilla: number; revision: number; contenido: ContenidoAtencion },
): Promise<Respuesta<{ revision: number; guardadaIso: string }>> {
    return esId(citaId) ? pedir('PUT', `/appointments/${citaId}`, datos) : NO_EXISTE;
}

export async function terminarAtencionAction(
    citaId: string,
    revision: number,
): Promise<Respuesta<{ revision: number; terminadaIso: string }>> {
    return esId(citaId) ? pedir('POST', `/appointments/${citaId}/finish`, { revision }) : NO_EXISTE;
}

export async function reabrirAtencionAction(citaId: string, revision: number): Promise<Respuesta<{ revision: number }>> {
    return esId(citaId) ? pedir('POST', `/appointments/${citaId}/reopen`, { revision }) : NO_EXISTE;
}

export async function descartarAtencionAction(citaId: string): Promise<Respuesta<void>> {
    return esId(citaId) ? pedir('DELETE', `/appointments/${citaId}`) : NO_EXISTE;
}

/** La IA puede no estar: se le dice al médico por qué y sigue a mano. */
type ConIa<T> = ({ disponible: true; proveedor: string } & T) | { disponible: false; motivo: string };

/** De voz a texto. El audio no se guarda en ninguna parte. */
export async function transcribirAction(
    citaId: string,
    audioBase64: string,
    mimeType: string,
): Promise<Respuesta<ConIa<{ texto: string }>>> {
    return esId(citaId) ? pedir('POST', `/appointments/${citaId}/assistant/transcribe`, { audioBase64, mimeType }) : NO_EXISTE;
}

/** De un texto a los campos: devuelve una propuesta, no guarda. */
export async function llenarConTextoAction(citaId: string, texto: string): Promise<Respuesta<ConIa<{ propuesta: PropuestaIa }>>> {
    return esId(citaId) ? pedir('POST', `/appointments/${citaId}/assistant/fill`, { texto }) : NO_EXISTE;
}

export async function analizarAction(
    citaId: string,
    mensajes: MensajeAsistente[],
): Promise<Respuesta<ConIa<{ analisis: AnalisisIa; conHistoria: boolean }>>> {
    return esId(citaId) ? pedir('POST', `/appointments/${citaId}/assistant/analyze`, { mensajes }) : NO_EXISTE;
}

export async function buscarCatalogoClinicoAction(
    catalogo: CatalogoClinico,
    q: string,
): Promise<Respuesta<RenglonCatalogo[]>> {
    if (!CATALOGOS_CLINICOS.includes(catalogo) || typeof q !== 'string') return { success: false, error: 'Búsqueda inválida.' };
    return pedir('GET', `/catalogs/${catalogo}?q=${encodeURIComponent(q.slice(0, 80))}`);
}

export interface EstadoAtencionMedica {
    medicos: { id: string; nombre: string; servicio: string | null; enEnsayo: boolean }[];
    empezadas: number;
    terminadas: number;
    asistenteIa: boolean;
    /** La clínica tiene un proveedor de IA configurado (Configuración → Canales e IA). */
    proveedorIa: string | null;
    catalogos: { catalogo: CatalogoClinico; renglones: number; leidoIso: string | null }[];
}

/** Para el administrador: quiénes están en el ensayo y cómo va. */
export async function getEstadoAtencionMedicaAction(): Promise<EstadoAtencionMedica | null> {
    const auth = await adminDelResumen();
    if (!auth) return null;
    const donde = { organizationId: auth.organizationId };
    const [fila, medicos, porEstado, syncs, ia] = await Promise.all([
        prisma.hospitalMirrorConfig.findUnique({ where: donde, select: { atencionMedica: true } }),
        // Una agenda funcional («VACUNACIÓN») no es una persona que atienda.
        prisma.doctorProfile.findMany({
            where: { ...donde, isFunctionalAgenda: false },
            select: { id: true, fullName: true, service: { select: { name: true } } },
            orderBy: { fullName: 'asc' },
        }),
        prisma.clinicalAttention.groupBy({ by: ['status'], where: donde, _count: { _all: true } }),
        prisma.clinicalCatalogSync.findMany({ where: donde }),
        prisma.aiProviderConfig.findUnique({ where: donde, select: { activeProvider: true } }),
    ]);
    const enEnsayo = new Set(leerMedicosEnEnsayo(fila?.atencionMedica));
    const cuantas = (s: string) => porEstado.find((x) => x.status === s)?._count._all ?? 0;
    return {
        medicos: medicos.map((m) => ({
            id: m.id,
            nombre: m.fullName,
            servicio: m.service?.name ?? null,
            enEnsayo: enEnsayo.has(m.id),
        })),
        empezadas: cuantas('DRAFT'),
        terminadas: cuantas('FINISHED'),
        asistenteIa: asistenteIaEncendido(fila?.atencionMedica),
        proveedorIa: ia && ia.activeProvider !== 'NONE' ? ia.activeProvider : null,
        catalogos: CATALOGOS_CLINICOS.map((catalogo) => {
            const s = syncs.find((x) => x.kind === catalogo);
            return { catalogo, renglones: s?.count ?? 0, leidoIso: s?.syncedAt.toISOString() ?? null };
        }),
    };
}

/** Las dos cosas viven en el mismo campo: cambiar una no puede borrar la otra. */
const ajustes = (medicosEnsayo: string[], asistenteIa: boolean) => ({ medicosEnsayo, ...(asistenteIa && { asistenteIa }) });

/** Enciende o apaga el asistente de IA de los médicos del ensayo. */
export async function cambiarAsistenteIaAction(encendido: boolean): Promise<{ success: true } | { success: false; error: string }> {
    const auth = await adminDelResumen();
    if (!auth) return { success: false, error: 'Acceso denegado.' };
    if (typeof encendido !== 'boolean') return { success: false, error: 'Valor inválido.' };
    const donde = { organizationId: auth.organizationId };
    const fila = await prisma.hospitalMirrorConfig.findUnique({ where: donde, select: { atencionMedica: true } });
    await prisma.hospitalMirrorConfig.update({
        where: donde,
        data: { atencionMedica: ajustes(leerMedicosEnEnsayo(fila?.atencionMedica), encendido) },
    });
    await registrarActividad({
        action: 'CLINICAL_ATTENTION_CONFIG_CHANGED',
        message: encendido ? 'Encendió el asistente de IA de los médicos' : 'Apagó el asistente de IA de los médicos',
        actor: { userId: auth.userId, role: auth.role },
        organizationId: auth.organizationId,
        metadata: { detalle: `Asistente de IA · ${encendido ? 'encendido' : 'apagado'}` },
    });
    revalidatePath('/dashboard/espejo/resumen-atencion');
    return { success: true };
}

/** Pone o saca a UN médico del ensayo. Sin ninguno, la función queda apagada. */
export async function cambiarMedicoEnEnsayoAction(
    medicoId: string,
    entra: boolean,
): Promise<{ success: true } | { success: false; error: string }> {
    const auth = await adminDelResumen();
    if (!auth) return { success: false, error: 'Acceso denegado.' };
    if (typeof medicoId !== 'string' || typeof entra !== 'boolean') return { success: false, error: 'Valor inválido.' };
    const donde = { organizationId: auth.organizationId };
    const [fila, medico] = await Promise.all([
        prisma.hospitalMirrorConfig.findUnique({ where: donde, select: { atencionMedica: true } }),
        prisma.doctorProfile.findFirst({
            where: { ...donde, id: medicoId, isFunctionalAgenda: false },
            select: { fullName: true },
        }),
    ]);
    if (!medico) return { success: false, error: 'El médico no existe.' };
    const quedan = leerMedicosEnEnsayo(fila?.atencionMedica).filter((x) => x !== medicoId);
    if (entra) quedan.push(medicoId);
    await prisma.hospitalMirrorConfig.update({ where: donde, data: { atencionMedica: ajustes(quedan, asistenteIaEncendido(fila?.atencionMedica)) } });
    await registrarActividad({
        action: 'CLINICAL_ATTENTION_CONFIG_CHANGED',
        message: entra
            ? 'Puso a un médico en el ensayo de la atención médica'
            : 'Sacó a un médico del ensayo de la atención médica',
        actor: { userId: auth.userId, role: auth.role },
        organizationId: auth.organizationId,
        metadata: { detalle: `${medico.fullName} · ${entra ? 'entra' : 'sale'}`, objetivo: { doctorId: medicoId } },
    });
    revalidatePath('/dashboard/espejo/resumen-atencion');
    return { success: true };
}
