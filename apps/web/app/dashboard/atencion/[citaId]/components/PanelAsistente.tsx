'use client';

import { useEffect, useRef, useState } from 'react';
import {
    ArrowRight,
    AudioLines,
    BadgeCheck,
    Bot,
    BrainCircuit,
    Check,
    ClipboardCheck,
    ClipboardList,
    HelpCircle,
    Lightbulb,
    Loader2,
    Mic,
    Minus,
    OctagonAlert,
    Pill,
    Plus,
    Route,
    ShieldAlert,
    Sparkles,
    Square,
    Undo2,
    WandSparkles,
    X,
    type LucideIcon,
} from 'lucide-react';
import type { AnalisisIa, ContenidoAtencion, DiagnosticoAtencion, DiferenciaIa } from '@agenia/shared';
import { Anillo } from '../../../components/medico/piezas';
import { nombreCorto } from './piezas';
import type { Asistente, ItemAsistente } from './useAsistente';

const PREGUNTAS: readonly (readonly [LucideIcon, string])[] = [
    [BrainCircuit, 'Analice el caso'],
    [HelpCircle, '¿Qué me falta preguntar o examinar?'],
    [Pill, 'Revise lo que formulé'],
];
const PROBABILIDAD = {
    ALTA: { texto: 'Más probable', barras: 3 },
    MEDIA: { texto: 'Posible', barras: 2 },
    BAJA: { texto: 'Menos probable', barras: 1 },
} as const;
/** De la voz a la historia: lo mismo que se explica con la conversación vacía. */
const PASOS: readonly (readonly [LucideIcon, string, string])[] = [
    [Mic, 'Usted habla', 'Cuente la consulta como a un colega, por partes de hasta 3 minutos.'],
    [WandSparkles, 'La IA escribe', 'Llena los campos, los diagnósticos, la fórmula y las órdenes.'],
    [BadgeCheck, 'Usted revisa', 'Lo de la IA queda en morado hasta que usted lo acepte.'],
];

export const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const LLENO = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition-colors disabled:opacity-50';

/** El botón grande de dictar: el mismo en el panel y en la barra de abajo. */
export function BotonDictar({
    asistente,
    disabled,
    className,
    soloIcono = '',
}: {
    asistente: Asistente;
    disabled: boolean;
    className: string;
    /** Dónde el nombre queda solo para el lector de pantalla. */
    soloIcono?: string;
}) {
    const { grabadora, ocupado, dictar } = asistente;
    if (grabadora.grabando)
        return (
            <button type="button" onClick={grabadora.detener} className={`${LLENO} bg-red-600 hover:bg-red-700 ${className}`}>
                <Square aria-hidden className="h-4 w-4 fill-current" />
                Terminar dictado · <span className="tabular-nums">{reloj(grabadora.segundos)}</span>
            </button>
        );
    return (
        <button type="button" disabled={disabled || !!ocupado} onClick={() => dictar('historia')} className={`${LLENO} bg-violet-700 hover:bg-violet-800 ${className}`}>
            {ocupado ? <Loader2 aria-hidden className="h-5 w-5 animate-spin" /> : <Mic aria-hidden className="h-5 w-5" />}
            <span className={soloIcono}>Dictar la historia</span>
        </button>
    );
}

const BARRAS = 27;
/** La voz mientras se graba: se ve que sí está oyendo. */
function Onda({ oir }: { oir: () => AnalyserNode | null }) {
    const caja = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let cuadro = 0;
        const pintar = () => {
            cuadro = requestAnimationFrame(pintar);
            const analizador = oir();
            if (!analizador || !caja.current) return;
            const datos = new Uint8Array(analizador.frequencyBinCount);
            analizador.getByteFrequencyData(datos);
            [...caja.current.children].forEach((b, i) => {
                // Los tonos de la voz, del centro hacia los lados.
                const fuerza = datos[2 + Math.abs(i - (BARRAS - 1) / 2)] / 255;
                (b as HTMLElement).style.transform = `scaleY(${Math.max(0.08, fuerza)})`;
            });
        };
        pintar();
        return () => cancelAnimationFrame(cuadro);
    }, [oir]);
    return (
        <div ref={caja} aria-hidden className="flex h-14 items-center justify-center gap-1">
            {Array.from({ length: BARRAS }, (_, i) => (
                <span key={i} className="h-full w-1.5 scale-y-[.08] rounded-full bg-violet-600" />
            ))}
        </div>
    );
}

