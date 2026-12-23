'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, Check, CheckCheck, ClipboardCheck, FlaskConical, History, ListChecks, MessageSquareQuote, Pill, Route, ShieldAlert, Sparkles, Stethoscope, TestTubes, type LucideIcon } from 'lucide-react';
import { normalizarBusqueda, type CampoPlantilla, type ContenidoAtencion, type ProblemaAtencion } from '@agenia/shared';
import { TARJETA } from '../../../components/medico/piezas';
import { esSistema } from './SeccionCnt';
import { irA } from './piezas';

/** Las partes de la consulta, en el orden de la plantilla del hospital. La primera que reconoce el nombre gana. */
const PARTES: readonly (readonly [string, string, LucideIcon, RegExp])[] = [
    ['motivo', 'Motivo', MessageSquareQuote, /datos (generales|de la consulta)|motivo|enfermedad actual|adherencia/],
    ['riesgos', 'Riesgos', ShieldAlert, /factores de riesgo/],
    ['sistemas', 'Sistemas', ListChecks, /revision por sistemas/],
    ['antecedentes', 'Antecedentes', History, /antecedente|planifica|citologia/],
    ['examen', 'Examen', Stethoscope, /signos|examen (fisico|motor)|revision fisica|neurologico|sensibilidad|ekg/],
    ['laboratorio', 'Laboratorio', TestTubes, /paraclinicos/],
    ['diagnostico', 'Diagnóstico', ClipboardCheck, /analisis|diagnostico/],
    ['conducta', 'Conducta', Route, /conducta|evento|educacion/],
];
const LISTAS_DE_ORDENES = ['examenes', 'remisiones', 'interconsultas', 'incapacidad', 'indicaciones'] as const;

export interface Paso {
    clave: string;
    nombre: string;
    icono: LucideIcon;
    /** Las llaves de sus campos, como las usan la revisión y la IA. */
    donde: string[];
}

function parteDe(bloque: CampoPlantilla[]): string {
    if (esSistema(bloque)) return 'sistemas';
    const t = normalizarBusqueda(bloque[0].grupo);
    return PARTES.find(([, , , r]) => r.test(t))?.[0] ?? 'motivo';
}

export function pasosDe(bloques: CampoPlantilla[][]): Paso[] {
    const r: Paso[] = [];
    for (const b of bloques) {
        const clave = parteDe(b);
        const donde = [...b.map((c) => `campo-${c.indice}`), ...(clave === 'diagnostico' ? ['diagnosticos'] : [])];
        const previo = r.find((p) => p.clave === clave);
        if (previo) previo.donde.push(...donde);
        else {
            const [, nombre, icono] = PARTES.find(([k]) => k === clave)!;
            r.push({ clave, nombre, icono, donde });
        }
    }
    return [
        ...r,
        { clave: 'formula', nombre: 'Fórmula', icono: Pill, donde: ['medicamentos'] },
        { clave: 'ordenes', nombre: 'Órdenes', icono: FlaskConical, donde: [...LISTAS_DE_ORDENES] },
    ];
}

export interface SeccionDeLaConsulta {
    campos: CampoPlantilla[];
    /** Los sistemas del cuerpo que van en la misma tarjeta. */
    sistemas: CampoPlantilla[][];
    paso: string;
    /** Es la primera de su parte: hasta aquí lleva el camino. */
    primera: boolean;
}

/** Los nueve sistemas van en la tarjeta que los sigue, que es donde el hospital describe lo que refiere. */
export function seccionesDe(bloques: CampoPlantilla[][]): SeccionDeLaConsulta[] {
    const r: SeccionDeLaConsulta[] = [];
    let sistemas: CampoPlantilla[][] = [];
    bloques.forEach((campos, i) => {
        if (esSistema(campos) && i < bloques.length - 1) {
            sistemas.push(campos);
            return;
        }
        const paso = parteDe(campos);
        r.push({ campos, sistemas, paso, primera: !r.some((s) => s.paso === paso) });
        sistemas = [];
    });
    return r;
}

/** «medicamentos-2» es de la lista «medicamentos». */
export const listaDe = (donde: string) => (donde.startsWith('campo-') ? donde : donde.replace(/-\d+$/, ''));

type Estado = 'ia' | 'listo' | 'empezado' | 'vacio';
export function estadoDelPaso(p: Paso, contenido: ContenidoAtencion, errores: ProblemaAtencion[], porRevisar: string[]): { estado: Estado; porRevisar: number } {
    const suyo = new Set(p.donde);
    const n = porRevisar.filter((d) => suyo.has(d)).length;
    const algo = p.donde.some((d) => {
        if (d.startsWith('campo-')) return !!contenido.valores[d.slice(6)] || contenido.noTomados.includes(Number(d.slice(6)));
        const x = contenido[d as 'medicamentos' | 'incapacidad' | 'indicaciones'];
        return Array.isArray(x) || typeof x === 'string' ? x.length > 0 : !!x;
    });
    const mal = errores.some((e) => suyo.has(listaDe(e.donde)));
    return { porRevisar: n, estado: n > 0 ? 'ia' : !algo ? 'vacio' : mal ? 'empezado' : 'listo' };
}

