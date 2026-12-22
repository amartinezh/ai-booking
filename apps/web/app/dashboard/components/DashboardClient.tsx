'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Bell, Loader2 } from 'lucide-react';
import {
    cancelAppointmentAndFreeSlot,
    updateAttendance,
    sendManualReminder,
} from '@/app/actions/dashboard';
import ClinicalRecordDrawer from './ClinicalRecordDrawer';
import { formatDateShort, formatTimeOnly, formatAppointmentShort } from '@/lib/date';
import { canalDelRecordatorio } from '@/lib/canal-recordatorio';
import type { CitaInicio } from '@/lib/dashboard/citas-inicio';

/** Solo los campos que usa esta pantalla (lib/dashboard/citas-inicio.ts). */
type DashboardAppointment = CitaInicio;

/**
 * Estado principal de la cita. Una cita vigente que ya tiene desenlace de
 * asistencia se muestra por ese desenlace («ATENDIDA» / «NO ASISTIÓ») y no como
 * «SCHEDULED»: era lo que el personal no veía cuando el hospital la marcaba.
 */
function estadoDeLaCita(apt: { status: string; attendanceStatus: string }) {
    if (apt.status === 'CANCELLED') {
        return { texto: 'CANCELADA', clase: 'bg-zinc-50 text-zinc-600 border-zinc-200' };
    }
    if (apt.status === 'SCHEDULED' && apt.attendanceStatus === 'ATTENDED') {
        return { texto: 'ATENDIDA', clase: 'bg-emerald-600 text-white border-emerald-700' };
    }
    if (apt.status === 'SCHEDULED' && apt.attendanceStatus === 'NO_SHOW') {
        return { texto: 'NO ASISTIÓ', clase: 'bg-red-50 text-red-700 border-red-200' };
    }
    if (apt.status === 'SCHEDULED') {
        return { texto: apt.status, clase: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    return { texto: apt.status, clase: 'bg-zinc-50 text-zinc-600 border-zinc-200' };
}

const ASISTENCIA_DEL_HOSPITAL: Record<string, { texto: string; clase: string }> = {
    ATTENDED: { texto: '✅ Atendida', clase: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
    NO_SHOW: { texto: '❌ No asistió', clase: 'bg-red-100 text-red-800 border-red-300' },
    PENDING: { texto: 'En espera', clase: 'bg-amber-50 text-amber-600 border-amber-200' },
};

export default function DashboardClient({
    appointments,
    epsList,
    doctorsList,
    role,
    desdeHoy = false,
    hayMas = false,
    tope,
    historiaDelHospital = false,
    atencionEnsayo = false,
}: {
    appointments: DashboardAppointment[],
    epsList: { id: string; name: string }[],
    doctorsList: { id: string; fullName: string }[],
    role: string,
    /** Sin fecha inicial elegida: la tabla arranca hoy. */
    desdeHoy?: boolean,
    /** Quedaron citas por fuera del tope de filas. */
    hayMas?: boolean,
    tope?: number,
    /** El médico puede abrir la historia que trae el hospital (docs/PLAN_ATENCION_MEDICA.md). */
    historiaDelHospital?: boolean,
    /** El médico está en el ensayo de la atención en AgenIA (Fase 2 del mismo plan). */
    atencionEnsayo?: boolean,
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [loadingId, setLoadingId] = useState<string | null>(null);

    const handleFilterChange = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams);
        if (value && value !== 'all') {
            params.set(key, value);
        } else {
            params.delete(key);
        }
        router.replace(`/dashboard?${params.toString()}`);
    };

    const handleCancelAndFree = async (appointmentId: string, slotId: string) => {
        if (!confirm('¿Seguro de cancelar la cita? Esto liberará el turno de nuevo al mercado para que otro paciente pueda reservarlo vía WhatsApp o Portal.')) return;
        setLoadingId(appointmentId);
        const res = await cancelAppointmentAndFreeSlot(appointmentId, slotId);
        if (!res.success) alert(res.error);
        setLoadingId(null);
    }

    const handleAttendance = async (appointmentId: string, status: string) => {
        setLoadingId(appointmentId);
        const res = await updateAttendance(appointmentId, status);
        if (!res.success) alert(res.error);
        setLoadingId(null);
    };

    // ── Recordatorio MANUAL (por WhatsApp o por Telegram) ─────────────────
    // Estado local que guarda el último `reminderSentAt` por appointment
    // para que la UI reaccione inmediatamente sin esperar el revalidate.
    const [reminderLoadingId, setReminderLoadingId] = useState<string | null>(null);
    const [localReminderSentAt, setLocalReminderSentAt] = useState<Record<string, string>>({});

    const handleManualReminder = async (appointmentId: string, canal: string) => {
        setReminderLoadingId(appointmentId);
        const toastId = toast.loading(`Enviando recordatorio por ${canal}...`);
        try {
            const res = await sendManualReminder(appointmentId);
            if (res.success) {
                if (res.reminderSentAt) {
                    setLocalReminderSentAt(prev => ({
                        ...prev,
                        [appointmentId]: res.reminderSentAt as string,
                    }));
                }
                toast.success('Recordatorio manual enviado con éxito', { id: toastId });
            } else {
                toast.error(res.error ?? 'No se pudo enviar el recordatorio.', { id: toastId });
            }
        } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Error inesperado al enviar el recordatorio.', { id: toastId });
        } finally {
            setReminderLoadingId(null);
        }
    };

    const [ehrAppointment, setEhrAppointment] = useState<DashboardAppointment | null>(null);

    return (
        <>
            {ehrAppointment && (
                <ClinicalRecordDrawer
                    appointment={ehrAppointment}
                    onClose={() => setEhrAppointment(null)}
                />
            )}

            <div className="mb-6 flex flex-col md:flex-row gap-4 items-center bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
                <div className="flex items-center gap-2 w-full md:w-auto">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-zinc-500">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
                    </svg>
                    <span className="font-semibold text-sm text-zinc-700 dark:text-zinc-300">Filtros Activos:</span>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                    <input 
                        type="date"
                        title="Fecha Inicial"
                        onChange={(e) => handleFilterChange('startDate', e.target.value)}
                        defaultValue={searchParams.get('startDate') || ''}
                        className="w-full md:w-36 rounded-lg border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm py-2 px-3 focus:ring-indigo-500"
                    />
                    <span className="text-zinc-400 text-sm">-</span>
                    <input 
                        type="date"
                        title="Fecha Final"
                        onChange={(e) => handleFilterChange('endDate', e.target.value)}
                        defaultValue={searchParams.get('endDate') || ''}
                        className="w-full md:w-36 rounded-lg border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm py-2 px-3 focus:ring-indigo-500"
                    />
                </div>

                {role !== 'DOCTOR' && role !== 'PATIENT' && (
                    <select
                        onChange={(e) => handleFilterChange('doctor', e.target.value)}
                        defaultValue={searchParams.get('doctor') || 'all'}
                        className="w-full md:w-64 rounded-lg border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm py-2 px-3 focus:ring-indigo-500"
                    >
                        <option value="all">👨‍⚕️ Todos los Médicos</option>
                        {doctorsList.map(d => <option key={d.id} value={d.id}>Dr/a. {d.fullName}</option>)}
                    </select>
                )}

                {role !== 'PATIENT' && (
                    <select
                        onChange={(e) => handleFilterChange('eps', e.target.value)}
                        defaultValue={searchParams.get('eps') || 'all'}
                        className="w-full md:w-64 rounded-lg border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm py-2 px-3 focus:ring-indigo-500"
                    >
                        <option value="all">🏦 Todas las EPS (Convenios)</option>
                        {epsList.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </select>
                )}
            </div>

            {(desdeHoy || hayMas) && (
                <div className="mb-4 space-y-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {desdeHoy && (
                        <p>📅 Se muestran las citas desde hoy. Para ver las anteriores, elija una fecha inicial.</p>
                    )}
                    {hayMas && (
                        <p role="status" className="font-semibold text-amber-700 dark:text-amber-400">
                            Se muestran las primeras {tope} citas. Para ver las demás, acote con las fechas, el médico o la EPS.
                        </p>
                    )}
                </div>
            )}

            <div className="bg-white dark:bg-zinc-900 shadow-xl shadow-zinc-200/50 dark:shadow-black/20 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                        <thead className="bg-zinc-50/50 dark:bg-zinc-800/20">
                            <tr>
                                <th className="px-6 py-4 text-left text-xs font-bold text-zinc-500 uppercase">Horario Slot</th>
                                <th className="px-6 py-4 text-left text-xs font-bold text-zinc-500 uppercase">Estudio/EPS</th>
                                {role !== 'PATIENT' && <th className="px-6 py-4 text-left text-xs font-bold text-zinc-500 uppercase">Paciente</th>}
                                {role !== 'DOCTOR' && <th className="px-6 py-4 text-left text-xs font-bold text-zinc-500 uppercase">Médico</th>}
                                <th className="px-6 py-4 text-center text-xs font-bold text-zinc-500 uppercase">Estado y Asistencia</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-zinc-500 uppercase">Acción</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-zinc-900 divide-y divide-zinc-200 dark:divide-zinc-800">
                            {appointments.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-zinc-500">
                                        <span className="text-4xl mb-3 block">📭</span>
                                        No se encontraron citas bajo esos filtros.
                                    </td>
                                </tr>
                            ) : (
                                appointments.map((apt) => (
                                    <tr key={apt.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors">
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="font-semibold text-zinc-900 dark:text-white">
                                                {formatDateShort(apt.scheduleSlot.startTime)}
                                            </div>
                                            <div className="text-sm font-medium text-blue-600 dark:text-blue-400">
                                                {formatTimeOnly(apt.scheduleSlot.startTime)} - {formatTimeOnly(apt.scheduleSlot.endTime)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap">
                                            <div className="mb-1">
                                                <span className="px-3 py-1 inline-flex text-xs font-bold rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-800">
                                                    {apt.scheduleSlot.service.name}
                                                </span>
                                            </div>
                                            {apt.eps && (
                                                <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                                    EPS: {apt.eps.name}
                                                </span>
                                            )}
                                        </td>

                                        {role !== 'PATIENT' && (
                                            <td className="px-6 py-5 whitespace-nowrap">
                                                <div className="text-sm font-bold text-zinc-900 dark:text-white">{apt.patient.fullName}</div>
                                                <div className="text-xs text-zinc-500">DNI: {apt.patient.cedula}</div>
                                            </td>
                                        )}

                                        {role !== 'DOCTOR' && (
                                            <td className="px-6 py-5 whitespace-nowrap">
                                                <div className="text-sm font-bold text-zinc-900 dark:text-white">Dr. {apt.scheduleSlot.doctor.fullName}</div>
                                            </td>
                                        )}

                                        <td className="px-6 py-5 whitespace-nowrap text-center">
                                            <div className="mb-2">
                                                <span className={`px-4 py-1.5 inline-flex text-xs font-bold rounded-full border ${estadoDeLaCita(apt).clase}`}>
                                                    {estadoDeLaCita(apt).texto}
                                                </span>
                                                {apt.origin === 'WHATSAPP' && apt.status === 'SCHEDULED' && <div className="mt-1 ml-1 text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-full inline-block border border-indigo-200">🤖 AI Bot</div>}
                                                {apt.origin === 'TELEGRAM' && apt.status === 'SCHEDULED' && <div className="mt-1 ml-1 text-[10px] bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded-full inline-block border border-sky-200">✈️ Bot Telegram</div>}
                                                {apt.origin === 'MANUAL' && apt.status === 'SCHEDULED' && <div className="mt-1 ml-1 text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded-full inline-block border border-blue-200">👤 Manual</div>}
                                                {apt.origin === 'MIRROR' && <div className="mt-1 ml-1 text-[10px] bg-teal-50 text-teal-700 px-1.5 py-0.5 rounded-full inline-block border border-teal-200" title="Agendada en el sistema del hospital">🏥 Hospital</div>}
                                            </div>

                                            {/* ASISTENCIA REGISTRADA POR EL HOSPITAL: solo lectura. Es el
                                                registro clínico del HIS; AgenIA la refleja, no la edita. */}
                                            {apt.status === 'SCHEDULED' && role !== 'PATIENT' && apt.origin === 'MIRROR' && (
                                                <div className="mt-2 flex flex-col items-center gap-0.5">
                                                    <span
                                                        className={`text-xs font-semibold px-2 py-1 rounded-md border ${(ASISTENCIA_DEL_HOSPITAL[apt.attendanceStatus] ?? ASISTENCIA_DEL_HOSPITAL.PENDING).clase}`}
                                                    >
                                                        {(ASISTENCIA_DEL_HOSPITAL[apt.attendanceStatus] ?? ASISTENCIA_DEL_HOSPITAL.PENDING).texto}
                                                    </span>
                                                    <span className="text-[10px] text-zinc-500">
                                                        {apt.attendanceStatus === 'PENDING'
                                                            ? 'La registra el hospital'
                                                            : 'Asistencia registrada por el hospital'}
                                                    </span>
                                                </div>
                                            )}

                                            {/* ATTENDANCE TOGGLE */}
                                            {apt.status === 'SCHEDULED' && role !== 'PATIENT' && apt.origin !== 'MIRROR' && (
                                                <div className="mt-2 inline-flex flex-col items-center">
                                                    <select 
                                                        value={apt.attendanceStatus} 
                                                        onChange={(e) => handleAttendance(apt.id, e.target.value)}
                                                        disabled={loadingId === apt.id}
                                                        className={`text-xs font-semibold px-2 py-1 rounded-md border ${
                                                            apt.attendanceStatus === 'ATTENDED' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                                                            apt.attendanceStatus === 'NO_SHOW' ? 'bg-red-100 text-red-800 border-red-300' :
                                                            'bg-amber-50 text-amber-600 border-amber-200'
                                                        }`}
                                                    >
                                                        <option value="PENDING">En Espera</option>
                                                        <option value="ATTENDED">✅ Asistió</option>
                                                        <option value="NO_SHOW">❌ Ausente</option>
                                                    </select>
                                                </div>
                                            )}
                                        </td>

                                        <td className="px-6 py-5 whitespace-nowrap text-right space-y-2">
                                            {atencionEnsayo && role === 'DOCTOR' && apt.status === 'SCHEDULED' && (
                                                <Link
                                                    href={`/dashboard/atencion/${apt.id}`}
                                                    prefetch={false}
                                                    className="block w-full text-center text-xs font-semibold px-3 py-1.5 rounded-md border border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 transition-colors dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200"
                                                >
                                                    Atender (ensayo)
                                                </Link>
                                            )}
                                            {historiaDelHospital && role === 'DOCTOR' && apt.status === 'SCHEDULED' && (
                                                <Link
                                                    href={`/dashboard/historia/${apt.id}`}
                                                    // Entrar queda anotado: no se precarga.
                                                    prefetch={false}
                                                    className="block w-full text-center text-xs font-semibold px-3 py-1.5 rounded-md border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-300"
                                                >
                                                    Historia del hospital
                                                </Link>
                                            )}
                                            {apt.status === 'SCHEDULED' && apt.attendanceStatus === 'ATTENDED' && role === 'DOCTOR' && (
                                                <>
                                                    {!apt.clinicalRecord && (
                                                        <button
                                                            onClick={() => setEhrAppointment(apt)}
                                                            className="w-full text-xs font-semibold px-3 py-1.5 rounded-md text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
                                                        >
                                                            ✅ Iniciar Historia
                                                        </button>
                                                    )}
                                                    {apt.clinicalRecord?.status === 'DRAFT' && (
                                                        <button
                                                            onClick={() => setEhrAppointment(apt)}
                                                            className="w-full text-xs font-semibold px-3 py-1.5 rounded-md text-white bg-amber-500 hover:bg-amber-600 transition-colors shadow-sm"
                                                        >
                                                            📝 Continuar Borrador
                                                        </button>
                                                    )}
                                                    {apt.clinicalRecord?.status === 'SIGNED' && (
                                                        <button
                                                            onClick={() => setEhrAppointment(apt)}
                                                            className="w-full text-xs font-semibold px-3 py-1.5 rounded-md text-white bg-slate-800 hover:bg-slate-900 transition-colors shadow-sm flex items-center justify-center gap-1"
                                                        >
                                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                                                            Ver Historia
                                                        </button>
                                                    )}
                                                </>
                                            )}

                                            {apt.status === 'SCHEDULED' && apt.attendanceStatus !== 'ATTENDED' && role !== 'PATIENT' && (() => {
                                                const reminderSentAt =
                                                    localReminderSentAt[apt.id] ?? apt.reminderSentAt ?? null;
                                                const alreadySent = Boolean(reminderSentAt);
                                                const isSending = reminderLoadingId === apt.id;
                                                // Por dónde saldrá DE VERDAD (la regla del envío, T4 de docs/PLAN_TELEGRAM.md).
                                                const canal = canalDelRecordatorio(apt.patient, apt.origin);
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleManualReminder(apt.id, canal)}
                                                        disabled={isSending}
                                                        title={
                                                            reminderSentAt
                                                                ? `Recordatorio enviado el ${formatAppointmentShort(reminderSentAt)}. Puedes reenviarlo si lo necesitas.`
                                                                : `Enviar recordatorio manual por ${canal}`
                                                        }
                                                        className={`w-full text-xs font-semibold px-3 py-1.5 rounded-md flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                                            alreadySent
                                                                ? 'border border-cyan-200 text-cyan-700 bg-cyan-50 hover:bg-cyan-100 dark:border-cyan-800/40 dark:bg-cyan-900/20 dark:text-cyan-300'
                                                                : 'border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-300'
                                                        }`}
                                                    >
                                                        {isSending ? (
                                                            <>
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                Enviando...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Bell className="w-3.5 h-3.5" />
                                                                {alreadySent ? 'Reenviar recordatorio' : `Recordar por ${canal}`}
                                                            </>
                                                        )}
                                                    </button>
                                                );
                                            })()}

                                            {apt.status === 'SCHEDULED' && apt.attendanceStatus !== 'ATTENDED' && (
                                                <button
                                                    onClick={() => handleCancelAndFree(apt.id, apt.scheduleSlotId)}
                                                    disabled={loadingId === apt.id}
                                                    className="w-full text-xs font-semibold px-3 py-1.5 rounded-md border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                                                >
                                                    Anular y Liberar
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
}
