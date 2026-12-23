/**
 * @jest-environment node
 */
jest.mock('@/lib/prisma', () => ({ prisma: { hospitalMirrorConfig: { findUnique: jest.fn() } } }));
jest.mock('@/lib/session', () => ({ getSession: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn(async () => ({ get: () => ({ value: 'jwt-de-prueba' }) })) }));

import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import {
    anotarDescargaCronicosAction,
    borrarListadoCronicosAction,
    cambiarExamenesCronicosAction,
    cargarListadoCronicosAction,
    listadosCronicosAction,
    seguimientoCronicosAction,
} from './cronicos';

/** Seguimiento de crónicos (docs/PLAN_CRONICOS.md): solo el administrador del espejo de Anserma. */
const ID = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';
const mSesion = getSession as jest.Mock;
const mEspejo = prisma.hospitalMirrorConfig.findUnique as jest.Mock;

describe('seguimiento de crónicos', () => {
    const realFetch = global.fetch;
    const fetchMock = jest.fn();
    beforeEach(() => {
        jest.clearAllMocks();
        global.fetch = fetchMock as unknown as typeof fetch;
        mSesion.mockResolvedValue({ role: 'ORG_ADMIN', organizationId: 'o', userId: 'u' });
        mEspejo.mockResolvedValue({ driverKey: 'cnt-sanvicente-anserma', enabled: true });
        fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });
    });
    afterAll(() => {
        global.fetch = realFetch;
    });

    const todas = () => [
        listadosCronicosAction(),
        cargarListadoCronicosAction('Nueva EPS', []),
        seguimientoCronicosAction(ID),
        cambiarExamenesCronicosAction(ID, ['HDL']),
        anotarDescargaCronicosAction(ID, 1),
        borrarListadoCronicosAction(ID),
    ];

    it.each(['BOOKING_AGENT', 'DOCTOR', 'GENERAL_OBSERVER', 'PATIENT'])('🔒 %s no llega a la API', async (role) => {
        mSesion.mockResolvedValue({ role, organizationId: 'o', userId: 'u' });
        for (const r of await Promise.all(todas())) expect(r.success).toBe(false);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('🔒 sin sesión, con el espejo apagado o con otro driver, tampoco', async () => {
        mSesion.mockResolvedValueOnce(null);
        expect((await listadosCronicosAction()).success).toBe(false);
        for (const e of [null, { driverKey: 'cnt-sanvicente-anserma', enabled: false }, { driverKey: 'otro', enabled: true }]) {
            mEspejo.mockResolvedValueOnce(e);
            expect((await listadosCronicosAction()).success).toBe(false);
        }
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('🔒 un id raro no llega a la API', async () => {
        await expect(seguimientoCronicosAction('../users')).resolves.toMatchObject({ success: false });
        await expect(borrarListadoCronicosAction('x')).resolves.toMatchObject({ success: false });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('va con la sesión de quien la pide', async () => {
        await cambiarExamenesCronicosAction(ID, ['HDL']);
        const [url, o] = fetchMock.mock.calls[0];
        expect(url).toMatch(new RegExp(`/chronic-followup/lists/${ID}$`));
        expect(o).toMatchObject({
            method: 'PATCH',
            body: '{"examenes":["HDL"]}',
            headers: { Cookie: 'auth_token=jwt-de-prueba' },
        });
    });

    it('cada falla se explica', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ message: 'Elija al menos un examen.' }) });
        await expect(cambiarExamenesCronicosAction(ID, [])).resolves.toEqual({ success: false, error: 'Elija al menos un examen.' });
        fetchMock.mockResolvedValueOnce({ ok: false, status: 413 });
        await expect(cargarListadoCronicosAction('x', [])).resolves.toMatchObject({ error: expect.stringContaining('grande') });
        fetchMock.mockRejectedValueOnce(new Error('caída'));
        await expect(listadosCronicosAction()).resolves.toMatchObject({ error: expect.stringContaining('contactar') });
    });
});
