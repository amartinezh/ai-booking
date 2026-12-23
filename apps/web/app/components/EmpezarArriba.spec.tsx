import { render } from '@testing-library/react';

let ruta = '/dashboard/historia/1';
jest.mock('next/navigation', () => ({ usePathname: () => ruta }));

import EmpezarArriba from './EmpezarArriba';

describe('EmpezarArriba', () => {
    const scrollTo = jest.fn();
    beforeEach(() => {
        ruta = '/dashboard/historia/1';
        window.location.hash = '';
        scrollTo.mockClear();
        window.scrollTo = scrollTo;
    });

    it('al abrir otra pantalla, sube; al cargar o repintar la misma, no toca nada', () => {
        const { rerender } = render(<EmpezarArriba />);
        rerender(<EmpezarArriba />);
        expect(scrollTo).not.toHaveBeenCalled();

        ruta = '/dashboard';
        rerender(<EmpezarArriba />);
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('con Atrás del navegador la pantalla vuelve a donde estaba, y la siguiente sí empieza arriba', () => {
        const { rerender } = render(<EmpezarArriba />);
        window.dispatchEvent(new PopStateEvent('popstate'));
        ruta = '/dashboard';
        rerender(<EmpezarArriba />);
        expect(scrollTo).not.toHaveBeenCalled();

        ruta = '/dashboard/soporte';
        rerender(<EmpezarArriba />);
        expect(scrollTo).toHaveBeenCalledTimes(1);
    });

    it('un enlace a una parte de la página (#) se respeta', () => {
        const { rerender } = render(<EmpezarArriba />);
        window.location.hash = '#la-guia';
        ruta = '/dashboard/soporte/ayuda';
        rerender(<EmpezarArriba />);
        expect(scrollTo).not.toHaveBeenCalled();
    });
});
