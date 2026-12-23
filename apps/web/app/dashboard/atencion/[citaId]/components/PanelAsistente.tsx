'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bot, ClipboardList, HelpCircle, ListChecks, Loader2, Mic, Send, Sparkles, Square, Undo2, X } from 'lucide-react';
import type { AnalisisIa, ContenidoAtencion, DiagnosticoAtencion, DiferenciaIa } from '@agenia/shared';
import type { Asistente, ItemAsistente } from './useAsistente';

const PREGUNTAS = ['Analice el caso', '¿Qué me falta preguntar o examinar?', 'Revise lo que formulé'];
const PROBABILIDAD = {
    ALTA: { texto: 'Más probable', clase: 'bg-violet-700 text-white' },
    MEDIA: { texto: 'Posible', clase: 'bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-100' },
    BAJA: { texto: 'Menos probable', clase: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200' },
} as const;

export const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** El botón grande de dictar: el mismo en el panel y en la barra de abajo. */
export function BotonDictar({ asistente, disabled, className = '' }: { asistente: Asistente; disabled: boolean; className?: string }) {
    const { grabadora, ocupado, dictar } = asistente;
    if (grabadora.grabando)
        return (
            <button
                type="button"
                onClick={grabadora.detener}
                className={`flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 ${className}`}
            >
                <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />
                Terminar dictado · <span className="tabular-nums">{reloj(grabadora.segundos)}</span>
            </button>
        );
    return (
        <button
            type="button"
            disabled={disabled || !!ocupado}
            onClick={() => dictar('historia')}
            className={`flex items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50 ${className}`}
        >
            {ocupado ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Mic aria-hidden className="h-4 w-4" />}
            Dictar la historia
        </button>
    );
}

function Lista({ titulo, icono, textos, alarma = false }: { titulo: string; icono: React.ReactNode; textos: string[]; alarma?: boolean }) {
    if (textos.length === 0) return null;
    return (
        <div
            className={
                alarma
                    ? 'rounded-lg border border-red-300 bg-red-50 p-3 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100'
                    : 'text-zinc-800 dark:text-zinc-100'
            }
        >
            <p className="flex items-center gap-1.5 text-sm font-semibold">
                {icono} {titulo}
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {textos.map((t) => (
                    <li key={t}>{t}</li>
                ))}
            </ul>
        </div>
    );
}

const RESPUESTA_DX = {
    puesto: 'Agregado a los diagnósticos',
    ya: 'Ya está en los diagnósticos',
    lleno: 'Ya hay cuatro diagnósticos, que es el máximo del hospital',
} as const;

function AgregarDiagnostico({ onAgregar }: { onAgregar: () => keyof typeof RESPUESTA_DX }) {
    const [r, setR] = useState<keyof typeof RESPUESTA_DX | null>(null);
    if (r) return <p role="status" className="mt-2 text-sm text-zinc-700 dark:text-zinc-200">{RESPUESTA_DX[r]}</p>;
    return (
        <button type="button" onClick={() => setR(onAgregar())} className="mt-2 text-sm font-medium text-violet-800 hover:underline dark:text-violet-300">
            Agregar a los diagnósticos
        </button>
    );
}

function Analisis({
    analisis: a,
    conHistoria,
    onDiagnostico,
}: {
    analisis: AnalisisIa;
    conHistoria: boolean;
    /** `null` = la atención no se puede cambiar. */
    onDiagnostico: ((d: DiagnosticoAtencion) => 'puesto' | 'ya' | 'lleno') | null;
}) {
    return (
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
            {a.respuesta && <p className="whitespace-pre-line text-sm text-zinc-900 dark:text-zinc-50">{a.respuesta}</p>}
            {/* Lo urgente va antes que la lista de posibles. */}
            <Lista alarma titulo="Señales de alarma" icono={<AlertTriangle aria-hidden className="h-4 w-4" />} textos={a.alarmas} />
            {a.posibles.length > 0 && (
                <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">Diagnósticos para considerar</p>
                    <ol className="mt-2 space-y-2">
                        {a.posibles.map((d) => (
                            <li key={d.nombre} className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-800/60">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <p className="min-w-0 font-medium text-zinc-900 dark:text-white">
                                        {d.nombre}
                                        {d.codigo && <span className="font-normal text-zinc-600 dark:text-zinc-300"> · {d.codigo}</span>}
                                    </p>
                                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PROBABILIDAD[d.probabilidad].clase}`}>
                                        {PROBABILIDAD[d.probabilidad].texto}
                                    </span>
                                </div>
                                {d.aFavor && (
                                    <p className="mt-1 text-zinc-700 dark:text-zinc-200">
                                        <strong className="font-medium">A favor:</strong> {d.aFavor}
                                    </p>
                                )}
                                {d.enContra && (
                                    <p className="mt-1 text-zinc-700 dark:text-zinc-200">
                                        <strong className="font-medium">En contra o falta:</strong> {d.enContra}
                                    </p>
                                )}
                                {onDiagnostico && <AgregarDiagnostico onAgregar={() => onDiagnostico({ codigo: d.codigo, nombre: d.nombre })} />}
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            <Lista titulo="Qué falta para decidir" icono={<HelpCircle aria-hidden className="h-4 w-4" />} textos={a.faltan} />
            <Lista titulo="Conducta para considerar" icono={<ListChecks aria-hidden className="h-4 w-4" />} textos={a.conducta} />
            <p className="border-t border-zinc-100 pt-2 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
                Apoyo de IA, puede equivocarse. El diagnóstico y la conducta los decide usted.
                {!conHistoria && ' No tuvo a la vista la historia del hospital.'}
            </p>
        </div>
    );
}

function Llenado({
    item,
    contenido,
    onIr,
    onDeshacer,
    onResolver,
}: {
    item: Extract<ItemAsistente, { tipo: 'llenado' }>;
    contenido: ContenidoAtencion;
    onIr: (donde: string) => void;
    onDeshacer: () => void;
    onResolver: (d: DiferenciaIa, como: 'reemplazar' | 'agregar' | 'dejar') => void;
}) {
    const n = item.llenados.length;
    const enlace = 'text-sm font-medium text-violet-800 hover:underline dark:text-violet-300';
    return (
        <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm text-zinc-900 dark:border-violet-800 dark:bg-violet-950/30 dark:text-zinc-50">
            {n > 0 && (
                <div>
                    <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold">{n === 1 ? 'Llené 1 campo.' : `Llené ${n} campos.`} Revíselos.</p>
                        {/* Solo mientras no haya cambiado nada más: si no, borraría lo escrito después. */}
                        {contenido === item.despues && (
                            <button type="button" onClick={onDeshacer} className={`flex shrink-0 items-center gap-1 ${enlace}`}>
                                <Undo2 aria-hidden className="h-4 w-4" /> Deshacer
                            </button>
                        )}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                        {item.llenados.map((l) => (
                            <li key={l.donde}>
                                <button
                                    type="button"
                                    onClick={() => onIr(l.donde)}
                                    className="rounded-full border border-violet-200 bg-white px-2.5 py-1 text-xs text-violet-900 hover:border-violet-400 dark:border-violet-700 dark:bg-zinc-900 dark:text-violet-100"
                                >
                                    {l.nombre}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {item.diferencias.map((d) => (
                <div key={d.donde} className="rounded-lg bg-white p-3 dark:bg-zinc-900">
                    <p className="font-medium">{d.nombre}: ya tenía algo escrito</p>
                    <p className="mt-1 text-zinc-700 dark:text-zinc-200">Escrito: {d.actual}</p>
                    <p className="text-zinc-700 dark:text-zinc-200">Dictado: {d.propuesto}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        <button type="button" onClick={() => onResolver(d, 'dejar')} className={enlace}>
                            Dejar lo escrito
                        </button>
                        <button type="button" onClick={() => onResolver(d, 'reemplazar')} className={enlace}>
                            Usar lo dictado
                        </button>
                        {d.esTexto && (
                            <button type="button" onClick={() => onResolver(d, 'agregar')} className={enlace}>
                                Agregar al final
                            </button>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

/**
 * El panel del asistente de IA: dictar la historia y conversar sobre el caso
 * (docs/PLAN_ATENCION_MEDICA.md §7.4). Fijo a la derecha en pantallas anchas; en
 * las demás se abre encima.
 */
export default function PanelAsistente({
    asistente,
    contenido,
    soloLectura,
    abierto,
    onCerrar,
    onIr,
    onDeshacer,
    onResolver,
    onDiagnostico,
}: {
    asistente: Asistente;
    /** `null` = todavía no se elige qué consulta es. */
    contenido: ContenidoAtencion | null;
    soloLectura: boolean;
    abierto: boolean;
    onCerrar: () => void;
    onIr: (donde: string) => void;
    onDeshacer: (item: Extract<ItemAsistente, { tipo: 'llenado' }>) => void;
    onResolver: (item: ItemAsistente, d: DiferenciaIa, como: 'reemplazar' | 'agregar' | 'dejar') => void;
    onDiagnostico: (d: DiagnosticoAtencion) => 'puesto' | 'ya' | 'lleno';
}) {
    const { items, texto, setTexto, ocupado, llenar, analizar, dictar, grabadora } = asistente;
    const conversacion = useRef<HTMLDivElement>(null);
    // A lo último que llegó, desde su comienzo: un análisis largo se lee de arriba abajo.
    useEffect(() => {
        const caja = conversacion.current;
        const ultimo = caja?.lastElementChild as HTMLElement | null | undefined;
        if (caja && ultimo && (items.length > 0 || ocupado)) caja.scrollTop = ultimo.offsetTop - 16;
    }, [items.length, ocupado]);

    const sinConsulta = contenido === null;
    const quieto = !!ocupado || sinConsulta || grabadora.grabando;
    return (
        <aside
            aria-label="Asistente de IA"
            className={`fixed inset-y-0 right-0 z-40 m-0 w-full max-w-md flex-col border-l border-zinc-200 bg-zinc-50 shadow-xl xl:flex xl:w-96 xl:shadow-none dark:border-zinc-700 dark:bg-zinc-950 ${abierto ? 'flex' : 'hidden'}`}
        >
            <div className="flex items-center gap-3 border-b border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
                <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-700 text-white">
                    <Bot className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-zinc-900 dark:text-white">Asistente de IA</h2>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">Escribe por usted y le ayuda a pensar el caso</p>
                </div>
                <button
                    type="button"
                    onClick={onCerrar}
                    aria-label="Cerrar el asistente"
                    className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 xl:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                    <X aria-hidden className="h-5 w-5" />
                </button>
            </div>

            <div ref={conversacion} className="relative flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-label="Conversación con el asistente">
                {sinConsulta ? (
                    <p className="text-sm text-zinc-700 dark:text-zinc-200">Elija qué consulta es y aquí podrá dictar la historia y pedir un análisis del caso.</p>
                ) : (
                    items.length === 0 && (
                        <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-200">
                            <div className="flex gap-3">
                                <Mic aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-violet-700 dark:text-violet-300" />
                                <p>
                                    <strong className="font-semibold text-zinc-900 dark:text-white">Dicte la historia.</strong> Cuente la consulta
                                    como se la contaría a un colega, y se llenan los campos. Puede dictar por partes, hasta 3 minutos cada una.
                                </p>
                            </div>
                            <div className="flex gap-3">
                                <Sparkles aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-violet-700 dark:text-violet-300" />
                                <p>
                                    <strong className="font-semibold text-zinc-900 dark:text-white">Pida un análisis.</strong> Lee lo escrito en la
                                    consulta y las alergias, los exámenes y el tratamiento de la historia, y le propone diagnósticos para considerar.
                                </p>
                            </div>
                            <p className="rounded-lg bg-white p-3 text-xs dark:bg-zinc-900">
                                Lo que dicte y escriba va al proveedor de IA de la clínica. Del texto se quitan el nombre, el documento y el
                                teléfono del paciente; del audio no se puede: <strong>no los diga al dictar</strong>. Esta conversación no se guarda.
                            </p>
                        </div>
                    )
                )}
                {items.map((i) => {
                    if (i.tipo === 'medico')
                        return (
                            <div key={i.id} className="ml-6 rounded-xl bg-violet-700 p-3 text-sm text-white">
                                {i.dictado && <p className="mb-1 text-xs font-medium text-violet-100">Para llenar la historia</p>}
                                <p className="whitespace-pre-line">{i.texto}</p>
                            </div>
                        );
                    if (i.tipo === 'aviso')
                        return (
                            <p key={i.id} role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                                {i.texto}
                            </p>
                        );
                    if (i.tipo === 'analisis')
                        return <Analisis key={i.id} analisis={i.analisis} conHistoria={i.conHistoria} onDiagnostico={soloLectura ? null : onDiagnostico} />;
                    return (
                        contenido && (
                            <Llenado
                                key={i.id}
                                item={i}
                                contenido={contenido}
                                onIr={onIr}
                                onDeshacer={() => onDeshacer(i)}
                                onResolver={(d, como) => onResolver(i, d, como)}
                            />
                        )
                    );
                })}
                {ocupado && (
                    <p role="status" className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                        <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> {ocupado}
                    </p>
                )}
            </div>

            {!sinConsulta && (
                <div className="space-y-2 border-t border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
                    {!soloLectura && <BotonDictar asistente={asistente} disabled={sinConsulta} className="w-full" />}
                    {grabadora.grabando && (
                        <button type="button" onClick={grabadora.cancelar} className="w-full text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-200">
                            Cancelar la grabación
                        </button>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                        {PREGUNTAS.map((p) => (
                            <button
                                key={p}
                                type="button"
                                disabled={quieto}
                                onClick={() => void analizar(p)}
                                className="rounded-full border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-violet-400 hover:text-violet-800 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-100"
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                    <div className="relative">
                        <textarea
                            rows={3}
                            value={texto}
                            aria-label="Mensaje para el asistente"
                            placeholder="Escriba lo que ve o lo que quiere consultar…"
                            onChange={(e) => setTexto(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !quieto) void analizar(texto);
                            }}
                            className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-3 py-2 pr-11 text-sm text-zinc-900 placeholder:text-zinc-500 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                        <button
                            type="button"
                            disabled={!!ocupado}
                            onClick={() => (grabadora.grabando ? grabadora.detener() : dictar('caja'))}
                            aria-label={grabadora.grabando ? 'Terminar de hablar' : 'Hablar en vez de escribir'}
                            title={grabadora.grabando ? 'Terminar de hablar' : 'Hablar en vez de escribir'}
                            className="absolute right-2 top-2 rounded-lg p-1.5 text-violet-800 hover:bg-violet-50 disabled:opacity-50 dark:text-violet-300 dark:hover:bg-zinc-800"
                        >
                            {grabadora.grabando ? <Square aria-hidden className="h-4 w-4" /> : <Mic aria-hidden className="h-4 w-4" />}
                        </button>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={quieto || !texto.trim()}
                            onClick={() => void analizar(texto)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
                        >
                            <Send aria-hidden className="h-4 w-4" /> Consultar
                        </button>
                        {!soloLectura && (
                            <button
                                type="button"
                                disabled={quieto || !texto.trim()}
                                onClick={() => void llenar(texto)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800"
                            >
                                <ClipboardList aria-hidden className="h-4 w-4" /> Llenar campos
                            </button>
                        )}
                    </div>
                </div>
            )}
        </aside>
    );
}
