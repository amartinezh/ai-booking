'use client';

import { useRef, useState } from 'react';
import { Baby, Bandage, BookOpen, FileHeart, FolderOpen, IdCard, LockKeyhole, NotebookPen, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { nombreTipoHistoria, type HistoriaClinicaHis } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import { abrirHistoriaDelHospitalAction, type HistoriasDeLaCita } from '@/app/actions/historia-hospital';
import { iconoDeServicio } from '../../../components/medico/iconos';
import { Avatar, Cuadro, Dato, TARJETA, TONOS, nombreLegible, rotuloLegible } from '../../../components/medico/piezas';
import HistoriaCompleta from './HistoriaCompleta';

/** Las consultas llevan el icono de su servicio. */
const TIPOS: Record<string, LucideIcon> = { EVC: NotebookPen, NEN: NotebookPen, EVP: NotebookPen, PRC: Bandage, CPN: Baby, HPN: Baby };
const VACIO = `flex flex-col items-center gap-3 p-10 text-center text-sm text-zinc-700 ${TARJETA}`;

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
            <header className={`flex flex-wrap items-center gap-4 p-4 sm:p-5 ${TARJETA}`}>
                <Avatar grande nombre={datos.paciente.nombre} />
                <div className="min-w-0 flex-1 basis-72">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                        <FileHeart aria-hidden className="h-4 w-4" /> Historia del hospital
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{nombreLegible(datos.paciente.nombre)}</h1>
                    <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-zinc-700">
                        <Dato icono={IdCard} etiqueta="Documento">
                            {datos.paciente.documento}
                        </Dato>
                        <Dato icono={RefreshCw} etiqueta="Lectura">
                            {datos.alDiaDesde ? `Leída por última vez el ${formatAppointmentShort(datos.alDiaDesde)}` : 'Sin terminar de leer: puede faltar parte'}
                        </Dato>
                        <Dato icono={LockKeyhole} etiqueta="Permiso">
                            Solo lectura
                        </Dato>
                    </div>
                    {!datos.encendida && (
                        <p className="mt-2.5 flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-950">
                            <TriangleAlert aria-hidden className="h-4 w-4 shrink-0" /> La lectura del hospital está apagada: aquí no aparece lo más reciente.
                        </p>
                    )}
                </div>
            </header>

            {datos.historias.length > 0 && antecedentes}
            {datos.historias.length === 0 ? (
                <p className={VACIO}>
                    <FolderOpen aria-hidden className="h-10 w-10 text-zinc-400" />
                    {sinLeer
                        ? 'AgenIA todavía no ha traído la historia de este paciente. Vuelva a entrar en unos minutos; mientras tanto, consúltela en el sistema del hospital.'
                        : 'El hospital no tiene historias registradas con este documento.'}
                </p>
            ) : (
                <div className="grid items-start gap-4 lg:grid-cols-[21rem_1fr]">
                    <nav aria-label="Historias del paciente" className="p-px lg:max-h-[80vh] lg:overflow-y-auto">
                        <ul className="space-y-2">
                            {datos.historias.map((h) => {
                                const servicio = rotuloLegible(h.serviceName ?? 'Servicio sin nombre');
                                const aqui = elegida === h.id;
                                return (
                                    <li key={h.id}>
                                        <button
                                            type="button"
                                            onClick={() => abrir(h.id)}
                                            aria-current={aqui}
                                            className={`flex w-full items-start gap-3 p-3 text-left text-sm transition-shadow hover:shadow-md ${TARJETA} ${aqui ? 'ring-2! ring-blue-600!' : ''}`}
                                        >
                                            <Cuadro icono={TIPOS[h.kind] ?? iconoDeServicio(servicio)} className={aqui ? 'bg-blue-700 text-white' : TONOS.azul} />
                                            <span className="min-w-0 flex-1">
                                                <span className="block font-semibold text-zinc-900">
                                                    {formatDateShort(h.attendedAt)} · {nombreTipoHistoria(h.kind)}
                                                </span>
                                                <span className="block text-zinc-700">{servicio}</span>
                                                <span className="block text-xs text-zinc-600">
                                                    {h.doctorName ? nombreLegible(h.doctorName) : 'Profesional sin nombre'} · N.º {h.hisKey}
                                                    {h.parentKey ? ` · de la N.º ${h.parentKey}` : ''}
                                                    {h.version > 1 ? ' · corregida en el hospital' : ''}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                    <section aria-live="polite" className="min-w-0">
                        {error ? (
                            <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-300">
                                {error}
                            </p>
                        ) : abierta ? (
                            <HistoriaCompleta key={abierta.id} historia={abierta.historia} />
                        ) : (
                            <p className={VACIO}>
                                <BookOpen aria-hidden className={`h-10 w-10 text-zinc-400 ${elegida ? 'animate-pulse' : ''}`} />
                                {elegida ? 'Abriendo…' : 'Elija una historia para verla completa.'}
                            </p>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}
