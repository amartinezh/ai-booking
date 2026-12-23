import { act, fireEvent, render, screen } from '@testing-library/react';
import LoginPage from './page';
import { loginUser } from '../actions/auth';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
jest.mock('../actions/auth', () => ({ loginUser: jest.fn() }));

const abrir = (sesion?: string) => act(async () => void render(<LoginPage searchParams={Promise.resolve({ sesion })} />));
const entrar = async () => {
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'medico@hospital.test' } });
    fireEvent.change(screen.getByLabelText('Clave'), { target: { value: 'Prueba2026x' } });
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' })));
};

describe('Entrar a AgenIA', () => {
    beforeEach(() => jest.clearAllMocks());

    it('manda el correo y la clave, y abre el panel', async () => {
        (loginUser as jest.Mock).mockResolvedValue({ success: true, role: 'DOCTOR' });
        await abrir();
        await entrar();
        const datos = (loginUser as jest.Mock).mock.calls[0][0] as FormData;
        expect([datos.get('email'), datos.get('password')]).toEqual(['medico@hospital.test', 'Prueba2026x']);
        expect(push).toHaveBeenCalledWith('/dashboard');
    });

    it('al agente de reservas lo lleva a Agendamiento', async () => {
        (loginUser as jest.Mock).mockResolvedValue({ success: true, role: 'BOOKING_AGENT' });
        await abrir();
        await entrar();
        expect(push).toHaveBeenCalledWith('/dashboard/agendamiento');
    });

    it('si la clave no es, lo dice y deja intentar otra vez', async () => {
        (loginUser as jest.Mock).mockResolvedValue({ error: 'Credenciales inválidas.' });
        await abrir('cerrada');
        expect(screen.getByRole('status')).toHaveTextContent('Su sesión se cerró. Vuelva a ingresar.');
        await entrar();
        expect(screen.getByRole('alert')).toHaveTextContent('Credenciales inválidas.');
        expect(screen.queryByRole('status')).toBeNull();
        expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
        expect(push).not.toHaveBeenCalled();
    });

    it('la clave sale tapada y se puede mirar', async () => {
        await abrir();
        const clave = screen.getByLabelText('Clave');
        expect(clave).toHaveAttribute('type', 'password');
        fireEvent.click(screen.getByRole('button', { name: 'Mostrar la clave' }));
        expect(clave).toHaveAttribute('type', 'text');
        fireEvent.click(screen.getByRole('button', { name: 'Ocultar la clave' }));
        expect(clave).toHaveAttribute('type', 'password');
    });
});
