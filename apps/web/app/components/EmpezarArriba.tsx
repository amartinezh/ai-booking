'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Al abrir otra pantalla, se empieza arriba. Next no siempre lo hace: al volver de una
 * historia larga, la agenda quedaba bajada hasta el final y no se veía quién sigue. Con
 * Atrás y Adelante del navegador no se mueve nada: cada pantalla vuelve a donde estaba.
 */
export default function EmpezarArriba() {
    const ruta = usePathname();
    const anterior = useRef(ruta);
    const conElNavegador = useRef(false);

    useEffect(() => {
        const marcar = () => {
            conElNavegador.current = true;
        };
        window.addEventListener('popstate', marcar);
        return () => window.removeEventListener('popstate', marcar);
    }, []);

    useEffect(() => {
        if (anterior.current === ruta) return;
        anterior.current = ruta;
        const seQueda = conElNavegador.current || window.location.hash !== '';
        conElNavegador.current = false;
        if (!seQueda) window.scrollTo(0, 0);
    }, [ruta]);

    return null;
}
