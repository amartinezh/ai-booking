import type { ProblemaAtencion } from '@agenia/shared';

export const CAJA =
    'mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-300';
export const ETIQUETA = 'block text-sm font-medium text-zinc-700 dark:text-zinc-200';
export const BOTON =
    'rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800';

export function Seccion({ titulo, children, id }: { titulo: string; children: React.ReactNode; id?: string }) {
    return (
        <section id={id} tabIndex={id ? -1 : undefined} className="scroll-mt-28 rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
            <h2 className="mb-3 text-base font-semibold text-zinc-900 dark:text-white">{titulo}</h2>
            {children}
        </section>
    );
}

/** Lo que está mal o hay que mirar en una parte del formulario. */
export function Problemas({ errores, avisos = [] }: { errores: ProblemaAtencion[]; avisos?: ProblemaAtencion[] }) {
    if (errores.length + avisos.length === 0) return null;
    return (
        <ul className="mt-1 space-y-0.5 text-xs">
            {errores.map((p) => (
                <li key={p.texto} className="text-red-700 dark:text-red-300">
                    {p.texto}
                </li>
            ))}
            {avisos.map((p) => (
                <li key={p.texto} className="text-amber-800 dark:text-amber-300">
                    {p.texto}
                </li>
            ))}
        </ul>
    );
}

/** Marca lo que llenó la IA hasta que el médico lo mire o lo cambie. */
export function LlenadoPorIa({
    si,
    ancho = false,
    onRevisado,
    children,
}: {
    si: boolean;
    /** Ocupa el renglón completo del formulario. */
    ancho?: boolean;
    onRevisado: () => void;
    children: React.ReactNode;
}) {
    // Siempre el mismo elemento: si cambiara al quitar la marca, se perdería el cursor del campo.
    return (
        <div className={`${ancho ? 'sm:col-span-full' : ''} ${si ? 'rounded-lg bg-violet-50 p-2 ring-1 ring-violet-300 dark:bg-violet-950/40 dark:ring-violet-700' : ''}`}>
            {children}
            {si && (
                <p className="mt-1 flex items-center justify-between gap-2 text-xs text-violet-900 dark:text-violet-200">
                    Lo llenó la IA
                    <button type="button" onClick={onRevisado} className="font-medium underline">
                        Está bien
                    </button>
                </p>
            )}
        </div>
    );
}