const DICE: Record<Estado, string> = { ia: 'por revisar lo de la IA', listo: 'listo', empezado: 'empezado', vacio: 'sin llenar' };
const COLOR: Record<Estado, string> = {
    ia: 'bg-violet-100 text-violet-800',
    listo: 'bg-emerald-100 text-emerald-800',
    empezado: 'bg-blue-100 text-blue-800',
    vacio: 'bg-zinc-100 text-zinc-500',
};

/** En qué parte de la consulta va leyendo. */
function useParteALaVista(claves: string): string | null {
    const [parte, setParte] = useState<string | null>(null);
    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return;
        const ojo = new IntersectionObserver(
            (vistas) => {
                for (const v of vistas) if (v.isIntersecting) setParte((v.target as HTMLElement).dataset.paso ?? null);
            },
            { rootMargin: '-30% 0px -65% 0px' },
        );
        document.querySelectorAll('[data-paso]').forEach((x) => ojo.observe(x));
        return () => ojo.disconnect();
    }, [claves]);
    return parte;
}

/**
 * El camino de la consulta: sus partes con lo que lleva cada una, siempre a la
 * vista. Debajo, lo que llenó la IA y falta revisar.
 */
export default function Camino({
    pasos,
    contenido,
    errores,
    porRevisar,
    soloLectura,
    onSiguiente,
    onTodos,
}: {
    pasos: Paso[];
    contenido: ContenidoAtencion;
    errores: ProblemaAtencion[];
    porRevisar: string[];
    soloLectura: boolean;
    onSiguiente: () => void;
    onTodos: () => void;
}) {
    const actual = useParteALaVista(pasos.map((p) => p.clave).join());
    return (
        // El fondo de la página tapa lo que pasa por encima de la tarjeta.
        <div data-fijo className="sticky top-0 z-20 -mt-3 bg-zinc-50 pt-3">
          <div className={`overflow-hidden shadow-md ${TARJETA}`}>
            <nav aria-label="Partes de la consulta" className="flex gap-0.5 overflow-x-auto p-2">
                {pasos.map((p) => {
                    const { estado, porRevisar: n } = estadoDelPaso(p, contenido, errores, porRevisar);
                    const Icono = p.icono;
                    const aqui = actual === p.clave;
                    return (
                        <button
                            key={p.clave}
                            type="button"
                            onClick={() => irA(`paso-${p.clave}`, 'start')}
                            aria-current={aqui ? 'step' : undefined}
                            title={`${p.nombre}: ${DICE[estado]}`}
                            className={`flex min-w-[4.75rem] flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-xs font-medium transition-colors ${aqui ? 'bg-blue-50 text-blue-800' : 'text-zinc-700 hover:bg-zinc-50'}`}
                        >
                            <span className={`relative flex h-9 w-9 items-center justify-center rounded-full ${COLOR[estado]} ${aqui ? 'ring-2 ring-blue-600' : ''}`}>
                                <Icono aria-hidden className="h-4.5 w-4.5" />
                                {estado === 'listo' && (
                                    <span aria-hidden className="absolute -bottom-0.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white ring-2 ring-white">
                                        <Check className="h-2.5 w-2.5" strokeWidth={4} />
                                    </span>
                                )}
                                {n > 0 && (
                                    <span aria-hidden className="absolute -right-1.5 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-violet-700 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
                                        {n}
                                    </span>
                                )}
                            </span>
                            {p.nombre}
                            <span className="sr-only">: {n > 0 ? `${n} ${DICE.ia}` : DICE[estado]}</span>
                        </button>
                    );
                })}
            </nav>
            {porRevisar.length > 0 && !soloLectura && (
                <div id="ia-por-revisar" tabIndex={-1} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-violet-700 px-4 py-2 text-sm text-white outline-none">
                    <p className="flex min-w-0 flex-1 basis-56 items-center gap-2 font-semibold">
                        <Sparkles aria-hidden className="h-4 w-4 shrink-0" />
                        <span>{porRevisar.length === 1 ? '1 dato de la IA por revisar' : `${porRevisar.length} datos de la IA por revisar`}</span>
                    </p>
                    <button type="button" onClick={onTodos} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-violet-100 hover:bg-violet-600 hover:text-white">
                        <CheckCheck aria-hidden className="h-4 w-4" /> Ya los revisé todos
                    </button>
                    <button type="button" onClick={onSiguiente} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 font-semibold text-violet-800 hover:bg-violet-50">
                        Revisar <ArrowDown aria-hidden className="h-4 w-4" />
                    </button>
                </div>
            )}
          </div>
        </div>
    );
}
