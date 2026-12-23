'use client';

import { useCallback, useRef, useState } from 'react';
import {
    analisisEnTexto,
    nombreDeLoLlenado,
    type AnalisisIa,
    type ContenidoAtencion,
    type DiferenciaIa,
    type MensajeAsistente,
    type PlantillaAtencion,
    type PropuestaIa,
    type ResultadoDictado,
} from '@agenia/shared';
import { analizarAction, llenarConTextoAction, transcribirAction } from '@/app/actions/atencion-medica';
import { useGrabadora, type Grabacion } from '@/hooks/useGrabadora';

export type ItemAsistente = { id: number } & (
    | { tipo: 'medico'; texto: string; dictado: boolean }
    | { tipo: 'analisis'; analisis: AnalisisIa; conHistoria: boolean }
    | {
          tipo: 'llenado';
          llenados: { donde: string; nombre: string }[];
          diferencias: DiferenciaIa[];
          antes: ContenidoAtencion;
          despues: ContenidoAtencion;
      }
    | { tipo: 'aviso'; texto: string }
);
type ItemNuevo = ItemAsistente extends infer I ? (I extends { id: number } ? Omit<I, 'id'> : never) : never;

const SIN_SERVIDOR = 'No se pudo contactar al servidor. Intente de nuevo.';

/**
 * La conversación con el asistente de IA. Vive solo en esta ventana: al recargar
 * se borra, y no queda guardada en ninguna parte.
 */
export function useAsistente({
    citaId,
    plantilla,
    guardar,
    aplicar,
}: {
    citaId: string;
    plantilla: PlantillaAtencion | null;
    /** La IA trabaja sobre lo guardado: primero se guarda lo último. */
    guardar: () => Promise<boolean>;
    /** Pone la propuesta en el formulario. `null` = ya no se puede escribir. */
    aplicar: (p: PropuestaIa) => (ResultadoDictado & { antes: ContenidoAtencion }) | null;
}) {
    const [items, setItems] = useState<ItemAsistente[]>([]);
    const [texto, setTexto] = useState('');
    const [ocupado, setOcupado] = useState<string | null>(null);
    const siguiente = useRef(1);
    const destino = useRef<'historia' | 'caja'>('historia');

    const agregar = useCallback((item: ItemNuevo) => {
        const id = siguiente.current++;
        setItems((x) => [...x, { ...item, id } as ItemAsistente]);
    }, []);

    /** Una tarea a la vez. Lo que falle se dice en la conversación. */
    const trabajar = async (que: string, tarea: () => Promise<string | null>): Promise<boolean> => {
        setOcupado(que);
        try {
            const problema = await tarea();
            if (problema) agregar({ tipo: 'aviso', texto: problema });
            return !problema;
        } catch {
            agregar({ tipo: 'aviso', texto: SIN_SERVIDOR });
            return false;
        } finally {
            setOcupado(null);
        }
    };

    const pasarAlFormulario = async (dictado: string): Promise<string | null> => {
        if (!plantilla) return 'Primero elija qué consulta es.';
        if (!(await guardar())) return 'No se pudo guardar lo que lleva escrito, así que no se llenó nada. Intente de nuevo.';
        const r = await llenarConTextoAction(citaId, dictado);
        if (!r.success) return r.error;
        if (!r.datos.disponible) return r.datos.motivo;
        const puesto = aplicar(r.datos.propuesta);
        if (!puesto) return 'La atención ya no se puede cambiar, así que no se llenó nada.';
        if (puesto.llenados.length + puesto.diferencias.length === 0)
            return 'No encontré en ese texto nada nuevo para los campos de esta historia.';
        agregar({
            tipo: 'llenado',
            llenados: puesto.llenados.map((donde) => ({ donde, nombre: nombreDeLoLlenado(plantilla, donde) })),
            diferencias: puesto.diferencias,
            antes: puesto.antes,
            despues: puesto.contenido,
        });
        return null;
    };

    const llenar = async (dictado: string) => {
        const t = dictado.trim();
        if (!t || ocupado) return;
        agregar({ tipo: 'medico', texto: t, dictado: true });
        setTexto('');
        // Si falla, el texto vuelve a la caja: no hay que dictarlo otra vez.
        if (!(await trabajar('Llenando los campos…', () => pasarAlFormulario(t)))) setTexto((x) => x || t);
    };

    const analizar = async (pregunta: string) => {
        const t = pregunta.trim();
        if (!t || ocupado) return;
        const mensajes: MensajeAsistente[] = items.flatMap((i): MensajeAsistente[] =>
            i.tipo === 'medico' && !i.dictado
                ? [{ rol: 'medico', texto: i.texto }]
                : i.tipo === 'analisis'
                  ? [{ rol: 'asistente', texto: analisisEnTexto(i.analisis) }]
                  : [],
        );
        agregar({ tipo: 'medico', texto: t, dictado: false });
        setTexto('');
        const bien = await trabajar('Analizando el caso…', async () => {
            if (!(await guardar())) return 'No se pudo guardar lo que lleva escrito, y el análisis se hace sobre lo guardado. Intente de nuevo.';
            const r = await analizarAction(citaId, [...mensajes, { rol: 'medico', texto: t }]);
            if (!r.success) return r.error;
            if (!r.datos.disponible) return r.datos.motivo;
            agregar({ tipo: 'analisis', analisis: r.datos.analisis, conHistoria: r.datos.conHistoria });
            return null;
        });
        if (!bien) setTexto((x) => x || t);
    };

    const alGrabar = async (g: Grabacion) => {
        let oido = '';
        await trabajar('Escuchando el dictado…', async () => {
            const r = await transcribirAction(citaId, g.base64, g.mimeType);
            if (!r.success) return r.error;
            if (!r.datos.disponible) return r.datos.motivo;
            oido = r.datos.texto;
            return g.cortada ? 'La grabación llegó al máximo y se detuvo. Dicte lo que faltó en otra grabación.' : null;
        });
        if (!oido) return;
        if (destino.current === 'caja') setTexto((x) => (x.trim() ? `${x.trim()} ${oido}` : oido));
        else await llenar(oido);
    };

    const grabadora = useGrabadora({
        onListo: (g) => void alGrabar(g),
        onError: (t) => agregar({ tipo: 'aviso', texto: t }),
    });
    const dictar = (a: 'historia' | 'caja') => {
        if (ocupado) return;
        destino.current = a;
        void grabadora.empezar();
    };

    /** Una diferencia resuelta sale de la lista. */
    const quitarDiferencia = (id: number, donde: string) =>
        setItems((x) =>
            x.map((i) => (i.id === id && i.tipo === 'llenado' ? { ...i, diferencias: i.diferencias.filter((d) => d.donde !== donde) } : i)),
        );
    const quitar = (id: number) => setItems((x) => x.filter((i) => i.id !== id));

    return { items, texto, setTexto, ocupado, llenar, analizar, dictar, grabadora, quitarDiferencia, quitar };
}

export type Asistente = ReturnType<typeof useAsistente>;
