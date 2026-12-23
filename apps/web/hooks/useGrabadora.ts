'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LIMITES_ASISTENTE } from '@agenia/shared';

export interface Grabacion {
    base64: string;
    mimeType: string;
    /** Se detuvo sola por llegar al máximo: lo que siguió diciendo no quedó. */
    cortada: boolean;
}

const FORMATOS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];

function porQueNo(e: unknown): string {
    const nombre = e instanceof Error ? e.name : '';
    if (nombre === 'NotAllowedError')
        return 'El navegador no tiene permiso para usar el micrófono. Permítalo en el candado de la barra de direcciones y vuelva a intentar.';
    if (nombre === 'NotFoundError') return 'No se encontró un micrófono en este equipo.';
    return 'No se pudo usar el micrófono. Revise que otro programa no lo esté usando.';
}

const aBase64 = (b: Blob) =>
    new Promise<string>((ok, mal) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result).split(',')[1] ?? '');
        r.onerror = () => mal(r.error);
        r.readAsDataURL(b);
    });

/** Mide el volumen para dibujar la voz. Si el navegador no puede, se graba igual y sin dibujo. */
function medirVoz(microfono: MediaStream): { analizador: AnalyserNode; cerrar: () => void } | null {
    try {
        const audio = new AudioContext();
        const analizador = audio.createAnalyser();
        analizador.fftSize = 128;
        audio.createMediaStreamSource(microfono).connect(analizador);
        return { analizador, cerrar: () => void audio.close() };
    } catch {
        return null;
    }
}

/**
 * Graba la voz en poco peso (la API recibe hasta 1 MB) y se detiene sola antes de
 * pasarse. El micrófono se apaga al terminar, al cancelar y al salir de la pantalla.
 */
export function useGrabadora({ onListo, onError }: { onListo: (g: Grabacion) => void; onError: (texto: string) => void }) {
    const [grabando, setGrabando] = useState(false);
    const [segundos, setSegundos] = useState(0);
    const actual = useRef<{ grabadora: MediaRecorder; reloj: ReturnType<typeof setInterval>; tirar: boolean; cortada: boolean } | null>(null);
    const pidiendo = useRef(false);
    const voz = useRef<ReturnType<typeof medirVoz>>(null);
    const vivo = useRef(true);
    const avisos = useRef({ onListo, onError });
    useEffect(() => {
        avisos.current = { onListo, onError };
    });

    const detener = useCallback(() => {
        if (actual.current?.grabadora.state === 'recording') actual.current.grabadora.stop();
    }, []);
    const cancelar = useCallback(() => {
        if (actual.current) actual.current.tirar = true;
        detener();
    }, [detener]);

    const empezar = useCallback(async () => {
        if (actual.current || pidiendo.current) return;
        pidiendo.current = true;
        let pista: MediaStream | null = null;
        try {
            if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined')
                return avisos.current.onError('Este navegador no permite grabar. Use Chrome o Edge actualizado.');
            const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
            if (!formato) return avisos.current.onError('Este navegador no graba en un formato que la IA entienda. Use Chrome o Edge.');
            const microfono = (pista = await navigator.mediaDevices.getUserMedia({
                audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
            }));
            const apagar = () => {
                microfono.getTracks().forEach((t) => t.stop());
                voz.current?.cerrar();
                voz.current = null;
            };
            // Salió de la pantalla mientras el navegador preguntaba por el permiso.
            if (!vivo.current) return apagar();
            const grabadora = new MediaRecorder(microfono, { mimeType: formato, audioBitsPerSecond: 24_000 });
            const partes: Blob[] = [];
            let bytes = 0;
            const inicio = Date.now();
            const estado = {
                grabadora,
                tirar: false,
                cortada: false,
                reloj: setInterval(() => {
                    const s = Math.floor((Date.now() - inicio) / 1000);
                    setSegundos(s);
                    if (s >= LIMITES_ASISTENTE.audioSegundos) {
                        estado.cortada = true;
                        detener();
                    }
                }, 500),
            };
            grabadora.ondataavailable = (e) => {
                if (e.data.size === 0) return;
                partes.push(e.data);
                bytes += e.data.size;
                // Un margen para el último pedazo, que llega al detener.
                if (bytes > LIMITES_ASISTENTE.audioBytes * 0.93 && grabadora.state === 'recording') {
                    estado.cortada = true;
                    detener();
                }
            };
            grabadora.onstop = async () => {
                clearInterval(estado.reloj);
                apagar();
                actual.current = null;
                if (!vivo.current) return;
                setGrabando(false);
                setSegundos(0);
                if (estado.tirar) return;
                try {
                    const mimeType = formato.split(';')[0];
                    const base64 = await aBase64(new Blob(partes, { type: mimeType }));
                    if (!base64) return avisos.current.onError('La grabación quedó vacía. Intente de nuevo.');
                    avisos.current.onListo({ base64, mimeType, cortada: estado.cortada });
                } catch {
                    avisos.current.onError('No se pudo leer la grabación. Intente de nuevo.');
                }
            };
            actual.current = estado;
            grabadora.start(1000);
            voz.current = medirVoz(microfono);
            setSegundos(0);
            setGrabando(true);
        } catch (e) {
            pista?.getTracks().forEach((t) => t.stop());
            avisos.current.onError(porQueNo(e));
        } finally {
            pidiendo.current = false;
        }
    }, [detener]);

    useEffect(() => {
        vivo.current = true;
        return () => {
            vivo.current = false;
            cancelar();
        };
    }, [cancelar]);

    /** Para dibujar la voz sin volver a pintar la pantalla en cada cuadro. */
    const oir = useCallback(() => voz.current?.analizador ?? null, []);

    return { grabando, segundos, empezar, detener, cancelar, oir };
}
