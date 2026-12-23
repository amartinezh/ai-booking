import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { normalizarBusqueda } from '@agenia/shared';

/** Las piezas gráficas que comparten las pantallas del médico: Mi agenda, la atención y la historia del hospital. */

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
const SIGLAS =
    /\b(e\.a\.p\.b|ic\/c|eps|ips|hta|epoc|vih|its|ekg|rx|tac|pyp|dm|ecv|tbc|tia|icc|irc|hie|fum|orl|dpn|mc|ea|af|ta|fc|fr|imc|qrs|pr|rr|st|tfg|hdl|ldl|cv|diu|acos|ii|iii|iv)\b/g;
const todoEnMayuscula = (t: string) => t === t.toUpperCase();
const inicial = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

/** «LUZ MARINA DE LA CRUZ» → «Luz Marina de la Cruz». Solo cambia mayúsculas: no quita ni agrega una letra. */
export function nombreLegible(nombre: string): string {
    if (!todoEnMayuscula(nombre)) return nombre;
    return nombre
        .toLowerCase()
        .split(' ')
        .map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : inicial(p)))
        .join(' ');
}

/** «CONTROL DE HIPERTENSOS» → «Control de hipertensos». */
export function textoLegible(texto: string): string {
    const t = texto.trim();
    return todoEnMayuscula(t) ? inicial(t.toLowerCase().replace(SIGLAS, (s) => s.toUpperCase())) : t;
}

/** Las palabras que en los formularios y servicios del hospital están sin tilde o mal escritas. */
const BIEN_ESCRITAS = new Map(
    (
        'ácido alcohólicas alérgicos ambulatoria análisis atención citología clínica clínicas clínico clínicos común condón crónicos cutánea diagnóstico dirección ' +
        'disminución educación enfermería estrés exámenes farmacológicos físico física ginecoobstétricos inhalación intradérmica inyección médica médico neurológico nutrición ' +
        'ocupación odontología odontológica oftálmica órganos ótica patológicos planificación próximo psicología quirúrgicos realización remisión retinopatía revisión ' +
        'sintomático subcutánea tecnología teléfono termoalgésica tópica tórax tóxicos transdérmica última vacunación valoración vasectomía'
    )
        .split(' ')
        .map((p): [string, string] => [p.normalize('NFD').replace(/\p{M}/gu, ''), p]),
)
    .set('ambularoria', 'ambulatoria')
    .set('cardiorespiratorio', 'cardiorrespiratorio')
    .set('si', 'sí')
    .set('transfucionales', 'transfusionales')
    .set('trgilicéridos', 'triglicéridos');

/**
 * Un rótulo del hospital (campo, sección, opción o servicio) como se lee bien: sin
 * mayúsculas de más, sin el punto o el asterisco del final y con sus tildes.
 * Es solo para mostrar: lo que se guarda va por el número del campo. No es para lo
 * que escribió un médico, que se muestra tal cual.
 */
export function rotuloLegible(texto: string): string {
    const t = textoLegible(texto.trim().replace(/(?<!\.\p{L})\s*[.*]+$/u, '')).replace(/\p{L}+/gu, (p) => {
        const propia = /^\p{Lu}\p{Ll}+$/u.test(p) ? p.toLowerCase() : p;
        return BIEN_ESCRITAS.get(propia) ?? propia;
    });
    return inicial(t.replace(/ \(s\)$/, 's'));
}

/** «Consulta ambulatoria de medicina general» → «Medicina general»: en estas pantallas todo es una consulta. */
export const servicioCorto = (nombre: string) =>
    inicial(rotuloLegible(nombre).replace(/^consulta( (ambulatoria|médica|externa))*( (de|por))? (?!(ambulatoria|médica|externa)$)/i, ''));

/** El campo se llama igual que su sección, o con sus iniciales: «Motivo de consulta» y «MC». */
export function dicenLoMismo(campo: string, seccion: string): boolean {
    const c = normalizarBusqueda(rotuloLegible(campo));
    const s = normalizarBusqueda(rotuloLegible(seccion));
    return c === s || c === s.split(' ').filter((p) => p.length > 2).map((p) => p[0]).join('');
}

// Sin rojo, verde, ámbar ni morado: esos dicen algo (estado o IA) y aquí el color no dice nada.
const FONDOS = [
    'bg-sky-100 text-sky-900',
    'bg-indigo-100 text-indigo-900',
    'bg-teal-100 text-teal-900',
    'bg-pink-100 text-pink-900',
    'bg-orange-100 text-orange-900',
    'bg-slate-200 text-slate-900',
];

