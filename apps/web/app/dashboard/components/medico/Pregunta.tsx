'use client';

import { useCallback, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BOTON_LLENO, BOTON_SUAVE, Icono, TONOS, type Tono } from './piezas';

export interface Pregunta {
    titulo: string;
    icono: LucideIcon;
    tono: Tono;
    /** Lo que hay que saber antes de responder. */
    detalle?: ReactNode;
    si: string;
    no: string;
    /** No tiene vuelta atrás: el botón va en rojo. */
    borra?: boolean;
}

// `showModal` deja quieto lo de atrás, cierra con Esc y devuelve el cursor a donde estaba.
const abrir = (v: HTMLDialogElement | null) => {
    if (v && !v.open) v.showModal();
};

function Ventana({ titulo, icono, tono, detalle, si, no, borra, onRespuesta }: Pregunta & { onRespuesta: (si: boolean) => void }) {
    return (
        <dialog
            ref={abrir}
            aria-labelledby="pregunta"
            onCancel={(e) => {
                e.preventDefault();
                onRespuesta(false);
            }}
            onClick={(e) => e.target === e.currentTarget && onRespuesta(false)}
            className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl bg-white text-zinc-900 shadow-2xl backdrop:bg-zinc-950/50"
        >
            <div className="p-6 text-center">
                <span aria-hidden className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${TONOS[tono]}`}>
                    <Icono de={icono} className="h-8 w-8" />
                </span>
                <h2 id="pregunta" className="mt-4 text-xl font-bold tracking-tight">
                    {titulo}
                </h2>
                {detalle && <div className="mt-2 text-sm text-zinc-700">{detalle}</div>}
                {/* La respuesta que no cambia nada va primero: es la que queda lista para Enter. */}
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <button type="button" onClick={() => onRespuesta(false)} className={BOTON_SUAVE}>
                        {no}
                    </button>
                    <button type="button" onClick={() => onRespuesta(true)} className={`${BOTON_LLENO} ${borra ? 'bg-red-600! hover:bg-red-700!' : ''}`}>
                        {si}
                    </button>
                </div>
            </div>
        </dialog>
    );
}

/** Preguntar antes de seguir, con la ventana de estas pantallas y no con la del navegador. */
export function usePregunta() {
    const [abierta, setAbierta] = useState<(Pregunta & { responder: (si: boolean) => void }) | null>(null);
    const preguntar = useCallback((p: Pregunta) => new Promise<boolean>((responder) => setAbierta({ ...p, responder })), []);
    const ventana = abierta && (
        <Ventana
            {...abierta}
            onRespuesta={(si) => {
                setAbierta(null);
                abierta.responder(si);
            }}
        />
    );
    return { preguntar, ventana };
}
