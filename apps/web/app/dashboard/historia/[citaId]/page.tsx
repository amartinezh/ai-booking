import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { antecedentesDeLaCitaAction, listarHistoriasDeLaCitaAction } from '@/app/actions/historia-hospital';
import { revisarCronico } from '@agenia/shared';
import { VolverALaAgenda } from '../../components/medico/piezas';
import Antecedentes from './components/Antecedentes';
import AvisoCronico from './components/AvisoCronico';
import HistoriaHospitalClient from './components/HistoriaHospitalClient';

/**
 * La historia clínica del hospital de un paciente, para el médico de la cita
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 1). Solo lectura. La API comprueba que la
 * cita sea suya; aquí solo se frena a los demás roles.
 */
export default async function HistoriaHospitalPage({ params }: { params: Promise<{ citaId: string }> }) {
    const session = await getSession();
    if (!session) redirect('/login');
    if (session.role !== 'DOCTOR') redirect('/dashboard');

    const { citaId } = await params;
    const [res, antecedentes] = await Promise.all([listarHistoriasDeLaCitaAction(citaId), antecedentesDeLaCitaAction(citaId)]);
    const cronico = antecedentes.success ? antecedentes.datos.cronico : null;
    return (
        <div className="mx-auto w-full max-w-7xl space-y-4">
            <VolverALaAgenda />
            {res.success ? (
                <HistoriaHospitalClient
                    citaId={citaId}
                    datos={res.datos}
                    antecedentes={
                        <>
                            {antecedentes.success && <AvisoCronico ficha={cronico} alerta={cronico && revisarCronico(cronico, null)} />}
                            <Antecedentes res={antecedentes} />
                        </>
                    }
                />
            ) : (
                <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-300">
                    {res.error}
                </p>
            )}
        </div>
    );
}
