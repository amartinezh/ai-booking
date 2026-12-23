import { fireEvent, render, screen, within } from '@testing-library/react';
import { diaLocal } from '@agenia/shared';

const replace = jest.fn();
let consulta = '';
jest.mock('next/navigation', () => ({
    useRouter: () => ({ replace }),
    useSearchParams: () => new URLSearchParams(consulta),
}));

import AgendaMedico from './AgendaMedico';

/** La agenda del médico (2026-12-23): cabe en la pantalla y cada estado se dice una sola vez, en español. */
const hoy = diaLocal(new Date());
const cita = (id: string, hora: string, extra: object = {}) =>
    ({
        id,
        scheduleSlotId: `s-${id}`,
        status: 'SCHEDULED',
        attendanceStatus: 'PENDING',
        origin: 'MIRROR',
        reminderSentAt: null,
        eps: { name: 'NUEVA EPS' },
        clinicalRecord: null,
        patient: { id: `p-${id}`, fullName: `Paciente ${id}`, cedula: `90${id}`, whatsappId: '573001112233', bsuid: null, telegramChatId: null, telegramBlockedAt: null },
        scheduleSlot: {
            startTime: new Date(`${hoy}T${hora}:00-05:00`),
            endTime: new Date(`${hoy}T${hora}:20-05:00`),
            service: { name: 'MEDICINA GENERAL' },
            doctor: { id: 'd', userId: 'u', fullName: 'DR' },
        },
        ...extra,
    }) as never;

const f = { onAsistencia: jest.fn(), onRecordar: jest.fn(), onAnular: jest.fn(), onHistoriaPropia: jest.fn() };
const pintar = (citas: never[], extra: object = {}) =>
    render(
        <AgendaMedico
            citas={citas}
            epsList={[]}
            hayMas={false}
            historiaDelHospital
            atencionEnsayo
            historiaPropia={false}
            ocupada={null}
            recordatorios={{}}
            {...f}
            {...extra}
        />,
    );
/** El renglón de la lista: el que sigue también sale arriba, en el resumen del día. */
const enLista = (n: string) => screen.queryAllByText(n).map((x) => x.closest('li')).find(Boolean) ?? null;
const renglon = (n: string) => {
    const li = enLista(n);
    if (!li) throw new Error(`«${n}» no está en la lista`);
    return li;
};