function Lista({ titulo, icono: Icono, textos, alarma = false }: { titulo: string; icono: LucideIcon; textos: string[]; alarma?: boolean }) {
    if (textos.length === 0) return null;
    return (
        <div className={alarma ? 'rounded-xl bg-red-50 p-3 text-red-900 ring-1 ring-red-300' : 'text-zinc-800'}>
            <p className="flex items-center gap-2 text-sm font-semibold">
                <Icono aria-hidden className={`h-4 w-4 shrink-0 ${alarma ? 'text-red-700' : 'text-violet-700'}`} /> {titulo}
            </p>
            <ul className="mt-1.5 space-y-1.5 text-sm">
                {textos.map((t) => (
                    <li key={t} className="flex gap-2">
                        <span aria-hidden className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${alarma ? 'bg-red-600' : 'bg-violet-400'}`} />
                        <span>{t}</span>
                    </li>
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
    if (r)
        return (
            <p role="status" className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <Check aria-hidden className="h-4 w-4 shrink-0" /> {RESPUESTA_DX[r]}
            </p>
        );
    return (
        <button
            type="button"
            onClick={() => setR(onAgregar())}
            className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-100 px-3 text-sm font-semibold text-violet-900 hover:bg-violet-200"
        >
            <Plus aria-hidden className="h-4 w-4" /> Agregar a los diagnósticos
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
        <div className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-zinc-200">
            {a.respuesta && <p className="whitespace-pre-line text-sm text-zinc-900">{a.respuesta}</p>}
            {/* Lo urgente va antes que la lista de posibles. */}
            <Lista alarma titulo="Señales de alarma" icono={OctagonAlert} textos={a.alarmas} />
            {a.posibles.length > 0 && (
                <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                        <Lightbulb aria-hidden className="h-4 w-4 text-violet-700" /> Diagnósticos para considerar
                    </p>
                    <ol className="mt-2 space-y-2">
                        {a.posibles.map((d) => {
                            const { texto, barras } = PROBABILIDAD[d.probabilidad];
                            return (
                                <li key={d.nombre} className="rounded-xl bg-zinc-50 p-3 text-sm ring-1 ring-zinc-200">
                                    <p className="font-semibold text-zinc-900">
                                        {d.nombre}
                                        {d.codigo && <span className="font-normal text-zinc-600"> · {d.codigo}</span>}
                                    </p>
                                    <p className="mt-1 flex items-center gap-2 text-xs font-medium text-violet-900">
                                        <span aria-hidden className="flex gap-0.5">
                                            {[1, 2, 3].map((n) => (
                                                <span key={n} className={`h-1.5 w-5 rounded-full ${n <= barras ? 'bg-violet-700' : 'bg-violet-200'}`} />
                                            ))}
                                        </span>
                                        {texto}
                                    </p>
                                    {d.aFavor && (
                                        <p className="mt-2 flex gap-1.5 text-zinc-700">
                                            <Plus aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                                            <span>
                                                <strong className="font-medium">A favor:</strong> {d.aFavor}
                                            </span>
                                        </p>
                                    )}
                                    {d.enContra && (
                                        <p className="mt-1 flex gap-1.5 text-zinc-700">
                                            <Minus aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                                            <span>
                                                <strong className="font-medium">En contra o falta:</strong> {d.enContra}
                                            </span>
                                        </p>
                                    )}
                                    {onDiagnostico && <AgregarDiagnostico onAgregar={() => onDiagnostico({ codigo: d.codigo, nombre: d.nombre })} />}
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
            <Lista titulo="Qué falta para decidir" icono={HelpCircle} textos={a.faltan} />
            <Lista titulo="Conducta para considerar" icono={Route} textos={a.conducta} />
            <p className="flex gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-600">
                <ShieldAlert aria-hidden className="h-4 w-4 shrink-0" />
                <span>
                    Apoyo de IA, puede equivocarse. El diagnóstico y la conducta los decide usted.
                    {!conHistoria && ' No tuvo a la vista la historia del hospital.'}
                </span>
            </p>
        </div>
    );
}

const ACCION = 'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold';

function Llenado({
    item,
    contenido,
    quieto,
    onIr,
    onDeshacer,
    onResolver,
    onAnalizar,
}: {
    item: Extract<ItemAsistente, { tipo: 'llenado' }>;
    contenido: ContenidoAtencion;
    quieto: boolean;
    onIr: (donde: string) => void;
    onDeshacer: () => void;
    onResolver: (d: DiferenciaIa, como: 'reemplazar' | 'agregar' | 'dejar') => void;
    onAnalizar: () => void;
}) {
    const n = item.llenados.length;
    const faltan = new Set(contenido.porRevisar);
    const mirados = item.llenados.filter((l) => !faltan.has(l.donde)).length;
    const siguiente = item.llenados.find((l) => faltan.has(l.donde));
    return (
        <div className="space-y-3 rounded-2xl bg-violet-50 p-4 text-sm text-zinc-900 ring-1 ring-violet-200">
            {n > 0 && (
                <>
                    <div className="flex items-center gap-3">
                        <span className={mirados === n ? 'text-emerald-700' : 'text-violet-700'}>
                            <Anillo valor={mirados} total={n} tam={52}>
                                {mirados === n ? <Check aria-hidden className="h-5 w-5" /> : <Sparkles aria-hidden className="h-5 w-5" />}
                            </Anillo>
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-base font-semibold">{n === 1 ? 'Llené 1 campo.' : `Llené ${n} campos.`}</p>
                            <p className="text-zinc-700">{mirados === n ? 'Ya los revisó todos.' : `Revisó ${mirados} de ${n}.`}</p>
                        </div>
                        {/* Solo mientras no haya cambiado nada más: si no, borraría lo escrito después. */}
                        {contenido === item.despues && (
                            <button type="button" onClick={onDeshacer} className={`${ACCION} text-violet-900 hover:bg-violet-100`}>
                                <Undo2 aria-hidden className="h-4 w-4" /> Deshacer
                            </button>
                        )}
                    </div>
                    <ul className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto p-px">
                        {item.llenados.map((l) => {
                            const falta = faltan.has(l.donde);
                            return (
                                <li key={l.donde}>
                                    <button
                                        type="button"
                                        onClick={() => onIr(l.donde)}
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${falta ? 'bg-white text-violet-900 ring-violet-300 hover:ring-violet-600' : 'bg-emerald-50 text-emerald-900 ring-emerald-200'}`}
                                    >
                                        {!falta && <Check aria-hidden className="h-3 w-3" />}
                                        {nombreCorto(l.nombre)}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
            {item.diferencias.map((d) => (
                <div key={d.donde} className="rounded-xl bg-white p-3 ring-1 ring-amber-300">
                    <p className="font-semibold">{nombreCorto(d.nombre)}: ya tenía algo escrito</p>
                    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-zinc-700">
                        <dt className="text-xs leading-5 text-zinc-600">Escrito</dt>
                        <dd>{d.actual}</dd>
                        <dt className="text-xs leading-5 text-violet-800">Dictado</dt>
                        <dd>{d.propuesto}</dd>
                    </dl>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => onResolver(d, 'dejar')} className={`${ACCION} bg-zinc-100 text-zinc-800 hover:bg-zinc-200`}>
                            Dejar lo escrito
                        </button>
                        <button type="button" onClick={() => onResolver(d, 'reemplazar')} className={`${ACCION} bg-violet-700 text-white hover:bg-violet-800`}>
                            Usar lo dictado
                        </button>
                        {d.esTexto && (
                            <button type="button" onClick={() => onResolver(d, 'agregar')} className={`${ACCION} bg-violet-100 text-violet-900 hover:bg-violet-200`}>
                                Agregar al final
                            </button>
                        )}
                    </div>
                </div>
            ))}
            {siguiente && (
                <button
                    type="button"
                    onClick={() => onIr(siguiente.donde)}
                    className={`${ACCION} w-full justify-center bg-violet-700 py-2 text-sm text-white hover:bg-violet-800`}
                >
                    <ClipboardCheck aria-hidden className="h-4 w-4" /> {mirados === 0 ? 'Revisar lo que llené' : 'Seguir revisando'}
                </button>
            )}
            {n > 0 && (
                <button type="button" disabled={quieto} onClick={onAnalizar} className={`${ACCION} w-full justify-center bg-white py-2 text-sm text-violet-900 ring-1 ring-violet-300 hover:bg-violet-100 disabled:opacity-50`}>
                    <BrainCircuit aria-hidden className="h-4 w-4" /> Pedir el análisis del caso
                </button>
            )}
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
            className={`fixed inset-y-0 right-0 z-40 m-0 w-full max-w-md flex-col border-l border-zinc-200 bg-zinc-50 shadow-xl xl:flex xl:w-96 xl:shadow-none ${abierto ? 'flex' : 'hidden'}`}
        >
            <div className="flex items-center gap-3 bg-violet-700 p-4 text-white">
                <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                    <Bot className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold leading-tight">Asistente de IA</h2>
                    <p className="text-sm text-violet-100">Escribe por usted y piensa con usted</p>
                </div>
                <button type="button" onClick={onCerrar} aria-label="Cerrar el asistente" className="rounded-xl p-2 text-violet-100 hover:bg-white/15 xl:hidden">
                    <X aria-hidden className="h-5 w-5" />
                </button>
            </div>

            <div ref={conversacion} className="relative flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-label="Conversación con el asistente">
                {items.length === 0 && (
                    <>
                        <ol className="space-y-1">
                            {PASOS.map(([Icono, titulo, dice], i) => (
                                <li key={titulo} className="flex gap-3">
                                    <span aria-hidden className="flex flex-col items-center gap-1">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-800">
                                            <Icono className="h-5 w-5" />
                                        </span>
                                        {i < PASOS.length - 1 && <span className="min-h-3 w-0.5 flex-1 rounded-full bg-violet-200" />}
                                    </span>
                                    <span className="pb-3 text-sm text-zinc-700">
                                        <strong className="block font-semibold text-zinc-900">{titulo}</strong>
                                        {dice}
                                    </span>
                                </li>
                            ))}
                        </ol>
                        {sinConsulta && (
                            <p className="flex items-center gap-2 rounded-xl bg-violet-100 p-3 text-sm font-medium text-violet-900">
                                <ArrowRight aria-hidden className="h-4 w-4 shrink-0 rotate-180" /> Primero elija qué consulta es.
                            </p>
                        )}
                        <p className="flex gap-2 rounded-xl bg-white p-3 text-xs text-zinc-700 ring-1 ring-zinc-200">
                            <ShieldAlert aria-hidden className="h-4 w-4 shrink-0 text-amber-700" />
                            <span>
                                <strong>Al dictar, no diga el nombre, el documento ni el teléfono del paciente:</strong> el audio va al proveedor de IA de la
                                clínica y de ahí no se pueden quitar; del texto sí se quitan. Esta conversación no se guarda.
                            </span>
                        </p>
                    </>
                )}
                {items.map((i) => {
                    if (i.tipo === 'medico')
                        return (
                            <div key={i.id} className="ml-6 rounded-2xl rounded-br-md bg-violet-700 p-3 text-sm text-white">
                                {i.dictado && (
                                    <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-violet-100">
                                        <AudioLines aria-hidden className="h-3.5 w-3.5" /> Para llenar la historia
                                    </p>
                                )}
                                <p className="whitespace-pre-line">{i.texto}</p>
                            </div>
                        );
                    if (i.tipo === 'aviso')
                        return (
                            <p key={i.id} role="alert" className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-300">
                                <OctagonAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> <span>{i.texto}</span>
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
                                quieto={quieto}
                                onIr={onIr}
                                onDeshacer={() => onDeshacer(i)}
                                onResolver={(d, como) => onResolver(i, d, como)}
                                onAnalizar={() => void analizar(PREGUNTAS[0][1])}
                            />
                        )
                    );
                })}
                {ocupado && (
                    <p role="status" className="flex items-center gap-3 rounded-2xl bg-white p-3 text-sm font-medium text-violet-900 ring-1 ring-violet-200">
                        <span aria-hidden className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-800">
                            <span className="absolute inset-0 animate-ping rounded-full bg-violet-200 motion-reduce:hidden" />
                            <Sparkles className="relative h-4 w-4" />
                        </span>
                        {ocupado}
                    </p>
                )}
            </div>

            {!sinConsulta && (
                <div className="space-y-3 border-t border-zinc-200 bg-white p-4">
                    {grabadora.grabando && <Onda oir={grabadora.oir} />}
                    {!soloLectura && <BotonDictar asistente={asistente} disabled={sinConsulta} className="h-12 w-full" />}
                    {grabadora.grabando && (
                        <button type="button" onClick={grabadora.cancelar} className="w-full text-sm font-medium text-zinc-700 hover:underline">
                            Cancelar la grabación
                        </button>
                    )}
                    {!grabadora.grabando && (
                        <div className="grid grid-cols-3 gap-2">
                            {PREGUNTAS.map(([Icono, p]) => (
                                <button
                                    key={p}
                                    type="button"
                                    disabled={quieto}
                                    onClick={() => void analizar(p)}
                                    className="flex flex-col items-center gap-1.5 rounded-xl bg-violet-50 px-1.5 py-2.5 text-center text-xs font-medium leading-tight text-violet-950 transition-colors hover:bg-violet-100 disabled:opacity-50"
                                >
                                    <Icono aria-hidden className="h-5 w-5 text-violet-700" /> {p}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="rounded-xl border border-zinc-300 bg-white focus-within:border-violet-600 focus-within:ring-2 focus-within:ring-violet-600/20">
                        <textarea
                            rows={2}
                            value={texto}
                            aria-label="Mensaje para el asistente"
                            placeholder="Escriba o consulte algo…"
                            onChange={(e) => setTexto(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !quieto) void analizar(texto);
                            }}
                            className="field-sizing-content max-h-40 min-h-14 w-full resize-none bg-transparent px-3 pt-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-500"
                        />
                        <div className="flex items-center gap-1.5 p-1.5">
                            <button
                                type="button"
                                disabled={!!ocupado}
                                onClick={() => (grabadora.grabando ? grabadora.detener() : dictar('caja'))}
                                aria-label={grabadora.grabando ? 'Terminar de hablar' : 'Hablar en vez de escribir'}
                                title={grabadora.grabando ? 'Terminar de hablar' : 'Hablar en vez de escribir'}
                                className="mr-auto rounded-lg p-2 text-violet-800 hover:bg-violet-50 disabled:opacity-50"
                            >
                                {grabadora.grabando ? <Square aria-hidden className="h-4 w-4" /> : <Mic aria-hidden className="h-4 w-4" />}
                            </button>
                            {!soloLectura && (
                                <button
                                    type="button"
                                    disabled={quieto || !texto.trim()}
                                    onClick={() => void llenar(texto)}
                                    className={`${ACCION} h-8 text-sm text-violet-900 hover:bg-violet-50 disabled:opacity-50`}
                                >
                                    <ClipboardList aria-hidden className="h-4 w-4" /> Llenar campos
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={quieto || !texto.trim()}
                                onClick={() => void analizar(texto)}
                                className={`${ACCION} h-8 bg-violet-700 px-3 text-sm text-white hover:bg-violet-800 disabled:opacity-50`}
                            >
                                Consultar <ArrowRight aria-hidden className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </aside>
    );
}
