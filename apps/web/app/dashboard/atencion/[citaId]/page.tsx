import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { verAtencionAction } from '@/app/actions/atencion-medica';
import { antecedentesDeLaCitaAction } from '@/app/actions/historia-hospital';
import { historiaDelHospitalEncendida } from '@/lib/historia-hospital/acceso';
import AtencionClient from './components/AtencionClient';

/**
 * La atención que escribe el médico, en MODO ENSAYO (docs/PLAN_ATENCION_MEDICA.md,
 * Fase 2). La API comprueba que esté en el ensayo y que la cita sea suya.
 */
export default async function AtencionPage({ params }: { params: Promise<{ citaId: string }> }) {
    const session = await getSession();
    if (!session) redirect('/login');
    if (session.role !== 'DOCTOR') redirect('/dashboard');

    const { citaId } = await params;
    const [res, conHistoria] = await Promise.all([
        verAtencionAction(citaId),
        historiaDelHospitalEncendida(session.organizationId),
    ]);
    const antecedentes = res.success && conHistoria ? await antecedentesDeLaCitaAction(citaId) : null;
    return (
        // Con el asistente, el panel queda fijo a la derecha: el formulario le deja el sitio.
        <div className={`mx-auto w-full space-y-4 ${res.success && res.datos.asistenteIa ? 'max-w-5xl xl:mx-0 xl:max-w-none xl:pr-[23rem]' : 'max-w-5xl'}`}>
            <Link href="/dashboard" className="text-sm font-medium text-blue-700 hover:underline dark:text-blue-300">
                ← Volver a mis citas
            </Link>
            {res.success ? (
                <AtencionClient citaId={citaId} datos={res.datos} conHistoria={conHistoria} antecedentes={antecedentes} />
            ) : (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    {res.error}
                </p>
            )}
        </div>
    );
}
