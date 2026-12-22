import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { getPanelResumenAtencionAction } from '@/app/actions/resumen-atencion';
import { getEstadoHistoriaHospitalAction } from '@/app/actions/historia-hospital';
import ResumenAtencionClient from './components/ResumenAtencionClient';
import HistoriaParaMedicos from './components/HistoriaParaMedicos';

/**
 * Resumen de la atención — interruptores (docs/PLAN_RESUMEN_ATENCION.md §3.11).
 * EXCLUSIVO del driver cnt-sanvicente-anserma y solo ORG_ADMIN: la acción lo
 * comprueba y, si no cumple, esta ruta no existe para quien entra.
 *
 * Fase 1: solo se enciende la LECTURA (en sombra). Nada se le envía a nadie.
 */
export default async function ResumenAtencionPage() {
    const session = await getSession();
    if (!session) redirect('/login');
    if (session.role !== 'ORG_ADMIN') redirect('/dashboard');

    const [res, historia] = await Promise.all([getPanelResumenAtencionAction(), getEstadoHistoriaHospitalAction()]);
    if (!res.success) redirect('/dashboard/espejo');

    return (
        <div className="p-6 md:p-8 max-w-5xl mx-auto w-full">
            <ResumenAtencionClient panel={res.panel} />
            {historia && <HistoriaParaMedicos estado={historia} />}
        </div>
    );
}
