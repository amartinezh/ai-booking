'use client';

import { listaRips, nombreDelCampo, puedeNoTomarse, type CampoPlantilla, type ProblemaAtencion } from '@agenia/shared';
import { CAJA, ETIQUETA, Problemas } from './piezas';

/** Un campo de la plantilla del hospital, según su tipo. Las opciones de un grupo van en `GrupoDeOpciones`. */
export default function CampoCnt({
    campo,
    valor,
    automatico,
    noTomado,
    onValor,
    onNoTomado,
    errores,
    avisos,
}: {
    campo: CampoPlantilla;
    valor: string;
    /** Lo llena AgenIA: se muestra y no se escribe. */
    automatico: boolean;
    noTomado: boolean;
    onValor: (v: string) => void;
    onNoTomado: (si: boolean) => void;
    errores: ProblemaAtencion[];
    avisos: ProblemaAtencion[];
}) {
    const id = `campo-${campo.indice}`;
    const texto = nombreDelCampo(campo);
    if (campo.tipo === 6) return <p className="text-sm font-medium text-zinc-700 sm:col-span-full dark:text-zinc-200">{texto}</p>;

    const comunes = { id, 'aria-invalid': errores.length > 0 || undefined, className: CAJA };
    if (campo.tipo === 5)
        return (
            <label className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-100">
                <input id={id} type="checkbox" checked={valor === '1'} onChange={(e) => onValor(e.target.checked ? '1' : '')} />
                {texto}
            </label>
        );

    const rips = listaRips(campo);
    return (
        <div className={campo.tipo === 3 ? 'sm:col-span-full' : ''}>
            <label htmlFor={id} className={ETIQUETA}>
                {texto}
                {(campo.obligatorio || campo.tipo === 99) && !automatico && (
                    <span className="text-red-600" title="Obligatorio">
                        {' '}
                        *
                    </span>
                )}
            </label>
            {automatico ? (
                <input
                    {...comunes}
                    readOnly
                    value={valor}
                    placeholder="Se calcula solo"
                    className={`${CAJA} bg-zinc-50 dark:bg-zinc-800`}
                />
            ) : campo.tipo === 3 ? (
                <textarea {...comunes} rows={3} value={valor} onChange={(e) => onValor(e.target.value)} />
            ) : campo.tipo === 9 || campo.tipo === 99 ? (
                <select {...comunes} value={valor} onChange={(e) => onValor(e.target.value)}>
                    <option value="">Elija…</option>
                    {campo.tipo === 99
                        ? rips.map((o) => (
                              <option key={o.codigo} value={o.codigo}>
                                  {o.codigo} · {o.texto}
                              </option>
                          ))
                        : campo.opciones?.map((o) => (
                              <option key={o} value={o}>
                                  {o}
                              </option>
                          ))}
                </select>
            ) : (
                <input
                    {...comunes}
                    type={campo.tipo === 2 ? 'date' : 'text'}
                    inputMode={campo.tipo === 0 ? 'decimal' : undefined}
                    autoComplete="off"
                    disabled={noTomado}
                    value={noTomado ? '' : valor}
                    // CNT usa punto; en el teclado colombiano sale coma.
                    onChange={(e) => onValor(campo.tipo === 0 ? e.target.value.replace(',', '.') : e.target.value)}
                />
            )}
            {puedeNoTomarse(campo) && !automatico && (
                <label className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                    <input type="checkbox" checked={noTomado} onChange={(e) => onNoTomado(e.target.checked)} />
                    No se tomó<span className="sr-only">: {texto}</span>
                </label>
            )}
            <Problemas errores={errores} avisos={avisos} />
        </div>
    );
}

/** Las opciones de una sección: se elige una, y se puede quitar. */
export function GrupoDeOpciones({
    opciones,
    valores,
    onElegir,
}: {
    opciones: CampoPlantilla[];
    valores: Record<string, string>;
    onElegir: (indice: number | null) => void;
}) {
    const elegida = opciones.find((o) => valores[o.indice] === '1');
    return (
        <div role="radiogroup" aria-label={opciones[0].grupo} className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:col-span-full">
            {opciones.map((o) => (
                <label key={o.indice} className="flex items-center gap-1.5 text-sm text-zinc-800 dark:text-zinc-100">
                    <input
                        id={`campo-${o.indice}`}
                        type="radio"
                        name={`seccion-${o.seccion}`}
                        checked={elegida === o}
                        onChange={() => onElegir(o.indice)}
                    />
                    {o.campo.replace(/\.\s*$/, '').trim()}
                </label>
            ))}
            {elegida && (
                <button type="button" onClick={() => onElegir(null)} className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">
                    Quitar
                </button>
            )}
        </div>
    );
}
