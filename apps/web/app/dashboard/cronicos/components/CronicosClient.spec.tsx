import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FilaCronico } from '@agenia/shared';

const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), refresh }) }));
jest.mock('@/app/actions/cronicos', () => ({
    anotarDescargaCronicosAction: jest.fn(),
    borrarListadoCronicosAction: jest.fn(async () => ({ success: true, datos: { ok: true } })),
    cambiarExamenesCronicosAction: jest.fn(async () => ({ success: true, datos: { exigidos: [] } })),
    cargarListadoCronicosAction: jest.fn(),
}));
jest.mock('@/lib/cronicos-excel', () => ({ ...jest.requireActual('@/lib/cronicos-excel'), descargarCronicos: jest.fn() }));

import { anotarDescargaCronicosAction, borrarListadoCronicosAction, cambiarExamenesCronicosAction } from '@/app/actions/cronicos';
import { descargarCronicos } from '@/lib/cronicos-excel';
import CronicosClient from './CronicosClient';

// Seguimiento de crónicos (docs/PLAN_CRONICOS.md). Datos inventados.

const fila = (x: Partial<FilaCronico>): FilaCronico =>
    ({
        id: x.documento, documento: '1', nombre: 'ANA', celular: '3101112233',
        hipertension: true, diabetes: false, enfermedadRenal: false,
        control: { estado: 'AL_DIA', fecha: '2026-12-01', fuente: 'HOSPITAL' },
        examenes: [{ clave: 'HDL', estado: 'AL_DIA', ordenado: null, realizado: '2026-12-02', recibido: null, fuente: 'HOSPITAL' }],
        examenesPendientes: 0, avisos: [], proximoControl: null, proximaCita: null,
        consultadoEn: '2026-12-23T12:00:00Z', laboratorioLeido: true,
        ...x,
    }) as FilaCronico;

const FILAS = [
    fila({ documento: '11', nombre: 'BRUNO', control: { estado: 'VENCIDO', fecha: '2026-05-01', fuente: 'LISTADO' } }),
    fila({
        documento: '22', nombre: 'CARLA', control: { estado: 'SIN_REGISTRO', fecha: null, fuente: null },
        proximaCita: { fechaIso: '2027-01-05T13:00:00Z', servicio: 'Control' },
    }),
    fila({
        documento: '33', nombre: 'DIANA', examenesPendientes: 1,
        examenes: [{ clave: 'HDL', estado: 'ORDENADO', ordenado: '2026-12-01', realizado: null, recibido: null, fuente: null }],
    }),
];
const pintar = (filas = FILAS, consultadas = filas.length) => {
    const listado = { id: 'l', nombre: 'Nueva EPS', personas: filas.length, consultadas, cargadoEn: '2026-12-23T12:00:00Z' };
    return render(
        <CronicosClient listados={[listado]} seguimiento={{ listado, exigidos: ['HDL', 'LDL'], hoy: '2026-12-23', filas }} error={null} />,
    );
};
const nombres = () => ['Bruno', 'Carla', 'Diana'].filter((n) => screen.queryByText(n));

describe('Seguimiento de crónicos', () => {
    beforeEach(() => jest.clearAllMocks());

    it('recibido sin validar: tiene su filtro y no sale entre los pendientes', async () => {
        const u = userEvent.setup();
        const e = { clave: 'HDL', estado: 'RECIBIDO', ordenado: null, realizado: '2025-01-02', recibido: '2026-08-10', fuente: null } as const;
        pintar([FILAS[0]!, { ...FILAS[2]!, examenesPendientes: 0, examenes: [e] }]);
        await u.click(screen.getByRole('button', { name: /Con exámenes pendientes/ }));
        expect(nombres()).toEqual([]);
        await u.click(screen.getByRole('button', { name: /^Recibidos sin validar/ }));
        expect(nombres()).toEqual(['Diana']);
        expect(screen.getByText(/Recibido, sin validar · 10\/08\/2026/)).toBeInTheDocument();
    });

    it('abre con quienes no tienen control; los filtros y la búsqueda acotan', async () => {
        const u = userEvent.setup();
        pintar();
        expect(nombres()).toEqual(['Bruno', 'Carla']);
        expect(screen.getByText(/01\/05\/2026, según el listado/)).toBeInTheDocument();
        expect(screen.getByText(/Vencido · hace 236 días/)).toBeInTheDocument();
        await u.click(screen.getByLabelText('Solo sin cita próxima'));
        expect(nombres()).toEqual(['Bruno']);
        await u.click(screen.getByRole('button', { name: /Ordenados y sin hacer/ }));
        expect(nombres()).toEqual(['Diana']);
        await u.click(screen.getByRole('button', { name: /^Todos/ }));
        await u.type(screen.getByRole('searchbox'), '11');
        expect(nombres()).toEqual(['Bruno']);
    });

    it('avisa mientras falten personas por consultar, y si falta el permiso del laboratorio', () => {
        const { unmount } = pintar();
        expect(screen.queryByText(/espere a que termine/)).toBeNull();
        expect(screen.queryByText(/permiso del hospital/)).toBeNull();
        unmount();
        pintar([FILAS[0]!, { ...FILAS[1]!, laboratorioLeido: false }], 1);
        expect(screen.getByText(/espere a que termine/)).toBeInTheDocument();
        expect(screen.getByText(/permiso del hospital/)).toBeInTheDocument();
    });

    it('la descarga se anota antes; si no se puede anotar, no se descarga', async () => {
        const u = userEvent.setup();
        pintar();
        const boton = screen.getByRole('button', { name: 'Descargar en Excel (2)' });
        (anotarDescargaCronicosAction as jest.Mock).mockResolvedValueOnce({ success: false, error: 'Sin permisos.' });
        await u.click(boton);
        expect(await screen.findByRole('alert')).toHaveTextContent('Sin permisos.');
        expect(descargarCronicos).not.toHaveBeenCalled();
        (anotarDescargaCronicosAction as jest.Mock).mockResolvedValueOnce({ success: true, datos: { ok: true } });
        await u.click(boton);
        await waitFor(() => expect(descargarCronicos).toHaveBeenCalledWith([FILAS[0], FILAS[1]], 'cronicos-2026-12-23.xlsx'));
        expect(anotarDescargaCronicosAction).toHaveBeenLastCalledWith('l', 2);
    });

    it('cambiar un examen lo guarda; borrar pide confirmación', async () => {
        const u = userEvent.setup();
        pintar();
        await u.click(screen.getByText(/Exámenes que se exigen/));
        await u.click(screen.getByRole('checkbox', { name: /LDL/ }));
        expect(cambiarExamenesCronicosAction).toHaveBeenCalledWith('l', ['HDL']);
        await waitFor(() => expect(refresh).toHaveBeenCalled());
        await u.click(screen.getByRole('button', { name: 'Borrar' }));
        expect(borrarListadoCronicosAction).not.toHaveBeenCalled();
        await u.click(screen.getByRole('button', { name: 'Sí, borrar el listado' }));
        expect(borrarListadoCronicosAction).toHaveBeenCalledWith('l');
    });

    it('sin listados abre directo la carga', () => {
        render(<CronicosClient listados={[]} seguimiento={null} error={null} />);
        expect(screen.getByText('Cargar el listado de la EPS')).toBeInTheDocument();
    });
});