describe('AgendaMedico', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        consulta = '';
    });

    it('cada estado sale una vez y en español; las canceladas, solo si se piden', () => {
        pintar([
            cita('1', '08:00', { attendanceStatus: 'ATTENDED' }),
            cita('2', '09:00'),
            cita('3', '10:00', { status: 'CANCELLED' }),
        ]);
        expect(within(renglon('Paciente 1')).getAllByText(/atendida/i)).toHaveLength(1);
        expect(document.body).not.toHaveTextContent(/SCHEDULED|DNI/);
        expect(enLista('Paciente 3')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Canceladas\s*1/ }));
        expect(enLista('Paciente 3')).not.toBeNull();
        expect(enLista('Paciente 2')).toBeNull();
        // Una cancelada no se atiende ni se vuelve a anular.
        expect(within(renglon('Paciente 3')).queryAllByRole('button')).toHaveLength(0);
        expect(within(renglon('Paciente 3')).queryAllByRole('link')).toHaveLength(0);
    });

    it('señala al que sigue: el primero por atender de hoy', () => {
        pintar([cita('1', '08:00', { attendanceStatus: 'NO_SHOW' }), cita('2', '09:00'), cita('3', '10:00')]);
        expect(within(renglon('Paciente 2')).getByText('Sigue')).toBeInTheDocument();
        expect(screen.getAllByText('Sigue')).toHaveLength(1);
    });

    it('arriba dice cómo va el día y deja atender al que sigue sin buscarlo', () => {
        pintar([cita('1', '08:00', { attendanceStatus: 'ATTENDED' }), cita('2', '09:00'), cita('3', '10:00'), cita('4', '11:00', { status: 'CANCELLED' })]);
        expect(screen.getByText('Le faltan 2 pacientes hoy')).toBeInTheDocument();
        // Una cancelada no cuenta en el total del día.
        expect(screen.getByText('de 3')).toBeInTheDocument();
        const sigue = within(screen.getByRole('region', { name: 'El paciente que sigue' }));
        expect(sigue.getByText('Paciente 2')).toBeInTheDocument();
        expect(sigue.getByRole('link', { name: 'Atender (ensayo)' })).toHaveAttribute('href', '/dashboard/atencion/2');
    });

    it('un nombre en mayúsculas se lee mejor, sin cambiarle una letra', () => {
        pintar([cita('1', '08:00', { patient: { fullName: "MARÍA JOSÉ D'ACOSTA DE LA PEÑA 2", cedula: '1' } })]);
        expect(enLista("María José D'acosta de la Peña 2")).toHaveTextContent('1');
    });

    it('busca por nombre, sin tildes, o por documento', () => {
        pintar([cita('1', '08:00', { patient: { fullName: 'JOSÉ PEÑA', cedula: '777' } }), cita('2', '09:00')]);
        const caja = screen.getByRole('searchbox');
        fireEvent.change(caja, { target: { value: 'jose' } });
        expect(enLista('José Peña')).not.toBeNull();
        expect(enLista('Paciente 2')).toBeNull();
        fireEvent.change(caja, { target: { value: '902' } });
        expect(enLista('Paciente 2')).not.toBeNull();
        expect(enLista('José Peña')).toBeNull();
    });

    it('recordar y anular siguen ahí, en «Más acciones»', () => {
        pintar([cita('2', '09:00')]);
        fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Paciente 2' }));
        // Es del hospital: la asistencia no se marca desde AgenIA.
        expect(screen.queryByRole('button', { name: /Marcar que/ })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Recordar por WhatsApp' }));
        expect(f.onRecordar).toHaveBeenCalledWith('2', 'WhatsApp');
        fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Paciente 2' }));
        fireEvent.click(screen.getByRole('button', { name: /Anular/ }));
        expect(f.onAnular).toHaveBeenCalledWith('2', 's-2');
    });

    it('en una cita de AgenIA sí se marca la asistencia', () => {
        pintar([cita('2', '09:00', { origin: 'WHATSAPP' })]);
        fireEvent.click(screen.getByRole('button', { name: /Más acciones/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Marcar que asistió' }));
        expect(f.onAsistencia).toHaveBeenCalledWith('2', 'ATTENDED');
    });

    it('sin hospital, la historia propia queda a la vista: empezarla o seguirla', () => {
        const atendida = { origin: 'WHATSAPP', attendanceStatus: 'ATTENDED' };
        pintar([cita('1', '08:00', atendida), cita('2', '09:00', { ...atendida, clinicalRecord: { id: 'r', status: 'DRAFT' } })], {
            atencionEnsayo: false,
            historiaPropia: true,
        });
        fireEvent.click(within(renglon('Paciente 1')).getByRole('button', { name: 'Iniciar historia' }));
        fireEvent.click(within(renglon('Paciente 2')).getByRole('button', { name: 'Continuar borrador' }));
        expect(f.onHistoriaPropia).toHaveBeenCalledTimes(2);
    });

    it.each([true, false])('con hospital no se empieza una historia propia (en el ensayo: %s)', (atencionEnsayo) => {
        const atendida = { attendanceStatus: 'ATTENDED' };
        pintar([cita('1', '08:00', atendida), cita('2', '09:00', { ...atendida, origin: 'WHATSAPP' })], { atencionEnsayo });
        // La del hospital se queda sin nada que ofrecer en el menú: no hay menú.
        const delHospital = within(renglon('Paciente 1'));
        expect(delHospital.queryAllByRole('button')).toHaveLength(0);
        expect(delHospital.getByRole('link', { name: 'Historia del hospital' })).toBeInTheDocument();
        // En la de AgenIA el menú sigue, por la asistencia.
        fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Paciente 2' }));
        expect(screen.getByRole('button', { name: 'Marcar que no asistió' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /historia/i })).toBeNull();
    });

    it('con hospital, una historia propia que ya exista se abre desde el menú', () => {
        pintar([cita('1', '08:00', { attendanceStatus: 'ATTENDED', clinicalRecord: { id: 'r', status: 'DRAFT' } })]);
        expect(screen.queryByRole('button', { name: /borrador/ })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Más acciones/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Continuar borrador en AgenIA' }));
        expect(f.onHistoriaPropia).toHaveBeenCalledTimes(1);
    });

    it('«Hoy» y «Desde hoy» cambian las fechas y conservan la EPS', () => {
        consulta = 'eps=e1&startDate=2026-01-01';
        pintar([]);
        fireEvent.click(screen.getByRole('button', { name: 'Hoy' }));
        expect(replace).toHaveBeenLastCalledWith(`/dashboard?eps=e1&startDate=${hoy}&endDate=${hoy}`);
        fireEvent.click(screen.getByRole('button', { name: 'Desde hoy' }));
        expect(replace).toHaveBeenLastCalledWith('/dashboard?eps=e1');
    });
});
