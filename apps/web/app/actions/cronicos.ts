'use server';

// ─────────────────────────────────────────────────────────────
// SEGUIMIENTO DE CRÓNICOS — docs/PLAN_CRONICOS.md.
//
// Todo se le pide a la API, que cifra, comprueba la clínica y anota quién vio,
// cargó, descargó o borró. Solo el administrador de una clínica con el espejo de
// Anserma encendido.
// ─────────────────────────────────────────────────────────────

import { cookies } from 'next/headers';
import type { ExamenCronico, FilaCronico, PacienteDelListado } from '@agenia/shared';
import { adminDelResumen } from '@/lib/resumen/acceso';
import { INTERNAL_API_URL } from '@/lib/resumen/api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    hoy: string;
    filas: FilaCronico[];
}

export type Respuesta<T> = { success: true; datos: T } | { success: false; error: string };

async function llamar<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<Respuesta<T>> {
    if (!(await adminDelResumen())) return { success: false, error: 'Acceso denegado.' };
    const token = (await cookies()).get('auth_token')?.value;
    let res: Response;
    try {
        res = await fetch(`${INTERNAL_API_URL}/chronic-followup/lists${ruta}`, {
            method: metodo,
            headers: {
                ...(token ? { Cookie: `auth_token=${token}` } : {}),
                ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
            },
            ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
            cache: 'no-store',
        });
    } catch {
        return { success: false, error: 'No se pudo contactar al servidor. Intente de nuevo.' };
    }
    if (res.ok) return { success: true, datos: (await res.json()) as T };
    if (res.status === 401 || res.status === 403) return { success: false, error: 'Sin permisos.' };
    if (res.status === 404) return { success: false, error: 'El listado no existe. Vuelva a abrir la pantalla.' };
    if (res.status === 413) return { success: false, error: 'El listado es demasiado grande. Divídalo en dos.' };
    if (res.status === 400) {
        const x = (await res.json().catch(() => null)) as { message?: unknown } | null;
        if (typeof x?.message === 'string') return { success: false, error: x.message };
    }
    return { success: false, error: `El servidor respondió ${res.status}. Intente de nuevo.` };
}

const NO_EXISTE = { success: false as const, error: 'El listado no existe.' };
const esId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);

export async function listadosCronicosAction(): Promise<Respuesta<ListadoCronicos[]>> {
    return llamar('GET', '');
}

export async function cargarListadoCronicosAction(
    nombre: string,
    pacientes: PacienteDelListado[],
): Promise<Respuesta<{ id: string; personas: number }>> {
    return llamar('POST', '', { nombre, pacientes });
}

export async function seguimientoCronicosAction(id: string): Promise<Respuesta<SeguimientoDelListado>> {
    return esId(id) ? llamar('GET', `/${id}`) : NO_EXISTE;
}

export async function cambiarExamenesCronicosAction(
    id: string,
    examenes: ExamenCronico[],
): Promise<Respuesta<{ exigidos: ExamenCronico[] }>> {
    return esId(id) ? llamar('PATCH', `/${id}`, { examenes }) : NO_EXISTE;
}

/** Se llama ANTES de armar el Excel: si no se puede anotar, no se descarga. */
export async function anotarDescargaCronicosAction(id: string, personas: number): Promise<Respuesta<{ ok: true }>> {
    return esId(id) ? llamar('POST', `/${id}/exported`, { personas }) : NO_EXISTE;
}

export async function borrarListadoCronicosAction(id: string): Promise<Respuesta<{ ok: true }>> {
    return esId(id) ? llamar('DELETE', `/${id}`) : NO_EXISTE;
}