/** Las iniciales del paciente sobre un color fijo para cada nombre. */
export function Avatar({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
    const p = nombre.split(/\s+/).filter((x) => x && !PARTICULAS.has(x.toLowerCase()));
    const letras = [p[0], p.length > 3 ? p[2] : p[1]].map((x) => x?.charAt(0) ?? '').join('');
    const fondo = FONDOS[[...nombre].reduce((n, c) => n + c.charCodeAt(0), 0) % FONDOS.length];
    return (
        <span
            aria-hidden
            className={`flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${grande ? 'h-16 w-16 text-xl' : 'h-11 w-11 text-sm'} ${fondo}`}
        >
            {letras.toUpperCase()}
        </span>
    );
}

/** Un icono que se elige según el nombre de lo que acompaña. */
export function Icono({ de: Este, className }: { de?: LucideIcon; className?: string }) {
    return Este ? <Este aria-hidden className={className} /> : null;
}

/** Un dato con su icono. La etiqueta queda para el lector de pantalla y al pasar el ratón. */
export function Dato({ icono, etiqueta, children }: { icono: LucideIcon; etiqueta: string; children?: ReactNode }) {
    return (
        <span title={etiqueta} className="inline-flex min-w-0 items-center gap-1.5">
            <Icono de={icono} className="h-4 w-4 shrink-0 text-zinc-500" />
            <span className="sr-only">
                {etiqueta}
                {children ? ': ' : ''}
            </span>
            {children && <span className="truncate">{children}</span>}
        </span>
    );
}

/** El color dice algo: azul la consulta, verde azulado las órdenes, morado la IA, y rojo, ámbar o verde un estado. */
export const TONOS = {
    azul: 'bg-blue-50 text-blue-800',
    orden: 'bg-teal-50 text-teal-800',
    ia: 'bg-violet-100 text-violet-900',
    bien: 'bg-emerald-50 text-emerald-800',
    ojo: 'bg-amber-100 text-amber-900',
    mal: 'bg-red-100 text-red-800',
    gris: 'bg-zinc-100 text-zinc-700',
} as const;
export type Tono = keyof typeof TONOS;

/** Un estado: el color va siempre con su icono y su palabra. */
export function Marca({ tono, icono, children }: { tono: Tono; icono?: LucideIcon; children: ReactNode }) {
    return (
        <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONOS[tono]}`}>
            <Icono de={icono} className="h-3.5 w-3.5 shrink-0" />
            {children}
        </span>
    );
}

/** El icono de una sección, en su cuadro de color. */
export function Cuadro({ icono, className = TONOS.azul }: { icono: LucideIcon; className?: string }) {
    return (
        <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${className}`}>
            <Icono de={icono} className="h-5 w-5" />
        </span>
    );
}

/** Cuánto va de un total. El color sale del texto (`currentColor`); lo que dice va en el centro o al lado. */
export function Anillo({ valor, total, tam = 56, children }: { valor: number; total: number; tam?: number; children?: ReactNode }) {
    const largo = 2 * Math.PI * 20;
    const parte = total > 0 ? Math.min(Math.max(valor / total, 0), 1) : 0;
    return (
        <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: tam, height: tam }}>
            <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90">
                <circle cx="24" cy="24" r="20" fill="none" strokeWidth="5" className="stroke-current opacity-20" />
                {parte > 0 && (
                    <circle
                        cx="24"
                        cy="24"
                        r="20"
                        fill="none"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={largo}
                        strokeDashoffset={largo * (1 - parte)}
                        className="stroke-current transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none"
                    />
                )}
            </svg>
            <span className="relative">{children}</span>
        </span>
    );
}

/** El título de una página: su icono en el cuadro azul, una línea que dice para qué es y, a la derecha, su botón. */
export function Encabezado({ icono, titulo, children, accion }: { icono: LucideIcon; titulo: string; children?: ReactNode; accion?: ReactNode }) {
    return (
        <header className="flex flex-wrap items-center gap-4">
            <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-white">
                <Icono de={icono} className="h-7 w-7" />
            </span>
            <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">{titulo}</h1>
                {children && <p className="text-zinc-600 dark:text-zinc-400">{children}</p>}
            </div>
            {accion}
        </header>
    );
}

export function VolverALaAgenda() {
    return (
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-blue-700 hover:text-blue-900">
            <ArrowLeft aria-hidden className="h-4 w-4" /> Mi agenda
        </Link>
    );
}

/** Un botón que es solo su icono: el nombre sale al pasar el ratón y lo lee el lector de pantalla. */
export const BOTON_ICONO =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50';
export const BOTON_LLENO =
    'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:opacity-50';
export const BOTON_SUAVE =
    'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-50 px-4 text-sm font-semibold text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-50';
/** La tarjeta blanca de estas pantallas. */
export const TARJETA = 'rounded-2xl bg-white ring-1 ring-zinc-200';
