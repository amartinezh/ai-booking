'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BadgeCheck, CircleDashed, Search } from 'lucide-react';
import { LIMITES_CATALOGO, type CatalogoClinico, type RenglonCatalogo } from '@agenia/shared';
import { buscarCatalogoClinicoAction } from '@/app/actions/atencion-medica';
import { CAJA, ETIQUETA } from './piezas';

/**
 * Busca en un catálogo del hospital. Lo que se escribe queda SIN código hasta
 * que se elige un renglón; cambiar una letra de lo elegido le quita el código:
 * nunca queda un código con el nombre de otra cosa.
 */
export default function BuscadorCatalogo({
    etiqueta,
    catalogo,
    renglones,
    codigo,
    nombre,
    onChange,
}: {
    etiqueta: string;
    catalogo: CatalogoClinico;
    /** Cuántos hay en AgenIA; 0 = todavía no llegan del hospital. */
    renglones: number;
    codigo: string | null;
    nombre: string;
    onChange: (v: { codigo: string | null; nombre: string }) => void;
}) {
    const id = useId();
    const [encontrados, setEncontrados] = useState<RenglonCatalogo[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [marcado, setMarcado] = useState(-1);
    const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // Solo vale la última búsqueda: una respuesta vieja no pisa a la nueva.
    const turno = useRef(0);
    useEffect(() => () => clearTimeout(espera.current), []);

    const cerrar = () => {
        clearTimeout(espera.current);
        turno.current++;
        setEncontrados(null);
        setMarcado(-1);
    };
    const escribir = (texto: string) => {
        onChange({ codigo: null, nombre: texto });
        cerrar();
        setError(null);
        if (renglones === 0 || texto.trim().length < LIMITES_CATALOGO.minimoParaBuscar) return;
        const mio = turno.current;
        espera.current = setTimeout(async () => {
            const r = await buscarCatalogoClinicoAction(catalogo, texto).catch(() => null);
            if (mio !== turno.current) return;
            if (r?.success) setEncontrados(r.datos);
            else setError(r?.error ?? 'No se pudo buscar.');
        }, 300);
    };
    const elegir = (x: RenglonCatalogo) => {
        cerrar();
        onChange(x);
    };
    const tecla = (e: React.KeyboardEvent) => {
        if (!encontrados?.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const n = encontrados.length;
            setMarcado((m) => (e.key === 'ArrowDown' ? (m + 1) % n : (m <= 0 ? n : m) - 1));
        } else if (e.key === 'Enter' && marcado >= 0) {
            e.preventDefault();
            elegir(encontrados[marcado]);
        } else if (e.key === 'Escape') cerrar();
    };

    return (
        <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && cerrar()}>
            <label htmlFor={id} className={ETIQUETA}>
                {etiqueta}
            </label>
            <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 mt-[3px] h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                    id={id}
                    role="combobox"
                    aria-expanded={!!encontrados}
                    aria-controls={`${id}-lista`}
                    aria-autocomplete="list"
                    aria-activedescendant={marcado >= 0 ? `${id}-${marcado}` : undefined}
                    autoComplete="off"
                    value={nombre}
                    maxLength={300}
                    placeholder={renglones === 0 ? 'Escríbalo a mano' : 'Busque por nombre o código'}
                    onChange={(e) => escribir(e.target.value)}
                    onKeyDown={tecla}
                    className={`${CAJA} pl-9`}
                />
            </div>
            {codigo ? (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-800">
                    <BadgeCheck aria-hidden className="h-3.5 w-3.5" /> <span>Código {codigo}</span>
                </p>
            ) : (
                (renglones === 0 || nombre.trim()) && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-zinc-600">
                        <CircleDashed aria-hidden className="h-3.5 w-3.5" />
                        {renglones === 0 ? 'La lista del hospital todavía no ha llegado.' : 'Sin código: elíjalo de la lista.'}
                    </p>
                )
            )}
            {error && (
                <p role="alert" className="text-xs text-red-700">
                    {error}
                </p>
            )}
            {encontrados && (
                <ul
                    id={`${id}-lista`}
                    role="listbox"
                    aria-label={`Resultados de ${etiqueta}`}
                    className="absolute z-20 max-h-72 w-full overflow-y-auto mt-1 rounded-xl border border-zinc-200 bg-white p-1 text-sm shadow-xl"
                >
                    {encontrados.length === 0 && <li className="p-3 text-zinc-500">No hay nada con ese nombre.</li>}
                    {encontrados.map((x, i) => (
                        <li
                            key={x.codigo}
                            id={`${id}-${i}`}
                            role="option"
                            aria-selected={i === marcado}
                            // mousedown: antes de que el campo pierda el foco y cierre la lista.
                            onMouseDown={(e) => {
                                e.preventDefault();
                                elegir(x);
                            }}
                            className={`cursor-pointer rounded-lg px-3 py-2 text-zinc-800 hover:bg-blue-50 ${i === marcado ? 'bg-blue-50' : ''}`}
                        >
                            {x.nombre} <span className="text-zinc-500">· {x.codigo}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
