'use client';

import { Check, X } from 'lucide-react';
import { listaRips, nombreDelCampo, puedeNoTomarse, type CampoPlantilla, type ProblemaAtencion } from '@agenia/shared';
import { ICONO_AUTOMATICO, iconoDeCampo, iconoDeSeccion, medidaDe } from '../../../components/medico/iconos';
import { Icono, rotuloLegible } from '../../../components/medico/piezas';
import { CAJA, ETIQUETA, Obligatorio, Problemas, TEXTO } from './piezas';

const PILDORA =
    'inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-600 has-focus-visible:ring-offset-1 has-disabled:cursor-default has-disabled:opacity-60';
const SI = 'border-blue-700 bg-blue-700 text-white';
const NO = 'border-zinc-300 bg-white text-zinc-700 hover:border-blue-400 hover:text-blue-800';

/** Una casilla del hospital, como ficha que se prende y se apaga. */
export function Ficha({ campo, valor, onValor }: { campo: CampoPlantilla; valor: string; onValor: (v: string) => void }) {
    const si = valor === '1';
    return (
        <label className={`${PILDORA} ${si ? SI : NO}`}>
            <input id={`campo-${campo.indice}`} type="checkbox" checked={si} onChange={(e) => onValor(e.target.checked ? '1' : '')} className="sr-only" />
            {si && <Check aria-hidden className="h-4 w-4" />}
            {rotuloLegible(nombreDelCampo(campo))}
        </label>
    );
}

/** Una tensión de 120/80 ya no cabe en grande cuando la tarjeta es angosta. */
const CIFRA_LARGA = 6;
/** Pocas opciones cortas: todas a la vista. */
const CABEN = 4;

/** Un campo de la plantilla del hospital, según su tipo. Las casillas van en `Ficha` y las opciones de un grupo en `GrupoDeOpciones`. */
export default function CampoCnt({
    campo,
    valor,
    automatico,
    noTomado,
    sinEtiqueta = false,
    onValor,
    onNoTomado,
    errores,
    avisos,
}: {
    campo: CampoPlantilla;
    valor: string;
    /** El título de la sección ya dice su nombre: aquí queda solo para el lector de pantalla. */
    sinEtiqueta?: boolean;
    /** Lo llena AgenIA: se muestra y no se escribe. */
    automatico: boolean;
    noTomado: boolean;
    onValor: (v: string) => void;
    onNoTomado: (si: boolean) => void;
    errores: ProblemaAtencion[];
    avisos: ProblemaAtencion[];
}) {
    const id = `campo-${campo.indice}`;
    const texto = rotuloLegible(nombreDelCampo(campo));
    const obligatorio = (campo.obligatorio || campo.tipo === 99) && !automatico;
    const problemas = <Problemas errores={errores} avisos={avisos} />;
    const comunes = { id, 'aria-invalid': errores.length > 0 || undefined };

    // Lo que se mide: la cifra grande, con su icono y su unidad.
    const medida = medidaDe(texto);
    if (campo.tipo === 0 || (campo.tipo === 1 && medida)) {
        return (
            <div
                className={`flex h-full flex-col rounded-xl border p-3 transition-colors focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 ${
                    errores.length > 0 ? 'border-red-500 bg-white' : automatico || noTomado ? 'border-zinc-200 bg-zinc-50' : 'border-zinc-300 bg-white'
                }`}
            >
                <label htmlFor={id} className="flex items-start gap-1.5 text-xs font-medium leading-4 text-zinc-700">
                    <Icono de={automatico ? ICONO_AUTOMATICO : medida?.icono} className={`h-4 w-4 shrink-0 ${automatico ? 'text-zinc-500' : 'text-blue-700'}`} />
                    <span>
                        {medida?.nombre ?? texto}
                        {obligatorio && <Obligatorio />}
                    </span>
                </label>
                <span className="mt-auto flex items-baseline gap-1.5 pt-1">
                    <input
                        {...comunes}
                        inputMode={campo.tipo === 0 ? 'decimal' : undefined}
                        autoComplete="off"
                        readOnly={automatico}
                        disabled={noTomado}
                        value={noTomado ? '' : valor}
                        placeholder={automatico ? 'Se calcula' : noTomado ? 'No se tomó' : '—'}
                        // CNT usa punto; en el teclado colombiano sale coma.
                        onChange={automatico ? undefined : (e) => onValor(campo.tipo === 0 ? e.target.value.replace(',', '.') : e.target.value)}
                        className={`w-full min-w-0 bg-transparent font-bold text-zinc-900 outline-none placeholder:text-sm placeholder:font-normal placeholder:text-zinc-500 ${valor.length > CIFRA_LARGA ? 'text-base' : 'text-xl'}`}
                    />
                    {medida?.unidad && !noTomado && (valor || !automatico) && <span className="shrink-0 text-xs text-zinc-600">{medida.unidad}</span>}
                </span>
                {puedeNoTomarse(campo) && !automatico && (
                    <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-xs text-zinc-600">
                        <input type="checkbox" checked={noTomado} onChange={(e) => onNoTomado(e.target.checked)} className="accent-zinc-600" />
                        No se tomó<span className="sr-only">: {medida?.nombre ?? texto}</span>
                    </label>
                )}
                {problemas}
            </div>
        );
    }

    const opciones = campo.tipo === 9 ? (campo.opciones ?? []) : [];
    if (opciones.length > 0 && opciones.length <= CABEN)
        return (
            <div {...comunes} role="radiogroup" aria-label={texto} tabIndex={-1} className="scroll-mt-44 outline-none">
                <p className={ETIQUETA}>
                    {texto}
                    {obligatorio && <Obligatorio />}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {opciones.map((o) => (
                        <label key={o} className={`${PILDORA} ${valor === o ? SI : NO}`}>
                            <input type="radio" name={id} checked={valor === o} onChange={() => onValor(o)} className="sr-only" />
                            {rotuloLegible(o)}
                        </label>
                    ))}
                    {valor && !obligatorio && <Quitar onClick={() => onValor('')} que={texto} />}
                </div>
                {problemas}
            </div>
        );

    return (
        <div className={campo.tipo === 3 ? 'flex flex-col' : ''}>
            <label htmlFor={id} className={sinEtiqueta ? 'sr-only' : `${ETIQUETA} flex items-center gap-1.5`}>
                <Icono de={campo.tipo === 3 ? iconoDeCampo(texto) : undefined} className="h-4 w-4 shrink-0 text-blue-700" />
                <span>
                    {texto}
                    {obligatorio && <Obligatorio />}
                </span>
            </label>
            {campo.tipo === 3 ? (
                <textarea {...comunes} value={valor} onChange={(e) => onValor(e.target.value)} className={`${TEXTO} flex-1`} />
            ) : campo.tipo === 9 || campo.tipo === 99 ? (
                <select {...comunes} value={valor} onChange={(e) => onValor(e.target.value)} className={CAJA}>
                    <option value="">Elija…</option>
                    {campo.tipo === 99
                        ? listaRips(campo).map((o) => (
                              <option key={o.codigo} value={o.codigo}>
                                  {o.codigo} · {o.texto}
                              </option>
                          ))
                        : opciones.map((o) => (
                              <option key={o} value={o}>
                                  {rotuloLegible(o)}
                              </option>
                          ))}
                </select>
            ) : (
                <input {...comunes} type={campo.tipo === 2 ? 'date' : 'text'} autoComplete="off" value={valor} onChange={(e) => onValor(e.target.value)} className={CAJA} />
            )}
            {problemas}
        </div>
    );
}

