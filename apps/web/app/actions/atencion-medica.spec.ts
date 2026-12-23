/**
 * @jest-environment node
 */
jest.mock('@/lib/prisma', () => ({
    prisma: {
        hospitalMirrorConfig: { findUnique: jest.fn(), update: jest.fn() },
        doctorProfile: { findFirst: jest.fn() },
    },
}));
jest.mock('@/lib/session', () => ({ getSession: jest.fn() }));
jest.mock('@/lib/actividad/registrar', () => ({ registrarActividad: jest.fn(async () => undefined) }));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn(async () => ({ get: () => ({ value: 'jwt-de-prueba' }) })) }));

import { contenidoNuevo } from '@agenia/shared';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { registrarActividad } from '@/lib/actividad/registrar';
import {
    buscarCatalogoClinicoAction,
    cambiarAsistenteIaAction,
    cambiarMedicoEnEnsayoAction,
    guardarAtencionAction,
    terminarAtencionAction,
    verAtencionAction,
} from './atencion-medica';

/** La atención en ensayo (docs/PLAN_ATENCION_MEDICA.md, Fase 2): el médico pasa por la API; el administrador solo elige médicos. */
const CITA = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';
const mockSession = getSession as jest.Mock;
const mockEspejo = prisma.hospitalMirrorConfig.findUnique as jest.Mock;
const mockUpdate = prisma.hospitalMirrorConfig.update as jest.Mock;
const mockMedico = prisma.doctorProfile.findFirst as jest.Mock;
const responde = (status: number, body: unknown) => ({ status, ok: status < 300, json: async () => body });

describe('atención en ensayo', () => {
    const realFetch = global.fetch;
    const fetchMock = jest.fn();
    beforeEach(() => {
        jest.clearAllMocks();
        global.fetch = fetchMock as unknown as typeof fetch;
        mockSession.mockResolvedValue({ userId: 'u-1', role: 'DOCTOR', organizationId: 'org-1' });
    });
    afterAll(() => {
        global.fetch = realFetch;
    });

    it('solo el médico, y solo con un id de cita bien formado', async () => {
        mockSession.mockResolvedValue({ userId: 'u', role: 'ORG_ADMIN', organizationId: 'org-1' });
        expect((await verAtencionAction(CITA)).success).toBe(false);
        mockSession.mockResolvedValue({ userId: 'u-1', role: 'DOCTOR', organizationId: 'org-1' });
        expect((await verAtencionAction('../../otra')).success).toBe(false);
        expect((await buscarCatalogoClinicoAction('../x' as never, 'a')).success).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('guardar lleva la sesión del médico; un 409 llega como conflicto y un 422 con lo que falta', async () => {
        fetchMock.mockResolvedValueOnce(responde(409, { message: 'Cambió.' }));
        const cuerpo = { plantilla: 870, revision: 1, contenido: contenidoNuevo({ sexo: 'F', fechaNacimiento: null }) };
        expect(await guardarAtencionAction(CITA, cuerpo)).toEqual({ success: false, conflicto: true, error: 'Cambió.' });
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toMatch(new RegExp(`/clinical-attention/appointments/${CITA}$`));
        expect(init).toMatchObject({ method: 'PUT', headers: { Cookie: 'auth_token=jwt-de-prueba' } });

        const errores = [{ donde: 'paciente', texto: 'Falta el sexo del paciente.' }];
        fetchMock.mockResolvedValueOnce(responde(422, { message: 'x', errores, avisos: [] }));
        expect(await terminarAtencionAction(CITA, 2)).toMatchObject({ success: false, revision: { errores } });
    });

    it('el administrador agrega un médico sin sacar a los demás, y queda anotado', async () => {
        mockSession.mockResolvedValue({ userId: 'adm', role: 'ORG_ADMIN', organizationId: 'org-1' });
        mockEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true, atencionMedica: { medicosEnsayo: ['a'] } });
        mockMedico.mockResolvedValue({ fullName: 'DRA. PRUEBA' });
        expect(await cambiarMedicoEnEnsayoAction('b', true)).toEqual({ success: true });
        expect(mockUpdate.mock.calls[0][0].data).toEqual({ atencionMedica: { medicosEnsayo: ['a', 'b'] } });
        expect(registrarActividad).toHaveBeenCalledWith(expect.objectContaining({ action: 'CLINICAL_ATTENTION_CONFIG_CHANGED' }));
        await cambiarMedicoEnEnsayoAction('a', false);
        expect(mockUpdate.mock.calls[1][0].data).toEqual({ atencionMedica: { medicosEnsayo: [] } });
    });

    it('el asistente de IA y la lista de médicos no se borran entre sí', async () => {
        mockSession.mockResolvedValue({ userId: 'adm', role: 'ORG_ADMIN', organizationId: 'org-1' });
        const con = (atencionMedica: object) => mockEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true, atencionMedica });
        con({ medicosEnsayo: ['a'] });
        expect(await cambiarAsistenteIaAction(true)).toEqual({ success: true });
        expect(mockUpdate.mock.calls[0][0].data).toEqual({ atencionMedica: { medicosEnsayo: ['a'], asistenteIa: true } });
        con({ medicosEnsayo: ['a'], asistenteIa: true });
        mockMedico.mockResolvedValue({ fullName: 'DRA. PRUEBA' });
        await cambiarMedicoEnEnsayoAction('b', true);
        expect(mockUpdate.mock.calls[1][0].data).toEqual({ atencionMedica: { medicosEnsayo: ['a', 'b'], asistenteIa: true } });
        await cambiarAsistenteIaAction(false);
        expect(mockUpdate.mock.calls[2][0].data).toEqual({ atencionMedica: { medicosEnsayo: ['a'] } });
        // El médico no se lo enciende solo.
        mockSession.mockResolvedValue({ userId: 'u', role: 'DOCTOR', organizationId: 'org-1' });
        expect((await cambiarAsistenteIaAction(true)).success).toBe(false);
    });

    it('un médico de otra clínica no entra, ni lo cambia otro rol', async () => {
        mockEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true });
        expect((await cambiarMedicoEnEnsayoAction('b', true)).success).toBe(false);
        mockSession.mockResolvedValue({ userId: 'adm', role: 'ORG_ADMIN', organizationId: 'org-1' });
        mockMedico.mockResolvedValue(null);
        expect((await cambiarMedicoEnEnsayoAction('b', true)).success).toBe(false);
        expect(mockUpdate).not.toHaveBeenCalled();
    });
});
