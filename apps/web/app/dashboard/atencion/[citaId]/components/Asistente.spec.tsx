import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { contenidoNuevo, type ContenidoAtencion, type PropuestaIa } from '@agenia/shared';

const guardar = jest.fn();
const terminar = jest.fn();
const transcribir = jest.fn();
const llenar = jest.fn();
const analizar = jest.fn();
jest.mock('@/app/actions/atencion-medica', () => ({
    guardarAtencionAction: (...a: unknown[]) => guardar(...a),
    terminarAtencionAction: (...a: unknown[]) => terminar(...a),
    transcribirAction: (...a: unknown[]) => transcribir(...a),
    llenarConTextoAction: (...a: unknown[]) => llenar(...a),
    analizarAction: (...a: unknown[]) => analizar(...a),
    buscarCatalogoClinicoAction: jest.fn(),
}));

import AtencionClient from './AtencionClient';

/** El asistente de IA (docs/PLAN_ATENCION_MEDICA.md §7.4): llena, marca, no pisa y no decide. */
const vacia: PropuestaIa = {
    valores: {}, noTomados: [], diagnosticos: [], medicamentos: [], examenes: [],
    remisiones: [], interconsultas: [], incapacidad: null, indicaciones: '',
};
const MEDICAMENTO = {
    codigo: null, indicacion: 'TOMAR 1', via: '', cadaCuanto: '8', cadaUnidad: '2', duracionDias: '5', cantidad: '15', farmacia: 'AI' as const, entregas: '1',
};
const con = (valores: Record<string, string>, asistenteIa = true, extra: Partial<ContenidoAtencion> = {}) => ({
    hoy: '2026-12-23',
    cita: { inicioIso: '2026-12-23T14:00:00.000Z', servicio: 'MEDICINA GENERAL' },
    paciente: { nombre: 'PRUEBA UNO', documento: '900', sexo: 'F', fechaNacimiento: '1980-01-01', direccion: null, telefono: null, eps: null },
    catalogos: { DIAGNOSTICO: 0, MEDICAMENTO: 0, SERVICIO: 0, ESPECIALIDAD: 0 },
    asistenteIa,
    atencion: {
        plantilla: 870, estado: 'DRAFT', revision: 1, guardadaIso: '2026-12-23T14:00:00.000Z', terminadaIso: null,
        contenido: { ...contenidoNuevo({ sexo: 'F', fechaNacimiento: '1980-01-01' }), valores, ...extra },
    },
});
const pintar = (d: object) => render(<AtencionClient citaId="c1" datos={d as never} conHistoria={false} />);
const pasar = (ms = 0) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const panel = () => within(screen.getByRole('complementary', { name: 'Asistente de IA' }));
const escribir = (t: string) => fireEvent.change(panel().getByLabelText('Mensaje para el asistente'), { target: { value: t } });
const propone = (p: Partial<PropuestaIa>) =>
    llenar.mockResolvedValue({ success: true, datos: { disponible: true, proveedor: 'GEMINI', propuesta: { ...vacia, ...p } } });
const dictarTexto = async (t = 'dictado') => {
    escribir(t);
    fireEvent.click(panel().getByRole('button', { name: 'Llenar campos' }));
    await pasar();
};

