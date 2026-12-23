import { Check, ChevronDown, CircleAlert, ShieldAlert, Sparkles, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ProblemaAtencion } from '@agenia/shared';
import { medidaDe } from '../../../components/medico/iconos';
import { Cuadro, TARJETA, TONOS, dicenLoMismo, rotuloLegible, type Tono } from '../../../components/medico/piezas';

const BORDE =
    'rounded-xl border border-zinc-300 bg-white text-zinc-900 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 aria-invalid:border-red-500 disabled:bg-zinc-100 disabled:text-zinc-600';
export const CAJA = `mt-1.5 w-full px-3 py-2 text-sm ${BORDE}`;
/** Un texto largo: crece con lo que se escribe. */
export const TEXTO = `${CAJA} field-sizing-content max-h-80 min-h-15 resize-none`;
export const ETIQUETA = 'block text-sm font-medium text-zinc-700';

export const Obligatorio = () => (
    <span className="text-red-600" title="Obligatorio">
        {' '}
        *
    </span>
);

/** A dónde se va. Las órdenes se marcan por lista: se busca el primer renglón. */
export function irA(donde: string, block: ScrollLogicalPosition = 'center') {
    const el = document.getElementById(donde) ?? document.getElementById(`${donde}-0`);
    el?.scrollIntoView({ block, behavior: 'smooth' });
    el?.focus({ preventScroll: true });
}

/** En un renglón de órdenes, al primer dato vacío (los opcionales van de últimos). */
export function irALoQueFalta(donde: string) {
    irA(donde);
    const datos = document.querySelectorAll<HTMLInputElement>(`#${donde}[role=group] :is(input, select, textarea)`);
    [...datos].find((x) => !x.value.trim())?.focus({ preventScroll: true });
}

/** Los campos de texto largo llegan sin su sección, y estos en el hospital son solo iniciales. */
const INICIALES: Record<string, string> = { EA: 'Enfermedad actual', AF: 'Antecedentes familiares' };
/** Un nombre de tres palabras o más se entiende sin su sección. */
const SE_ENTIENDE_SOLO = 3;

/** «MOTIVO DE CONSULTA › MC» → «Motivo de consulta»; «SIGNOS VITALES › TA» → «TA»; «Endocrino › No refiere» → «Endocrino: no refiere». */
export function nombreCorto(nombre: string): string {
    const partes = nombre.split(' › ');
    const [seccion, campo] = partes.map((p) => rotuloLegible(medidaDe(p)?.nombre ?? p));
    if (!campo || dicenLoMismo(campo, seccion)) return INICIALES[seccion] ?? seccion;
    if (medidaDe(partes[1]) || campo.split(' ').length >= SE_ENTIENDE_SOLO) return campo;
    return `${seccion}: ${campo.charAt(1) === campo.charAt(1).toUpperCase() ? campo : campo.charAt(0).toLowerCase() + campo.slice(1)}`;
}

export function Seccion({
    titulo,
    icono,
    tono = 'azul',
    paso,
    id,
    extra,
    obligatoria = false,
    plegada = false,
    children,
}: {
    titulo: string;
    icono: LucideIcon;
    tono?: Tono;
    /** De qué paso del camino es. */
    paso?: string;
    id?: string;
    /** A la derecha del título. */
    extra?: React.ReactNode;
    /** El asterisco va en el título: la sección es un solo campo. */
    obligatoria?: boolean;
    /** No hay nada que llenar: queda en un renglón que se abre. */
    plegada?: boolean;
    children?: React.ReactNode;
}) {
    const comunes = { id, 'data-paso': paso, tabIndex: id ? -1 : undefined };
    const encabezado = (
        <>
            <Cuadro icono={icono} className={TONOS[tono]} />
            <h2 className="min-w-0 flex-1 text-base font-semibold text-zinc-900">
                {titulo}
                {obligatoria && <Obligatorio />}
            </h2>
            {extra}
        </>
    );
    if (plegada)
        return (
            <details {...comunes} className={`group scroll-mt-44 outline-none ${TARJETA}`}>
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 hover:bg-zinc-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                    {encabezado}
                    <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-zinc-500 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
            </details>
        );
    return (
        <section {...comunes} className={`scroll-mt-44 p-4 outline-none sm:p-5 ${TARJETA}`}>
            <div className="flex flex-wrap items-center gap-3">{encabezado}</div>
            {children && <div className="mt-4">{children}</div>}
        </section>
    );
}

/** Lo que puede hacerle daño al paciente: va antes que todo lo demás. */
export function Graves({ avisos }: { avisos: ProblemaAtencion[] }) {
    return avisos
        .filter((p) => p.grave)
        .map((p) => (
            <p key={p.texto} className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-900 ring-2 ring-red-500">
                <ShieldAlert aria-hidden className="h-5 w-5 shrink-0 text-red-700" />
                <span>{p.texto}</span>
            </p>
        ));
}

/** Lo que está mal o hay que mirar en una parte del formulario. */
export function Problemas({ errores, avisos: todos = [] }: { errores: ProblemaAtencion[]; avisos?: ProblemaAtencion[] }) {
    const avisos = todos.filter((p) => !p.grave);
    if (errores.length + avisos.length === 0) return null;
    const renglon = (p: ProblemaAtencion, Icono: LucideIcon, color: string) => (
        <li key={p.texto} className={`flex gap-1.5 ${color}`}>
            <Icono aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>{p.texto}</span>
        </li>
    );
    return (
        <ul className="mt-1.5 space-y-1 text-xs">
            {errores.map((p) => renglon(p, CircleAlert, 'text-red-700'))}
            {avisos.map((p) => renglon(p, TriangleAlert, 'text-amber-800'))}
        </ul>
    );
}

/** Marca lo que llenó la IA hasta que el médico lo mire o lo cambie. */
export function LlenadoPorIa({
    si,
    className = '',
    onRevisado,
    children,
}: {
    si: boolean;
    className?: string;
    onRevisado: () => void;
    children: React.ReactNode;
}) {
    // Siempre el mismo elemento: si cambiara al quitar la marca, se perdería el cursor del campo.
    return (
        <div className={`${className} ${si ? 'flex flex-col rounded-2xl bg-violet-50 p-2 ring-2 ring-violet-400' : ''}`}>
            {children}
            {si && (
                <p className="mt-1.5 flex items-center justify-between gap-1 text-xs font-medium text-violet-900">
                    <span title="Lo llenó la IA" className="inline-flex items-center gap-1 pl-1">
                        <Sparkles aria-hidden className="h-3.5 w-3.5" /> <span className="sr-only">Lo llenó la </span>IA
                    </span>
                    <button
                        type="button"
                        onClick={onRevisado}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-violet-700 px-2.5 py-1 font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                    >
                        <Check aria-hidden className="h-3.5 w-3.5" /> Está bien
                    </button>
                </p>
            )}
        </div>
    );
}
