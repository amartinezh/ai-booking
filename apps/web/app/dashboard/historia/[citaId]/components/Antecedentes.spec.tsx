import { render, screen } from '@testing-library/react';

jest.mock('@/app/actions/historia-hospital', () => ({}));
import Antecedentes from './Antecedentes';

const alergia = (texto: string, niega: boolean) => ({ texto, niega, fechaIso: '2026-06-01T14:00:00.000Z', medico: 'DRA. PRUEBA', veces: 2 });
const pintar = (datos: object) =>
    render(
        <Antecedentes
            res={{ success: true, datos: { alergias: [], examenes: [], revisadas: 3, cronico: null, alDiaDesde: '2026-12-22T14:00:00.000Z', ...datos } }}
        />,
    );

describe('Antecedentes', () => {
    it('muestra la alergia aunque otra atención diga que no tiene', () => {
        pintar({ alergias: [alergia('PENICILINA', false), alergia('NIEGA', true)] });
        expect(screen.getByText('PENICILINA')).toBeInTheDocument();
        expect(screen.getByText(/En otras atenciones quedó escrito que no tiene/)).toBeInTheDocument();
    });

    it('sin nada escrito no dice que no tenga alergias', () => {
        pintar({});
        expect(screen.getByText(/No hay nada escrito sobre alergias en las 3 atenciones/)).toBeInTheDocument();
        expect(screen.getByText(/Pregúntele siempre al paciente/)).toBeInTheDocument();
    });

    it('los exámenes salen con su fecha y dicen de dónde vienen', () => {
        pintar({
            examenes: [{ fechaIso: '2026-06-01T14:00:00.000Z', fechaExamenes: '10/05/2026', medico: null, veces: 1, resultados: [{ examen: 'Glicemia', valor: '98' }] }],
        });
        expect(screen.getByText(/Exámenes del 10\/05\/2026/)).toBeInTheDocument();
        expect(screen.getByText('98')).toBeInTheDocument();
        expect(screen.getByText(/no el informe del laboratorio/)).toBeInTheDocument();
    });

    it('si no se pudo leer, lo dice', () => {
        render(<Antecedentes res={{ success: false, error: 'El servidor respondió 500.' }} />);
        expect(screen.getByRole('alert')).toHaveTextContent(/No se pudieron traer las alergias/);
    });
});
