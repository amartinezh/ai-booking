import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { contenidoNuevo, plantillaAtencion, revisarAtencion, type ContenidoAtencion, type FichaCronica } from '@agenia/shared';

const guardar = jest.fn();
const terminar = jest.fn();
const reabrir = jest.fn();
const descartar = jest.fn();
const buscar = jest.fn();
jest.mock('@/app/actions/atencion-medica', () => ({
    guardarAtencionAction: (...a: unknown[]) => guardar(...a),
    terminarAtencionAction: (...a: unknown[]) => terminar(...a),
    reabrirAtencionAction: (...a: unknown[]) => reabrir(...a),
    descartarAtencionAction: (...a: unknown[]) => descartar(...a),
    buscarCatalogoClinicoAction: (...a: unknown[]) => buscar(...a),
}));

import AtencionClient from './AtencionClient';

const HOY = '2026-12-22';
const datos = (cambios: object = {}) => ({
    hoy: HOY,
    cita: { inicioIso: '2026-12-22T14:00:00.000Z', servicio: 'MEDICINA GENERAL' },
    paciente: {
        nombre: 'PRUEBA UNO',
        documento: '900',
        sexo: 'F' as const,
        fechaNacimiento: '1980-01-01',
        direccion: null,
        telefono: null,
        eps: 'NUEVA EPS',
    },
    catalogos: { DIAGNOSTICO: 10, MEDICAMENTO: 0, SERVICIO: 10, ESPECIALIDAD: 10 },
    atencion: null,
    ...cambios,
});
const guardada = (contenido: ContenidoAtencion, extra: object = {}) => ({
    plantilla: 870,
    estado: 'DRAFT' as const,
    revision: 4,
    guardadaIso: '2026-12-22T15:00:00.000Z',
    terminadaIso: null,
    contenido,
    ...extra,
});
const base = () => contenidoNuevo({ sexo: 'F', fechaNacimiento: '1980-01-01' });
const pintar = (d: object) => render(<AtencionClient citaId="c1" datos={d as never} conHistoria={false} />);
const pasar = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

/** Una 870 a la que no le falta nada. */
function completa(): ContenidoAtencion {
    const p = plantillaAtencion(870)!;
    const c = base();
    c.diagnosticos = [{ codigo: 'I10X', nombre: 'HIPERTENSION' }];
    for (const f of p.campos) {
        if (!f.obligatorio && f.tipo !== 99) continue;
        const v = f.tipo === 0 ? '1' : f.tipo === 2 ? '2026-12-01' : f.tipo === 9 ? f.opciones![0] : 'X';
        c.valores[f.indice] = v;
    }
    Object.assign(c.valores, { 62: '120/80', 83: '15', 84: '1', 85: '38', 86: '01', 87: '01' });
    expect(revisarAtencion(p, c, HOY).errores).toEqual([]);
    return c;
}

