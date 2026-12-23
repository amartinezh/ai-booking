'use client';

import { useState, useTransition } from 'react';
import type { LecturaDelListado } from '@agenia/shared';
import { cargarListadoCronicosAction } from '@/app/actions/cronicos';
import { leerArchivoDeCronicos } from '@/lib/cronicos-excel';

/** Cargar el listado de la EPS: se lee aquí, se muestra qué trae y se confirma. */
export default function CargarListado({
    existentes,
    alCerrar,
    alCargar,
}: {
    existentes: string[];
    alCerrar?: () => void;
    alCargar: (id: string) => void;
}) {
    const [ocupado, empezar] = useTransition();
    const [nombre, setNombre] = useState(existentes[0] ?? 'Nueva EPS');
    const [leido, setLeido] = useState<LecturaDelListado | null>(null);
    const [error, setError] = useState<string | null>(null);

    const elegir = (archivo: File | undefined) =>
        empezar(async () => {
            setError(null);
            setLeido(null);
            if (!archivo) return;
            const r = await leerArchivoDeCronicos(archivo);
            if (r.error) setError(r.error);
            else setLeido(r);
        });

    const cargar = () =>
        empezar(async () => {
            if (!leido) return;
            setError(null);
            const r = await cargarListadoCronicosAction(nombre, leido.pacientes);
            if (r.success) alCargar(r.datos.id);
            else setError(r.error);
        });

    const reemplaza = existentes.includes(nombre.trim().replace(/\s+/g, ' '));
    const fuera = leido
        ? [
              [leido.descartadas.inactivos, 'no activas (fallecidas, retiradas o canceladas)'],
              [leido.descartadas.repetidos, 'repetidas'],
              [leido.descartadas.sinDocumento, 'sin documento'],
          ].filter(([n]) => Number(n) > 0)
        : [];

    return (
        <section className="rounded-2xl bg-white dark:bg-zinc-900 ring-1 ring-zinc-200 dark:ring-zinc-800 p-5 space-y-4">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Cargar el listado de la EPS</h2>
            <p className="text-sm text-zinc-500">
                El archivo de crónicos que manda la EPS, en Excel o CSV (por ejemplo, el «Anexo 5» de Nueva EPS). Basta
                con que traiga la columna del documento.
            </p>
            <div className="flex flex-wrap gap-4">
                <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                    Nombre del listado
                    <input
                        value={nombre}
                        maxLength={80}
                        onChange={(e) => setNombre(e.target.value)}
                        className="mt-1 block w-64 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 font-normal"
                    />
                </label>
                <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                    Archivo
                    <input
                        type="file"
                        accept=".xlsx,.csv,.txt"
                        disabled={ocupado}
                        onChange={(e) => elegir(e.target.files?.[0])}
                        className="mt-1 block text-sm font-normal"
                    />
                </label>
            </div>
            {error && (
                <p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-800 dark:text-rose-200">
                    {error}
                </p>
            )}
            {leido && (
                <div className="space-y-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 p-3 text-sm text-zinc-700 dark:text-zinc-200">
                    <p>
                        <strong>{leido.pacientes.length} personas</strong> para seguimiento.
                    </p>
                    {fuera.length > 0 && <p>No entran: {fuera.map(([n, t]) => `${n} ${t}`).join('; ')}.</p>}
                    {leido.sinColumna.length > 0 && (
                        <p className="text-amber-800 dark:text-amber-300">
                            No se encontró en el archivo: {leido.sinColumna.join(', ')}. Se puede cargar así; eso saldrá solo
                            del hospital.
                        </p>
                    )}
                    {reemplaza && (
                        <p className="text-amber-800 dark:text-amber-300">
                            Reemplaza por completo el listado «{nombre.trim()}» que ya está cargado.
                        </p>
                    )}
                </div>
            )}
            <div className="flex gap-2">
                <button
                    type="button"
                    disabled={!leido || ocupado || nombre.trim().length < 3}
                    onClick={cargar}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                    {ocupado ? 'Un momento…' : 'Cargar listado'}
                </button>
                {alCerrar && (
                    <button type="button" onClick={alCerrar} className="px-3 py-2 text-sm text-zinc-600 dark:text-zinc-300">
                        Cancelar
                    </button>
                )}
            </div>
        </section>
    );
}
