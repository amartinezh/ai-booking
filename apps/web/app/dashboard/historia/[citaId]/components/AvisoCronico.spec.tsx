import { fireEvent, render, screen } from '@testing-library/react';
import { revisarCronico, type FichaCronica } from '@agenia/shared';
import AvisoCronico from './AvisoCronico';

const ficha = (x: Partial<FichaCronica> = {}): FichaCronica => ({
    hoy: '2026-12-23',
    enfermedades: [{ clave: 'HIPERTENSION', veces: 2, fechaIso: '2026-08-01T15:00:00.000Z' }],
    listados: [],
    delListado: null,
    exigidos: ['HDL', 'LDL'],
    hospital: { ultimoControl: '2026-08-01', examenes: {}, laboratorioLeido: true },
    laboratorioIso: null,
    resultados: {},
    tratamiento: [],
    ordenables: {},
    ...x,
});
const pintar = (f: FichaCronica, onOrdenar?: jest.Mock) => render(<AvisoCronico ficha={f} alerta={revisarCronico(f, null)} onOrdenar={onOrdenar} />);

describe('AvisoCronico', () => {
    it('dice por qué, el control vencido con su día, y ordena lo que falta', () => {
        const ordenar = jest.fn();
        pintar(ficha(), ordenar);
        expect(screen.getByRole('heading', { name: 'Paciente crónico' })).toBeInTheDocument();
        expect(screen.getByText(/Último control de crónicos: .*1.*Pasaron más de 3 meses/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Ordenar los 2 que faltan' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ordenar Colesterol LDL' }));
        expect(ordenar.mock.calls).toEqual([[['HDL', 'LDL']], [['LDL']]]);
    });

    it('solo para consultar no ofrece ordenar', () => {
        pintar(ficha());
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('sin leer el laboratorio dice que no se sabe', () => {
        pintar(ficha({ hospital: { ultimoControl: null, examenes: {}, laboratorioLeido: false } }));
        expect(screen.getByText(/todavía no ha leído el laboratorio/)).toBeInTheDocument();
        expect(screen.queryByText('Sin registro')).toBeNull();
    });

    it('nunca afirma que no es crónico, y si falló lo dice', () => {
        const { unmount } = pintar(ficha({ enfermedades: [], hospital: { ultimoControl: null, examenes: {}, laboratorioLeido: true } }));
        expect(screen.getByText(/no quiere decir que no la tenga/)).toBeInTheDocument();
        unmount();
        render(<AvisoCronico ficha={null} alerta={null} />);
        expect(screen.getByRole('alert')).toHaveTextContent(/No se pudo revisar/);
    });
});
