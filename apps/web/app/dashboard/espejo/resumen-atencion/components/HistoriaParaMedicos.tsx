'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { formatAppointmentShort } from '@/lib/date';
import { cambiarHistoriaHospitalAction, type EstadoHistoriaHospital } from '@/app/actions/historia-hospital';

/** El interruptor de la historia del hospital para el médico de la cita (docs/PLAN_ATENCION_MEDICA.md, Fase 1). */
export default function HistoriaParaMedicos({ estado }: { estado: EstadoHistoriaHospital }) {
    const router = useRouter();
    const [guardando, startGuardando] = useTransition();
    const [error, setError] = useState<string | null>(null);

    const cambiar = () => {
        setError(null);
        startGuardando(async () => {
            const r = await cambiarHistoriaHospitalAction(!estado.encendida);
            if (r.success) router.refresh();
            else setError(r.error);
        });
    };

    return (
        <section className="mt-8 rounded-xl border border-zinc-200 p-5 dark:border-zinc-700">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Historia clínica para los médicos</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                Trae la historia completa de los pacientes con cita en AgenIA entre ayer y los próximos tres días. Solo la
                ve el médico de la cita, hasta 30 días después de ella; cada consulta queda en la Actividad de usuarios. No
                escribe nada en el hospital y no depende de los interruptores del resumen.
            </p>
            <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
                <strong>{estado.encendida ? 'Encendida' : 'Apagada'}</strong> · {estado.historias} historias guardadas de{' '}
                {estado.pacientesAlDia} pacientes leídos
                {estado.ultimaLecturaIso && ` · última lectura ${formatAppointmentShort(estado.ultimaLecturaIso)}`}
            </p>
            {error && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                    {error}
                </p>
            )}
            <button
                type="button"
                onClick={cambiar}
                disabled={guardando}
                className="mt-4 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
                {guardando ? 'Guardando…' : estado.encendida ? 'Apagar la historia para médicos' : 'Encender la historia para médicos'}
            </button>
        </section>
    );
}
