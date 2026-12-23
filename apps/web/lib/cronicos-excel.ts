import type { CellObject, WorkSheet } from 'xlsx';
import { EXAMENES_CRONICOS, leerListadoCronicos, type FilaCronico, type LecturaDelListado } from '@agenia/shared';
import { formatAppointmentCompact } from '@/lib/date';
import { sniffBinarySignature } from '@/lib/spreadsheet-upload';

/**
 * Entrada y salida en Excel del seguimiento de crónicos (docs/PLAN_CRONICOS.md).
 * El archivo de la EPS se lee en el navegador: al servidor solo llegan los datos
 * que usa el seguimiento, no las 250 columnas.
 */

const MAX_MB = 20;

/** Excel guarda los CSV en Windows-1252: leídos como UTF-8, las tildes y la Ñ se dañan. */
function textoDe(bytes: ArrayBuffer): string {
    const utf8 = new TextDecoder('utf-8').decode(bytes);
    return utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf8;
}

/**
 * Pone en el texto de cada celda numérica su valor, no como Excel la muestra:
 * una fecha con el formato corto sale «11/24/26» (mes primero) y se leería mal o
 * no se leería, y un número largo sale «5,73E+11».
 */
function textoSinFormato(hoja: WorkSheet, SSF: { is_date(z: string): boolean; parse_date_code(v: number): { y: number; m: number; d: number } | null }) {
    for (const [ref, celda] of Object.entries(hoja) as [string, CellObject][]) {
        if (ref.startsWith('!') || celda.t !== 'n' || typeof celda.v !== 'number') continue;
        if (typeof celda.z === 'string' && SSF.is_date(celda.z)) {
            const f = SSF.parse_date_code(celda.v);
            if (f) celda.w = [f.y, f.m, f.d].map((n) => String(n).padStart(2, '0')).join('-');
        } else if (!/^\d+$/.test(celda.w ?? '')) celda.w = String(celda.v);
    }
}

export async function leerArchivoDeCronicos(archivo: File): Promise<LecturaDelListado> {
    const falla = (error: string): LecturaDelListado => ({
        pacientes: [],
        descartadas: { inactivos: 0, sinDocumento: 0, repetidos: 0 },
        sinColumna: [],
        error,
    });
    if (archivo.size > MAX_MB * 1024 * 1024) return falla(`El archivo pesa más de ${MAX_MB} MB.`);
    const firma = await sniffBinarySignature(archivo);
    if (firma?.kind === 'pdf')
        return falla('Es un PDF. Pídale a la EPS o al hospital el archivo en Excel: el PDF trae los textos cortados.');
    const XLSX = await import('xlsx');
    try {
        // `raw` en un CSV: las cédulas y las fechas quedan como vienen escritas.
        const libro = firma
            ? XLSX.read(await archivo.arrayBuffer(), { type: 'array', cellNF: true })
            : XLSX.read(textoDe(await archivo.arrayBuffer()), { type: 'string', raw: true });
        let primera: LecturaDelListado | null = null;
        for (const nombre of libro.SheetNames) {
            if (firma) textoSinFormato(libro.Sheets[nombre], XLSX.SSF);
            const filas = XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets[nombre], {
                header: 1,
                raw: false,
                defval: '',
                blankrows: false,
            });
            if (filas.length === 0) continue;
            const r = leerListadoCronicos(filas.map((f) => Array.from(f, (c) => String(c ?? ''))));
            if (!r.error) return r;
            primera ??= r;
        }
        return primera ?? falla('El archivo está vacío.');
    } catch {
        return falla('No se pudo leer el archivo. Ábralo en Excel y guárdelo de nuevo como .xlsx.');
    }
}

export const CONTROL_EN_TEXTO = { AL_DIA: 'Al día', VENCIDO: 'Vencido', SIN_REGISTRO: 'Sin registro' } as const;
export const EXAMEN_EN_TEXTO = {
    AL_DIA: 'Al día',
    RECIBIDO: 'Recibido, sin validar',
    ORDENADO: 'Ordenado, sin hacer',
    VENCIDO: 'Vencido',
    SIN_REGISTRO: 'Sin registro',
} as const;

export function condiciones(f: Pick<FilaCronico, 'hipertension' | 'diabetes' | 'enfermedadRenal'>): string {
    return [f.hipertension && 'Hipertensión', f.diabetes && 'Diabetes', f.enfermedadRenal && 'Enfermedad renal']
        .filter(Boolean)
        .join(', ');
}

/** Una fila por persona, en el orden de la pantalla. Todo como texto: nada se vuelve fórmula. */
export function filasParaExcel(filas: readonly FilaCronico[]): string[][] {
    const claves = filas[0]?.examenes.map((e) => e.clave) ?? [];
    const nombres = claves.map((c) => EXAMENES_CRONICOS.find((e) => e.clave === c)?.nombre ?? c);
    return [
        [
            'Documento',
            'Nombre',
            'Celular',
            'Condición',
            'Control',
            'Último control',
            'Exámenes pendientes',
            ...nombres.flatMap((n) => [n, `${n}: fecha`]),
            'Próxima cita en AgenIA',
            'Revisar primero',
        ],
        ...filas.map((f) => [
            f.documento,
            f.nombre,
            f.celular ?? '',
            condiciones(f),
            CONTROL_EN_TEXTO[f.control.estado],
            f.control.fecha ?? '',
            String(f.examenesPendientes),
            ...f.examenes.flatMap((e) => [
                EXAMEN_EN_TEXTO[e.estado],
                (e.estado === 'RECIBIDO' ? e.recibido : e.realizado) ?? '',
            ]),
            f.proximaCita ? `${formatAppointmentCompact(f.proximaCita.fechaIso)} · ${f.proximaCita.servicio}` : '',
            f.avisos.join('; '),
        ]),
    ];
}

export async function descargarCronicos(filas: readonly FilaCronico[], archivo: string): Promise<void> {
    const XLSX = await import('xlsx');
    const hoja = XLSX.utils.aoa_to_sheet(filasParaExcel(filas));
    hoja['!cols'] = (filasParaExcel(filas.slice(0, 1))[0] ?? []).map((t) => ({ wch: Math.max(14, t.length + 2) }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Seguimiento');
    XLSX.writeFile(libro, archivo);
}
