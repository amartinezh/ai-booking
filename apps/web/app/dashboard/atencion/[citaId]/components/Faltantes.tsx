import { ChevronDown, ListTodo, Sparkles, UserRoundPen, type LucideIcon } from 'lucide-react';
import type { ProblemaAtencion } from '@agenia/shared';
import { medidaDe } from '../../../components/medico/iconos';
import { Cuadro, TONOS, dicenLoMismo, rotuloLegible } from '../../../components/medico/piezas';
import { listaDe, type Paso } from './Camino';
import { irALoQueFalta, nombreCorto } from './piezas';

export const ID_FALTANTES = 'lo-que-falta';

interface Falta {
    donde: string;
    nombre: string;
    /** Lo que pasa, cuando no es solo que está vacío. */
    dice: string;
}

/** «SIGNOS VITALES › Talla: va en metros.» → [«SIGNOS VITALES › Talla», «va en metros»]. */
function partir(texto: string): [string, string] {
    const t = texto.replace(/\.$/, '');
    const corte = t.indexOf(': ', Math.max(0, t.lastIndexOf(' › ')));
    return corte < 0 ? [t, ''] : [t.slice(0, corte), t.slice(corte + 2)];
}

/** Lo de un mismo sitio va junto: «Acetaminofén · falta la vía · falta la cantidad». */
export function faltasDe(errores: ProblemaAtencion[]): Falta[] {
    const r = new Map<string, Falta>();
    for (const p of errores) {
        const [nombre, dice] = partir(p.texto);
        const queda = dice === 'es obligatorio' ? '' : dice;
        const previa = r.get(p.donde);
        if (previa?.nombre === nombre) previa.dice += ` · ${queda}`;
        else r.set(previa ? `${p.donde} ${p.texto}` : p.donde, { donde: p.donde, nombre, dice: queda });
    }
    // Dentro de su parte basta el nombre del campo, si no hay otro que se llame igual.
    const solo = (n: string) => {
        const [seccion, campo] = n.split(' › ');
        return !campo || dicenLoMismo(campo, seccion) ? rotuloLegible(seccion) : rotuloLegible(medidaDe(campo)?.nombre ?? campo);
    };
    const campos = [...r.values()].filter((f) => f.donde.startsWith('campo-'));
    return [...r.values()].map((f) => {
        if (!campos.includes(f)) return f;
        const nombre = solo(f.nombre);
        return { ...f, nombre: campos.some((x) => x !== f && solo(x.nombre) === nombre) ? nombreCorto(f.nombre) : nombre };
    });
}

export const IA_POR_REVISAR = 'ia-por-revisar';

/** Lo que falta para terminar, por partes de la consulta: cada cosa lleva a su sitio. */
export default function Faltantes({ pasos, errores, porRevisar }: { pasos: Paso[]; errores: ProblemaAtencion[]; porRevisar: number }) {
    const datos = errores.filter((p) => p.donde !== IA_POR_REVISAR).length;
    const partes: { clave: string; nombre: string; icono: LucideIcon; suyos: ProblemaAtencion[] }[] = [
        { clave: 'paciente', nombre: 'Paciente', icono: UserRoundPen, suyos: errores.filter((p) => p.donde === 'paciente') },
        ...pasos.map((x) => ({ clave: x.clave, nombre: x.nombre, icono: x.icono, suyos: errores.filter((p) => x.donde.includes(listaDe(p.donde))) })),
        {
            clave: 'ia',
            nombre: 'Lo de la IA',
            icono: Sparkles,
            suyos: porRevisar > 0 ? [{ donde: IA_POR_REVISAR, texto: porRevisar === 1 ? 'Revisar el dato que llenó' : `Revisar los ${porRevisar} datos que llenó` }] : [],
        },
    ];
    return (
        <details id={ID_FALTANTES} open tabIndex={-1} className="group scroll-mt-4 rounded-2xl bg-white outline-none ring-2 ring-red-400">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
                <Cuadro icono={ListTodo} className={TONOS.mal} />
                <span className="flex-1 text-base font-semibold text-zinc-900">
                    {datos === 0 ? 'Solo falta que revise lo de la IA' : datos === 1 ? 'Falta 1 dato para terminar' : `Faltan ${datos} datos para terminar`}
                </span>
                <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-zinc-500 transition-transform group-open:rotate-180" />
            </summary>
            <ul className="px-4 pb-2 sm:px-5">
                {partes
                    .filter((x) => x.suyos.length > 0)
                    .map(({ clave, nombre, icono: Icono, suyos }) => (
                        <li key={clave} className="grid gap-2 border-t border-zinc-100 py-3 sm:grid-cols-[9.5rem_1fr] sm:gap-4">
                            <p className="flex items-center gap-2 self-start text-sm font-semibold text-zinc-900">
                                <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${clave === 'ia' ? TONOS.ia : TONOS.mal}`}>
                                    <Icono className="h-4 w-4" />
                                </span>
                                {nombre} {clave !== 'ia' && <span className="font-normal text-zinc-600">{suyos.length}</span>}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {faltasDe(suyos).map((f) => (
                                    <button
                                        key={f.donde + f.nombre}
                                        type="button"
                                        onClick={() => irALoQueFalta(f.donde)}
                                        className="rounded-2xl bg-white px-3 py-1 text-left text-sm font-medium text-zinc-900 ring-1 ring-zinc-300 transition-colors hover:bg-red-50 hover:ring-red-400"
                                    >
                                        {f.nombre}
                                        {f.dice && <span className="font-normal text-red-700"> · {f.dice}</span>}
                                    </button>
                                ))}
                            </div>
                        </li>
                    ))}
            </ul>
        </details>
    );
}