describe('AtencionClient', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetAllMocks();
        Element.prototype.scrollIntoView = jest.fn();
        let n = 0;
        guardar.mockImplementation(async (_c: string, d: { revision: number }) => {
            n = d.revision + 1;
            return { success: true, datos: { revision: n, guardadaIso: '2026-12-22T15:00:00.000Z' } };
        });
    });
    afterEach(() => jest.useRealTimers());

    it('siempre dice que es un ensayo, también antes de elegir la consulta', () => {
        pintar(datos());
        expect(screen.getByText(/no vale como historia clínica/)).toBeInTheDocument();
    });

    it('guarda solo, encadenando las revisiones', async () => {
        pintar(datos());
        fireEvent.click(screen.getByRole('button', { name: /consulta externa/i }));
        await pasar(1500);
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'DOLOR' } });
        await pasar(1500);
        expect(guardar.mock.calls.map(([, d]) => d.revision)).toEqual([0, 1]);
        expect(guardar.mock.calls[1][1].contenido.valores['15']).toBe('DOLOR');
        expect(screen.getByRole('status')).toHaveTextContent('Guardado');
    });

    it('calcula el IMC, y «No se tomó» quita el dato', () => {
        const c = base();
        c.valores = { 66: '70', 67: '1.75' };
        pintar(datos({ atencion: guardada(c) }));
        expect(screen.getByLabelText('IMC')).toHaveValue('22.86');
        fireEvent.change(screen.getByLabelText(/^Peso/), { target: { value: '80,5' } });
        expect(screen.getByLabelText('IMC')).toHaveValue('26.29');
        fireEvent.click(screen.getByLabelText(/No se tomó: Peso/));
        expect(screen.getByLabelText(/^Peso/)).toBeDisabled();
        expect(screen.getByLabelText('IMC')).toHaveValue('');
    });

    it('con faltantes no termina: los muestra y no llama al servidor', async () => {
        pintar(datos({ atencion: guardada(base()) }));
        fireEvent.click(screen.getByRole('button', { name: 'Revisar y terminar' }));
        await pasar(0);
        const faltan = screen.getByText(/Faltan \d+ datos para terminar/).closest('details')!;
        expect(terminar).not.toHaveBeenCalled();
        // Por partes de la consulta, con el nombre corto, y cada una lleva a su campo.
        const examen = within(within(faltan).getByText('Examen').closest('li')!);
        expect(examen.getByRole('button', { name: 'FR' })).toBeInTheDocument();
        fireEvent.click(examen.getByRole('button', { name: 'Cabeza' }));
        expect((Element.prototype.scrollIntoView as jest.Mock).mock.contexts.at(-1).id).toMatch(/^campo-\d+$/);
    });

    it('lo que falta de un medicamento sale junto, con su nombre una sola vez', async () => {
        const c = completa();
        c.medicamentos = [{ codigo: null, nombre: 'LOSARTAN 50 MG', indicacion: 'X', via: '', cadaCuanto: '12', cadaUnidad: 'HORAS', duracionDias: '30', cantidad: '', farmacia: 'AI', entregas: '1' }];
        pintar(datos({ atencion: guardada(c) }));
        fireEvent.click(screen.getByRole('button', { name: 'Revisar y terminar' }));
        await pasar(0);
        // Y lleva al primer dato vacío del renglón, no al renglón.
        fireEvent.click(screen.getByRole('button', { name: 'LOSARTAN 50 MG · falta la vía · falta la cantidad' }));
        expect(within(screen.getByRole('group', { name: 'Medicamento 1' })).getByLabelText('Vía')).toHaveFocus();
    });

    it('la cantidad total sale calculada, a un toque', () => {
        const c = completa();
        c.medicamentos = [{ codigo: null, nombre: 'LOSARTAN 50 MG', indicacion: 'Tomar 1 tableta', via: '048', cadaCuanto: '12', cadaUnidad: '2', duracionDias: '30', cantidad: '', farmacia: 'AI', entregas: '1' }];
        pintar(datos({ atencion: guardada(c) }));
        fireEvent.click(screen.getByRole('button', { name: 'Poner 60' }));
        expect(screen.getByLabelText('Cantidad total')).toHaveValue('60');
        expect(screen.queryByRole('button', { name: /^Poner/ })).toBeNull();
    });

    it('completa: guarda, termina con la última revisión y queda solo para leer', async () => {
        terminar.mockResolvedValue({ success: true, datos: { revision: 6, terminadaIso: '2026-12-22T15:10:00.000Z' } });
        reabrir.mockResolvedValue({ success: true, datos: { revision: 7 } });
        pintar(datos({ atencion: guardada(completa()) }));
        fireEvent.click(screen.getByRole('button', { name: 'Revisar y terminar' }));
        await pasar(0);
        expect(terminar).toHaveBeenCalledWith('c1', 5);
        expect(screen.getByLabelText(/^MC/)).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Volver a abrir' }));
        await pasar(0);
        expect(reabrir).toHaveBeenCalledWith('c1', 6);
        expect(screen.getByLabelText(/^MC/)).toBeEnabled();
    });

    it('si otra ventana guardó antes, se detiene y no pisa', async () => {
        guardar.mockResolvedValue({ success: false, conflicto: true, error: 'Cambió en otra ventana.' });
        pintar(datos({ atencion: guardada(base()) }));
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'A' } });
        await pasar(1500);
        expect(screen.getByRole('alert')).toHaveTextContent('Cambió en otra ventana.');
        await pasar(60_000);
        expect(guardar).toHaveBeenCalledTimes(1);
    });

    it('si falla el servidor, lo escrito sigue y se reintenta', async () => {
        guardar.mockResolvedValueOnce({ success: false, error: 'No se pudo contactar al servidor.' });
        pintar(datos({ atencion: guardada(base()) }));
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'A' } });
        await pasar(1500);
        expect(screen.getByRole('status')).toHaveTextContent('No se ha guardado');
        expect(screen.getByLabelText(/^MC/)).toHaveValue('A');
        await pasar(10_000);
        expect(guardar).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('status')).toHaveTextContent('Guardado');
    });

    it('salir de la pantalla antes de la pausa también guarda', async () => {
        const { unmount } = pintar(datos({ atencion: guardada(base()) }));
        fireEvent.change(screen.getByLabelText(/^MC/), { target: { value: 'A' } });
        unmount();
        await pasar(0);
        expect(guardar).toHaveBeenCalledTimes(1);
    });

    it('cambiar una letra del diagnóstico elegido le quita el código', async () => {
        buscar.mockResolvedValue({ success: true, datos: [{ codigo: 'I10X', nombre: 'HIPERTENSION ESENCIAL' }] });
        pintar(datos({ atencion: guardada(base()) }));
        const campo = () => screen.getByRole('combobox', { name: 'Diagnóstico principal' });
        fireEvent.change(campo(), { target: { value: 'hiper' } });
        await pasar(300);
        expect(buscar).toHaveBeenCalledWith('DIAGNOSTICO', 'hiper');
        fireEvent.mouseDown(screen.getByRole('option', { name: /HIPERTENSION ESENCIAL/ }));
        expect(screen.getByText('Código I10X')).toBeInTheDocument();
        fireEvent.change(campo(), { target: { value: 'HIPERTENSION ESENCIA' } });
        expect(screen.queryByText('Código I10X')).toBeNull();
    });

    it('agrega y quita un medicamento; sin la lista del hospital se escribe a mano', async () => {
        pintar(datos({ atencion: guardada(base()) }));
        fireEvent.click(screen.getByRole('button', { name: 'Agregar medicamento' }));
        const fila = screen.getByRole('group', { name: 'Medicamento 1' });
        fireEvent.change(within(fila).getByRole('combobox', { name: 'Medicamento' }), { target: { value: 'LOSARTAN' } });
        await pasar(1500);
        expect(buscar).not.toHaveBeenCalled();
        expect(guardar.mock.calls.at(-1)[1].contenido.medicamentos[0]).toMatchObject({ codigo: null, nombre: 'LOSARTAN' });
        fireEvent.click(screen.getByRole('button', { name: 'Quitar medicamento 1' }));
        expect(screen.queryByRole('group', { name: 'Medicamento 1' })).toBeNull();
    });

    it('en un hombre no salen los ginecoobstétricos; sin el sexo en AgenIA, se pide', () => {
        const hombre = contenidoNuevo({ sexo: 'M', fechaNacimiento: '1980-01-01' });
        const d = datos({ atencion: guardada(hombre) });
        const { unmount } = pintar({ ...d, paciente: { ...d.paciente, sexo: 'M' } });
        expect(screen.queryByLabelText(/Menarquia/)).toBeNull();
        unmount();
        const sin = datos({ atencion: guardada(contenidoNuevo({ sexo: null, fechaNacimiento: '1980-01-01' })) });
        pintar({ ...sin, paciente: { ...sin.paciente, sexo: null } });
        fireEvent.change(screen.getByLabelText('Sexo *'), { target: { value: 'M' } });
        expect(screen.queryByLabelText(/Menarquia/)).toBeNull();
    });

    it('la de crónicos también abre entera', () => {
        pintar(datos({ atencion: guardada(base(), { plantilla: 844 }) }));
        expect(screen.getByLabelText(/TFG \(mujeres\)/)).toBeInTheDocument();
        expect(screen.queryByLabelText(/TFG \(hombres\)/)).toBeNull();
    });

    it('avisa la alergia que está en la historia o que se escribe hoy, y no impide seguir', () => {
        const c = completa();
        const m = { codigo: null, indicacion: 'X', via: 'ORAL', cadaCuanto: '8', cadaUnidad: 'HORAS', duracionDias: '5', cantidad: '15', farmacia: 'AI' as const, entregas: '1' };
        c.medicamentos = [{ ...m, nombre: 'AMOXICILINA 500 MG' }, { ...m, nombre: 'DIPIRONA 500 MG' }];
        const alergia = { texto: 'PENICILINA', niega: false, fechaIso: '2026-06-01T14:00:00.000Z', medico: null, veces: 1 };
        render(
            <AtencionClient
                citaId="c1"
                datos={datos({ atencion: guardada(c) }) as never}
                conHistoria
                antecedentes={{ success: true, datos: { alergias: [alergia], examenes: [], revisadas: 1, cronico: null, alDiaDesde: null } }}
            />,
        );
        expect(screen.getByRole('button', { name: /Posible alergia \(1\)/ })).toBeInTheDocument();
        expect(within(screen.getByRole('group', { name: 'Medicamento 1' })).getByText(/misma familia: penicilinas/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Alérgicos/), { target: { value: 'dipirona' } });
        expect(within(screen.getByRole('group', { name: 'Medicamento 2' })).getByText(/escrita hoy/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Revisar y terminar' })).toBeEnabled();
    });

    it('el camino dice cómo va cada parte y lleva a ella', () => {
        const c = base();
        c.valores = { 15: 'DOLOR', 16: 'DOS DIAS', 66: '70' };
        pintar(datos({ atencion: guardada(c) }));
        const camino = within(screen.getByRole('navigation', { name: 'Partes de la consulta' }));
        expect(camino.getAllByRole('button').map((b) => b.textContent)).toEqual([
            'Motivo: listo',
            'Antecedentes: sin llenar',
            'Sistemas: sin llenar',
            'Examen: empezado',
            'Diagnóstico: sin llenar',
            'Conducta: sin llenar',
            'Fórmula: sin llenar',
            'Órdenes: sin llenar',
        ]);
        fireEvent.click(camino.getByRole('button', { name: /Examen/ }));
        expect((Element.prototype.scrollIntoView as jest.Mock).mock.contexts.at(-1)).toHaveAttribute('id', 'paso-examen');
    });

    it('un «Sí / No» que responde el título, y los nueve sistemas, se eligen y se pueden quitar', async () => {
        pintar(datos({ atencion: guardada(base()) }));
        const planifica = within(screen.getByRole('radiogroup', { name: 'Planifica' }));
        fireEvent.click(planifica.getByRole('radio', { name: 'Sí' }));
        expect(planifica.getByRole('radio', { name: 'Sí' })).toBeChecked();
        fireEvent.click(planifica.getByRole('button', { name: 'Quitar lo elegido en Planifica' }));
        expect(planifica.getByRole('radio', { name: 'Sí' })).not.toBeChecked();
        expect(screen.getAllByRole('radio', { name: 'No refiere' })).toHaveLength(9);
        fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Gastrointestinal' })).getByRole('radio', { name: 'No refiere' }));
        await pasar(1500);
        expect(Object.values(guardar.mock.calls.at(-1)[1].contenido.valores)).toEqual(['1']);
    });

    describe('paciente crónico', () => {
        const ficha: FichaCronica = {
            hoy: HOY,
            enfermedades: [{ clave: 'HIPERTENSION', veces: 2, fechaIso: '2026-08-01T15:00:00.000Z' }],
            listados: [],
            delListado: null,
            exigidos: ['HDL', 'LDL'],
            hospital: { ultimoControl: '2026-08-01', examenes: {}, laboratorioLeido: true },
            laboratorioIso: null,
            resultados: {},
            tratamiento: [],
            ordenables: { HDL: { codigo: '903815', nombre: 'COLESTEROL DE ALTA DENSIDAD' } },
        };
        const conFicha = (atencion: object | null) =>
            render(
                <AtencionClient
                    citaId="c1"
                    datos={datos({ atencion }) as never}
                    conHistoria
                    antecedentes={{ success: true, datos: { alergias: [], examenes: [], revisadas: 1, cronico: ficha, alDiaDesde: null } }}
                />,
            );

        it('avisa al abrir y sugiere el control; al empezar se puede ordenar', () => {
            conFicha(null);
            expect(screen.getByRole('heading', { name: 'Paciente crónico' })).toBeInTheDocument();
            expect(screen.getByText(/elija «Control de crónicos»/)).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /que faltan/ })).toBeNull();
            fireEvent.click(screen.getByRole('button', { name: 'Consulta externa' }));
            expect(screen.getByText(/no la cuenta como control/)).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /Crónico: faltan 2 exámenes/ })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: 'Ordenar los 2 que faltan' }));
            expect(within(screen.getByRole('group', { name: 'Examen 1' })).getByDisplayValue(/COLESTEROL DE ALTA DENSIDAD/)).toBeInTheDocument();
            expect(screen.getByRole('group', { name: 'Examen 2' })).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Crónico: falta/ })).toBeNull();
        });

        it('al terminar con exámenes sin ordenar pregunta, y no impide', async () => {
            guardar.mockResolvedValue({ success: true, datos: { revision: 5, guardadaIso: '2026-12-22T15:00:00.000Z' } });
            terminar.mockResolvedValue({ success: true, datos: { revision: 6, terminadaIso: '2026-12-22T15:01:00.000Z' } });
            conFicha(guardada(completa()));
            const responder = async (respuesta: string) => {
                await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Revisar y terminar' })));
                const ventana = within(screen.getByRole('dialog', { name: '¿Terminar con esto pendiente?' }));
                expect(ventana.getByText(/colesterol HDL, colesterol LDL/)).toBeInTheDocument();
                await act(async () => void fireEvent.click(ventana.getByRole('button', { name: respuesta })));
                expect(screen.queryByRole('dialog')).toBeNull();
            };
            await responder('Volver a la consulta');
            expect(terminar).not.toHaveBeenCalled();
            await responder('Terminar así');
            expect(terminar).toHaveBeenCalled();
        });
    });
});
