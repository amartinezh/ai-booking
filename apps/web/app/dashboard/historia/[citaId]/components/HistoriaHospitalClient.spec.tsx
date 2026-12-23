import { act, fireEvent, render, screen } from '@testing-library/react';

const abrir = jest.fn();
jest.mock('@/app/actions/historia-hospital', () => ({
    abrirHistoriaDelHospitalAction: (...a: unknown[]) => abrir(...a),
}));

import HistoriaHospitalClient from './HistoriaHospitalClient';

const fila = (id: string, hisKey: string) => ({
    id,
    hisKey,
    parentKey: null,
    kind: 'CON',
    attendedAt: '2026-12-01T14:00:00.000Z',
    serviceName: `Servicio ${hisKey}`,
    doctorName: 'DR. PRUEBA',
    version: 1,
});
const datos = (cambios = {}) => ({
    encendida: true,
    paciente: { nombre: 'ADULTO PRUEBA', documento: '900' },
    alDiaDesde: '2026-12-22T14:00:00.000Z',
    historias: [fila('a', '100'), fila('b', '101')],
    ...cambios,
});
const historia = (numero: string) => ({
    version: 1,
    tipo: 'CON',
    padre: null,
    conIngreso: false,
    resumen: {
        historia: { numero, guardadaIso: '2026-12-01T14:00:00.000Z' },
        medico: {},
        afiliacion: {},
        diagnosticos: [{ cie10: 'I10X', descripcion: 'HIPERTENSION', tipo: null, principal: true }],
        ordenes: [
            {
                numero: '7',
                tipo: 'MEDICAMENTOS',
                desdeIso: null,
                medicamentos: [{ nombre: 'LOSARTAN', cantidad: 60, duracionDias: 30, indicacion: '1 CADA 12 HORAS' }],
                examenes: [],
            },
        ],
        remisiones: [{ numero: '9', remiteA: 'MEDICINA INTERNA' }],
        incapacidades: [],
        interconsultas: [],
        indicaciones: [],
    },
    campos: [
        { indice: 1, grupo: 'MOTIVO', campo: 'MC:', clase: 'TEXTO', valor: `texto ${numero}` },
        { indice: 2, grupo: 'EXAMEN', campo: 'Tabaquismo', clase: 'NUMERO', valor: '0' },
        { indice: 3, grupo: 'EXAMEN', campo: 'Control', clase: 'FECHA', valor: '2027-01-05' },
        { indice: 4, grupo: 'FACTORES DE RIESGO MODIFICABLES', campo: 'Sedentarismo', clase: 'NUMERO', valor: '1' },
        { indice: 5, grupo: 'OTRA PLANTILLA', campo: 'Partos', clase: 'NUMERO', valor: '1' },
        { indice: 6, grupo: 'SIGNOS VITALES', campo: 'FC', clase: 'NUMERO', valor: '78' },
    ],
    casosClinicos: [{ remision: '9', texto: 'CASO COMPLETO' }],
});

describe('Historia del hospital', () => {
    beforeEach(() => abrir.mockReset());

    it('abre la historia completa: campos, fórmula y caso clínico', async () => {
        abrir.mockResolvedValue({ success: true, datos: historia('100') });
        render(<HistoriaHospitalClient citaId="c" datos={datos()} />);
        fireEvent.click(screen.getByText('Servicio 100'));
        expect(await screen.findByText('texto 100')).toBeInTheDocument();
        expect(screen.getByText('1 CADA 12 HORAS')).toBeInTheDocument();
        expect(screen.getByText('Caso clínico: CASO COMPLETO')).toBeInTheDocument();
        // Un día de calendario no se corre por la zona horaria.
        expect(screen.getByText('05/01/2027')).toBeInTheDocument();
        // El 0 no se traduce a «No»: va aparte, con la advertencia.
        expect(screen.getByText('Campos grabados en 0 (1)')).toBeInTheDocument();
        // Una casilla conocida se ve marcada; un 1 de otra plantilla sigue siendo un 1.
        expect(screen.getByText('Sedentarismo').closest('li')).toHaveTextContent(/^Sedentarismo$/);
        expect(screen.getByText('Partos').closest('div')).toHaveTextContent('Partos1');
        expect(screen.getByText('FC').closest('div')).toHaveTextContent('78 por min');
        expect(abrir).toHaveBeenCalledWith('c', 'a');
    });

    it('si abre otra antes de que llegue la primera, nunca muestra la primera', async () => {
        const listas: ((v: unknown) => void)[] = [];
        abrir.mockImplementation(() => new Promise((r) => listas.push(r)));
        render(<HistoriaHospitalClient citaId="c" datos={datos()} />);
        fireEvent.click(screen.getByText('Servicio 100'));
        fireEvent.click(screen.getByText('Servicio 101'));
        await act(async () => listas[1]({ success: true, datos: historia('101') }));
        await act(async () => listas[0]({ success: true, datos: historia('100') }));
        expect(screen.getByText('texto 101')).toBeInTheDocument();
        expect(screen.queryByText('texto 100')).not.toBeInTheDocument();
    });

    it('«todavía no se ha leído» no se confunde con «no tiene historias»', () => {
        const { rerender } = render(
            <HistoriaHospitalClient citaId="c" datos={datos({ historias: [], alDiaDesde: null })} />,
        );
        expect(screen.getByText(/todavía no ha traído la historia/)).toBeInTheDocument();
        rerender(<HistoriaHospitalClient citaId="c" datos={datos({ historias: [] })} />);
        expect(screen.getByText(/no tiene historias registradas/)).toBeInTheDocument();
    });
});
