'use client';

import { useEffect, useId, useRef, useState } from 'react';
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
                className={CAJA}
            />
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {codigo ? `Código ${codigo}` : renglones === 0 ? 'La lista del hospital todavía no ha llegado.' : nombre.trim() ? 'Sin código: elíjalo de la lista.' : ''}
            </p>
            {error && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                    {error}
                </p>
            )}
            {encontrados && (
                <ul
                    id={`${id}-lista`}
                    role="listbox"
                    aria-label={`Resultados de ${etiqueta}`}
                    className="absolute z-20 max-h-72 w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
                >
                    {encontrados.length === 0 && <li className="p-3 text-zinc-500 dark:text-zinc-400">No hay nada con ese nombre.</li>}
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
                            className={`cursor-pointer px-3 py-2 text-zinc-800 hover:bg-blue-50 dark:text-zinc-100 dark:hover:bg-blue-900/30 ${i === marcado ? 'bg-blue-50 dark:bg-blue-900/30' : ''}`}
                        >
                            {x.nombre} <span className="text-zinc-500 dark:text-zinc-400">· {x.codigo}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
