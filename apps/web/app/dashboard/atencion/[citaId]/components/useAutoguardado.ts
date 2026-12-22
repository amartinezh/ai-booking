'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ContenidoAtencion } from '@agenia/shared';
import { guardarAtencionAction } from '@/app/actions/atencion-medica';

const PAUSA_MS = 1_500;
const REINTENTO_MS = 10_000;

export type EstadoGuardado =
    | { tipo: 'guardado'; iso: string | null }
    | { tipo: 'pendiente' }
    | { tipo: 'error'; texto: string }
    /** Otra ventana guardó: aquí no se guarda más, para no pisar. */
    | { tipo: 'conflicto'; texto: string };

/**
 * Guarda solo, un envío a la vez y siempre sobre la última revisión. Si falla,
 * lo escrito sigue en la pantalla y se reintenta.
 */
export function useAutoguardado(citaId: string, inicial: { revision: number; iso: string | null }) {
    const [estado, setEstado] = useState<EstadoGuardado>({ tipo: 'guardado', iso: inicial.iso });
    const revision = useRef(inicial.revision);
    const pendiente = useRef<{ plantilla: number; contenido: ContenidoAtencion } | null>(null);
    const enCurso = useRef<Promise<boolean> | null>(null);
    const bloqueado = useRef(false);
    const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const guardarYa = useRef<() => Promise<boolean>>(async () => true);

    const programar = useCallback((ms: number) => {
        clearTimeout(reloj.current);
        reloj.current = setTimeout(() => void guardarYa.current(), ms);
    }, []);

    /** Guarda lo que falte. `true` = no queda nada sin guardar. */
    const guardar = useCallback((): Promise<boolean> => {
        clearTimeout(reloj.current);
        if (enCurso.current) return enCurso.current;
        const vuelta = async () => {
            while (pendiente.current && !bloqueado.current) {
                const envio = pendiente.current;
                pendiente.current = null;
                const r = await guardarAtencionAction(citaId, { ...envio, revision: revision.current }).catch(() => ({
                    success: false as const,
                    error: 'No se pudo contactar al servidor.',
                    conflicto: false,
                }));
                if (r.success) {
                    revision.current = r.datos.revision;
                    if (!pendiente.current) setEstado({ tipo: 'guardado', iso: r.datos.guardadaIso });
                    continue;
                }
                // Lo que no se guardó vuelve a la fila, salvo que ya haya algo más nuevo.
                pendiente.current ??= envio;
                if (r.conflicto) {
                    bloqueado.current = true;
                    setEstado({ tipo: 'conflicto', texto: r.error });
                } else {
                    setEstado({ tipo: 'error', texto: r.error });
                    programar(REINTENTO_MS);
                }
                return false;
            }
            return !pendiente.current;
        };
        enCurso.current = vuelta().finally(() => {
            enCurso.current = null;
        });
        return enCurso.current;
    }, [citaId, programar]);

    useEffect(() => {
        guardarYa.current = guardar;
    }, [guardar]);

    const cambio = useCallback(
        (plantilla: number, contenido: ContenidoAtencion) => {
            pendiente.current = { plantilla, contenido };
            if (bloqueado.current) return;
            setEstado({ tipo: 'pendiente' });
            programar(PAUSA_MS);
        },
        [programar],
    );

    useEffect(() => {
        const avisar = (e: BeforeUnloadEvent) => {
            if (pendiente.current || enCurso.current) e.preventDefault();
        };
        window.addEventListener('beforeunload', avisar);
        return () => {
            window.removeEventListener('beforeunload', avisar);
            // Se fue a otra pantalla antes de la pausa: se guarda igual, una vez.
            void guardarYa.current().then(() => clearTimeout(reloj.current));
        };
    }, []);

    /** Terminar, reabrir y descartar también cambian la revisión. */
    const ponerRevision = useCallback((n: number) => {
        revision.current = n;
        pendiente.current = null;
        bloqueado.current = false;
        setEstado((e) => (e.tipo === 'guardado' ? e : { tipo: 'guardado', iso: null }));
    }, []);
    const leerRevision = useCallback(() => revision.current, []);

    return { estado, cambio, guardar, ponerRevision, leerRevision };
}