describe('Asistente de IA de la atención', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetAllMocks();
        Element.prototype.scrollIntoView = jest.fn();
        guardar.mockImplementation(async (_c: string, d: { revision: number }) => ({
            success: true,
            datos: { revision: d.revision + 1, guardadaIso: '2026-12-23T15:00:00.000Z' },
        }));
    });
    afterEach(() => jest.useRealTimers());

    it('apagado, no hay panel y se dice quién lo enciende', () => {
        pintar(con({}, false));
        expect(screen.queryByRole('complementary')).toBeNull();
        expect(screen.getByText(/están apagados/)).toBeInTheDocument();
    });

    it('llena lo vacío, no pisa lo escrito, y no deja terminar sin revisar', async () => {
        propone({ valores: { 15: 'CEFALEA', 16: 'DOS DIAS DE DOLOR' } });
        pintar(con({ 15: 'CONTROL' }));
        await dictarTexto();
        expect(screen.getByLabelText(/^EA/)).toHaveValue('DOS DIAS DE DOLOR');
        expect(screen.getByLabelText(/^MC/)).toHaveValue('CONTROL');
        expect(panel().getByText('Llené 1 campo.', { exact: false })).toBeInTheDocument();
        fireEvent.click(panel().getByRole('button', { name: 'Usar lo dictado' }));
        expect(screen.getByLabelText(/^MC/)).toHaveValue('CEFALEA');

        fireEvent.click(screen.getByRole('button', { name: 'Revisar y terminar' }));
        await pasar();
        expect(screen.getByRole('button', { name: 'Revisar el dato que llenó' })).toBeInTheDocument();
        expect(terminar).not.toHaveBeenCalled();
        // Escribir en el campo ya es mirarlo.
        fireEvent.change(screen.getByLabelText(/^EA/), { target: { value: 'TRES DIAS' } });
        expect(screen.queryByText(/de la IA por revisar/)).toBeNull();
        await pasar(1500);
        expect(guardar.mock.calls.at(-1)[1].contenido.porRevisar).toEqual([]);
    });

    it('«Está bien» acepta un dato y lleva al que sigue; también se aceptan todos de una vez', async () => {
        propone({ valores: { 15: 'CEFALEA', 16: 'DOS DIAS', 66: '70' }, medicamentos: [{ ...MEDICAMENTO, nombre: 'ACETAMINOFEN' }] });
        pintar(con({}));
        await dictarTexto();
        expect(screen.getByText('4 datos de la IA por revisar')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^Motivo ?: 2 por revisar/ })).toBeInTheDocument();
        fireEvent.click(panel().getByRole('button', { name: 'Revisar lo que llené' }));
        expect(screen.getByLabelText(/^MC/)).toHaveFocus();
        fireEvent.click(screen.getAllByRole('button', { name: 'Está bien' })[0]);
        expect(screen.getByLabelText(/^EA/)).toHaveFocus();
        expect(panel().getByText('Revisó 1 de 4.')).toBeInTheDocument();
        expect(panel().getByRole('button', { name: 'Seguir revisando' })).toBeInTheDocument();
        // Una lista de órdenes se acepta entera, en su sitio.
        fireEvent.click(screen.getAllByRole('button', { name: 'Está bien' }).at(-1)!);
        expect(screen.getByText('2 datos de la IA por revisar')).toBeInTheDocument();
        expect(screen.getByLabelText(/^EA/)).toHaveFocus();
        fireEvent.click(screen.getByRole('button', { name: 'Ya los revisé todos' }));
        expect(screen.queryByText(/de la IA por revisar/)).toBeNull();
        expect(panel().getByText('Ya los revisó todos.')).toBeInTheDocument();
        expect(panel().queryByRole('button', { name: 'Seguir revisando' })).toBeNull();
        await pasar(1500);
        expect(guardar.mock.calls.at(-1)[1].contenido.porRevisar).toEqual([]);
    });

    it('lo que el médico escribe mientras la IA piensa no se pierde', async () => {
        let responder: (x: unknown) => void = () => undefined;
        llenar.mockReturnValue(new Promise((r) => (responder = r)));
        pintar(con({}));
        await dictarTexto();
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'LO MIO' } });
        responder({ success: true, datos: { disponible: true, proveedor: 'GEMINI', propuesta: { ...vacia, valores: { 15: 'OTRO', 16: 'EA' } } } });
        await pasar();
        expect(screen.getByLabelText(/^MC/)).toHaveValue('LO MIO');
        expect(screen.getByLabelText(/^EA/)).toHaveValue('EA');
    });

    it('«Deshacer» quita lo llenado, y desaparece si ya se escribió algo más', async () => {
        propone({ valores: { 16: 'EA' } });
        pintar(con({}));
        await dictarTexto();
        fireEvent.click(panel().getByRole('button', { name: 'Deshacer' }));
        expect(screen.getByLabelText(/^EA/)).toHaveValue('');
        await dictarTexto();
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'X' } });
        expect(panel().queryByRole('button', { name: 'Deshacer' })).toBeNull();
    });

    it('si la IA falla, lo dice y el texto vuelve a la caja', async () => {
        llenar.mockResolvedValue({ success: true, datos: { disponible: false, motivo: 'La IA no respondió.' } });
        pintar(con({}));
        await dictarTexto('mi dictado largo');
        expect(panel().getByRole('alert')).toHaveTextContent('La IA no respondió.');
        expect(panel().getByLabelText('Mensaje para el asistente')).toHaveValue('mi dictado largo');
    });

    it('analiza sobre lo guardado, conversa, y un diagnóstico entra solo si el médico lo agrega', async () => {
        analizar.mockResolvedValue({
            success: true,
            datos: {
                disponible: true, proveedor: 'GEMINI', conHistoria: false,
                analisis: {
                    respuesta: 'Puede ser una migraña.', alarmas: ['Rigidez de nuca'], faltan: [], conducta: [],
                    posibles: [{ codigo: 'G439', nombre: 'MIGRAÑA', probabilidad: 'ALTA', aFavor: 'Fotofobia', enContra: '' }],
                },
            },
        });
        pintar(con({}));
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'CEFALEA' } });
        fireEvent.click(panel().getByRole('button', { name: 'Analice el caso' }));
        await pasar();
        expect(guardar.mock.invocationCallOrder[0]).toBeLessThan(analizar.mock.invocationCallOrder[0]);
        expect(panel().getByText('Rigidez de nuca')).toBeInTheDocument();
        expect(panel().getByText(/No tuvo a la vista la historia/)).toBeInTheDocument();
        await pasar(1500);
        expect(guardar.mock.calls.at(-1)[1].contenido.diagnosticos).toEqual([]);

        fireEvent.click(panel().getByRole('button', { name: 'Agregar a los diagnósticos' }));
        await pasar(1500);
        expect(guardar.mock.calls.at(-1)[1].contenido.diagnosticos).toEqual([{ codigo: 'G439', nombre: 'MIGRAÑA' }]);

        escribir('¿Y si tiene fiebre?');
        fireEvent.click(panel().getByRole('button', { name: 'Consultar' }));
        await pasar();
        const [, mensajes] = analizar.mock.calls[1];
        expect(mensajes.map((m: { rol: string }) => m.rol)).toEqual(['medico', 'asistente', 'medico']);
    });

    describe('la voz', () => {
        const parar = jest.fn();
        class Falsa {
            static isTypeSupported = () => true;
            state = 'inactive';
            ondataavailable: (e: { data: Blob }) => void = () => undefined;
            onstop: () => void = () => undefined;
            start() { this.state = 'recording'; }
            stop() {
                this.state = 'inactive';
                this.ondataavailable({ data: new Blob(['audio']) });
                this.onstop();
            }
        }
        const microfono = (f: () => Promise<unknown>) =>
            Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: f }, configurable: true });
        beforeEach(() => {
            (global as unknown as { MediaRecorder: unknown }).MediaRecorder = Falsa;
            microfono(async () => ({ getTracks: () => [{ stop: parar }] }));
        });
        // FileReader usa relojes de verdad.
        const leer = async () => {
            jest.useRealTimers();
            await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
        };

        it('dictar llena los campos de una vez y apaga el micrófono', async () => {
            transcribir.mockResolvedValue({ success: true, datos: { disponible: true, proveedor: 'GEMINI', texto: 'cefalea de dos días' } });
            propone({ valores: { 16: 'CEFALEA DE DOS DIAS' } });
            pintar(con({}));
            fireEvent.click(panel().getByRole('button', { name: 'Dictar la historia' }));
            await pasar();
            fireEvent.click(panel().getByRole('button', { name: /Terminar dictado/ }));
            await leer();
            expect(transcribir).toHaveBeenCalledWith('c1', expect.stringMatching(/^[A-Za-z0-9+/=]+$/), 'audio/webm');
            expect(llenar).toHaveBeenCalledWith('c1', 'cefalea de dos días');
            expect(screen.getByLabelText(/^EA/)).toHaveValue('CEFALEA DE DOS DIAS');
            expect(parar).toHaveBeenCalled();
        });

        it('se detiene sola a los 3 minutos, y cancelada no manda nada', async () => {
            transcribir.mockResolvedValue({ success: true, datos: { disponible: false, motivo: 'x' } });
            pintar(con({}));
            fireEvent.click(panel().getByRole('button', { name: 'Dictar la historia' }));
            await pasar();
            fireEvent.click(panel().getByRole('button', { name: 'Cancelar la grabación' }));
            await pasar();
            expect(transcribir).not.toHaveBeenCalled();
            fireEvent.click(panel().getByRole('button', { name: 'Dictar la historia' }));
            await pasar(181_000);
            expect(panel().queryByRole('button', { name: /Terminar dictado/ })).toBeNull();
        });

        it('sin permiso para el micrófono, explica dónde darlo', async () => {
            microfono(async () => {
                throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
            });
            pintar(con({}));
            fireEvent.click(panel().getByRole('button', { name: 'Dictar la historia' }));
            await pasar();
            expect(panel().getByRole('alert')).toHaveTextContent('no tiene permiso');
        });
    });
});
