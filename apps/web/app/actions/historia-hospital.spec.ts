/**
 * @jest-environment node
 */
jest.mock('@/lib/prisma', () => ({
    prisma: { hospitalMirrorConfig: { findUnique: jest.fn(), update: jest.fn() } },
}));
jest.mock('@/lib/session', () => ({ getSession: jest.fn() }));
jest.mock('@/lib/actividad/registrar', () => ({ registrarActividad: jest.fn(async () => undefined) }));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn(async () => ({ get: () => ({ value: 'jwt-de-prueba' }) })) }));

import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { registrarActividad } from '@/lib/actividad/registrar';
import {
    abrirHistoriaDelHospitalAction,
    antecedentesDeLaCitaAction,
    cambiarHistoriaHospitalAction,
    listarHistoriasDeLaCitaAction,
} from './historia-hospital';

/**
 * Historia del hospital (docs/PLAN_ATENCION_MEDICA.md, Fase 1): solo el médico la
 * pide, y solo el administrador del espejo de Anserma la enciende.
 */
const CITA = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';
const HISTORIA = '7f9619ff-8b86-d011-b42d-00cf4fc964ff';
const mockSession = getSession as jest.Mock;
const mockUpdate = prisma.hospitalMirrorConfig.update as jest.Mock;
const mockEspejo = prisma.hospitalMirrorConfig.findUnique as jest.Mock;

describe('historia del hospital', () => {
    const realFetch = global.fetch;
    const fetchMock = jest.fn();
    beforeEach(() => {
        jest.clearAllMocks();
        global.fetch = fetchMock as unknown as typeof fetch;
        mockEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true });
    });
    afterAll(() => {
        global.fetch = realFetch;
    });

    it('🔒 quien no es médico, o un id raro, no llega a la API', async () => {
        mockSession.mockResolvedValue({ role: 'ORG_ADMIN', organizationId: 'o', userId: 'u' });
        await expect(listarHistoriasDeLaCitaAction(CITA)).resolves.toMatchObject({ success: false });
        await expect(antecedentesDeLaCitaAction(CITA)).resolves.toMatchObject({ success: false });
        await expect(abrirHistoriaDelHospitalAction(CITA, HISTORIA)).resolves.toMatchObject({ success: false });
        mockSession.mockResolvedValue({ role: 'DOCTOR', organizationId: 'o', userId: 'u' });
        await expect(abrirHistoriaDelHospitalAction(CITA, '../x')).resolves.toMatchObject({ success: false });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('el médico la pide con su sesión; una cita ajena se explica', async () => {
        mockSession.mockResolvedValue({ role: 'DOCTOR', organizationId: 'o', userId: 'u' });
        fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ tipo: 'CON' }) });
        await expect(abrirHistoriaDelHospitalAction(CITA, HISTORIA)).resolves.toEqual({
            success: true,
            datos: { tipo: 'CON' },
        });
        const [url, opciones] = fetchMock.mock.calls[0];
        expect(url).toMatch(new RegExp(`/clinical-history/appointments/${CITA}/records/${HISTORIA}$`));
        expect(opciones.headers).toEqual({ Cookie: 'auth_token=jwt-de-prueba' });

        fetchMock.mockResolvedValue({ ok: false, status: 404 });
        await expect(listarHistoriasDeLaCitaAction(CITA)).resolves.toMatchObject({
            success: false,
            error: expect.stringContaining('no es suya'),
        });
    });

    it('la enciende solo el administrador del espejo de Anserma, y queda en la actividad', async () => {
        mockSession.mockResolvedValue({ role: 'DOCTOR', organizationId: 'o', userId: 'u' });
        await expect(cambiarHistoriaHospitalAction(true)).resolves.toMatchObject({ success: false });
        mockSession.mockResolvedValue({ role: 'ORG_ADMIN', organizationId: 'o', userId: 'u' });
        mockEspejo.mockResolvedValue({ driverKey: 'otro', enabled: true });
        await expect(cambiarHistoriaHospitalAction(true)).resolves.toMatchObject({ success: false });
        expect(mockUpdate).not.toHaveBeenCalled();

        mockEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true });
        await expect(cambiarHistoriaHospitalAction(true)).resolves.toEqual({ success: true });
        expect(mockUpdate).toHaveBeenCalledWith({
            where: { organizationId: 'o' },
            data: { historiaClinica: { leerDelHospital: true } },
        });
        expect((registrarActividad as jest.Mock).mock.calls[0][0]).toMatchObject({
            action: 'CLINICAL_HISTORY_CONFIG_CHANGED',
            organizationId: 'o',
        });
    });
});