function Quitar({ onClick, que, chico = false }: { onClick: () => void; que: string; chico?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={`Quitar lo elegido en ${que}`}
            title="Quitar lo elegido"
            className={`inline-flex shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 ${chico ? 'h-6 w-6' : 'h-8 w-8'}`}
        >
            <X aria-hidden className="h-4 w-4" />
        </button>
    );
}

/** Las opciones de una sección: se elige una, y se puede quitar. */
export function GrupoDeOpciones({
    opciones,
    valores,
    onElegir,
    enRenglon = false,
}: {
    opciones: CampoPlantilla[];
    valores: Record<string, string>;
    onElegir: (indice: number | null) => void;
    /** Con el nombre y su icono a la izquierda: así se leen los nueve sistemas de un vistazo. */
    enRenglon?: boolean;
}) {
    const elegida = opciones.find((o) => valores[o.indice] === '1');
    const nombre = rotuloLegible(opciones[0].grupo);
    return (
        <div role="radiogroup" aria-label={nombre} className={`flex items-center gap-y-1.5 ${enRenglon ? 'gap-x-1' : 'flex-wrap gap-x-2'}`}>
            {enRenglon && (
                <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-zinc-800">
                    <Icono de={iconoDeSeccion(nombre)} className="h-5 w-5 shrink-0 text-blue-700" /> {nombre}
                </span>
            )}
            <span className={enRenglon ? 'inline-flex rounded-full bg-zinc-100 p-0.5' : 'contents'}>
                {opciones.map((o) => {
                    const si = elegida === o;
                    return (
                        <label
                            key={o.indice}
                            className={
                                enRenglon
                                    ? `inline-flex cursor-pointer items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-600 ${si ? 'bg-blue-700 text-white' : 'text-zinc-700 hover:text-blue-800'}`
                                    : `${PILDORA} ${si ? SI : NO}`
                            }
                        >
                            <input
                                id={`campo-${o.indice}`}
                                type="radio"
                                name={`seccion-${o.seccion}`}
                                checked={si}
                                onChange={() => onElegir(o.indice)}
                                className="sr-only"
                            />
                            {rotuloLegible(o.campo)}
                        </label>
                    );
                })}
            </span>
            {elegida && <Quitar chico={enRenglon} onClick={() => onElegir(null)} que={nombre} />}
        </div>
    );
}
