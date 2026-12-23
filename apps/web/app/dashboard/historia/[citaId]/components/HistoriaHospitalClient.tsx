'use client';

import { useRef, useState } from 'react';
import { nombreTipoHistoria, type HistoriaClinicaHis } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import { abrirHistoriaDelHospitalAction, type HistoriasDeLaCita } from '@/app/actions/historia-hospital';
import HistoriaCompleta from './HistoriaCompleta';

/** La lista de historias del hospital a la izquierda y la que se abre a la derecha. */
export default function HistoriaHospitalClient({
    citaId,
    datos,
    antecedentes,
}: {
    citaId: string;
    datos: HistoriasDeLaCita;
    antecedentes?: React.ReactNode;
}) {
    const [elegida, setElegida] = useState<string | null>(null);
    const [abierta, setAbierta] = useState<{ id: string; historia: HistoriaClinicaHis } | null>(null);
    const [error, setError] = useState<string | null>(null);
    // La última que se pidió: si el médico abre otra antes de que llegue, gana la nueva.
    const pedida = useRef<string | null>(null);

    const abrir = async (id: string) => {
        pedida.current = id;
        setElegida(id);
        setAbierta(null);
        setError(null);
        const r = await abrirHistoriaDelHospitalAction(citaId, id).catch(() => ({
            success: false as const,
            error: 'No se pudo abrir la historia. Intente de nuevo.',
        }));
        if (pedida.current !== id) return;
        if (r.success) setAbierta({ id, historia: r.datos });
        else setError(r.error);
    };

    const sinLeer = datos.alDiaDesde === null;
    return (
        <>
            <header>
                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Historia del hospital</h1>
                <p className="mt-1 text-zinc-700 dark:text-zinc-200">
                    {datos.paciente.nombre} · Documento {datos.paciente.documento}
                </p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    Solo lectura: es lo que está grabado en el sistema del hospital.{' '}
                    {datos.alDiaDesde
                        ? `Leída por última vez el ${formatAppointmentShort(datos.alDiaDesde)}.`
                        : 'Todavía no se ha terminado de leer: puede faltar parte.'}
                </p>
                {!datos.encendida && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        La lectura del hospital está apagada: aquí no aparece lo más reciente.
                    </p>
                )}
            </header>

            {datos.historias.length > 0 && antecedentes}
            {datos.historias.length === 0 ? (
                <p className="rounded-lg border border-zinc-200 p-6 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                    {sinLeer
                        ? 'AgenIA todavía no ha traído la historia de este paciente. Vuelva a entrar en unos minutos; mientras tanto, consúltela en el sistema del hospital.'
                        : 'El hospital no tiene historias registradas con este documento.'}
                </p>
            ) : (
                <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
                    <nav aria-label="Historias del paciente" className="lg:max-h-[80vh] lg:overflow-y-auto">
                        <ul className="space-y-2">
                            {datos.historias.map((h) => (
                                <li key={h.id}>
                                    <button
                                        type="button"
                                        onClick={() => abrir(h.id)}
                                        aria-current={elegida === h.id}
                                        className={`w-full rounded-lg border p-3 text-left text-sm transition-colors ${
                                            elegida === h.id
                                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                                                : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800'
                                        }`}
                                    >
                                        <span className="block font-semibold text-zinc-900 dark:text-white">
                                            {formatDateShort(h.attendedAt)} · {nombreTipoHistoria(h.kind)}
                                        </span>
                                        <span className="block text-zinc-600 dark:text-zinc-300">
                                            {h.serviceName ?? 'Servicio sin nombre'}
                                        </span>
                                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                                            {h.doctorName ?? 'Profesional sin nombre'} · N.º {h.hisKey}
                                            {h.parentKey ? ` · de la N.º ${h.parentKey}` : ''}
                                            {h.version > 1 ? ' · corregida en el hospital' : ''}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <section aria-live="polite" className="min-w-0">
                        {error ? (
                            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                                {error}
                            </p>
                        ) : abierta ? (
                            <HistoriaCompleta key={abierta.id} historia={abierta.historia} />
                        ) : (
                            <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-sm text-zinc-500 dark:border-zinc-700">
                                {elegida ? 'Abriendo…' : 'Elija una historia para verla completa.'}
                            </p>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}
