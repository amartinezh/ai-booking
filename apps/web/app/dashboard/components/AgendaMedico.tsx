'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Bell, FileText, Loader2, MoreHorizontal, NotebookPen, Search, Stethoscope, XCircle } from 'lucide-react';
import { diaLocal, normalizarBusqueda } from '@agenia/shared';
import { formatAppointmentShort, formatDateOnly, formatTimeOnly } from '@/lib/date';
import { canalDelRecordatorio } from '@/lib/canal-recordatorio';
import type { CitaInicio } from '@/lib/dashboard/citas-inicio';

type Estado = 'ESPERA' | 'ATENDIDA' | 'NO_ASISTIO' | 'CANCELADA';

const ESTADOS: Record<Estado, { texto: string; filtro: string; clase: string; punto: string }> = {
    ESPERA: { texto: 'Por atender', filtro: 'Por atender', clase: 'text-blue-800 dark:text-blue-200', punto: 'bg-blue-600' },
    ATENDIDA: { texto: 'Atendida', filtro: 'Atendidas', clase: 'text-emerald-800 dark:text-emerald-200', punto: 'bg-emerald-600' },
    NO_ASISTIO: { texto: 'No asistió', filtro: 'No asistieron', clase: 'text-red-800 dark:text-red-200', punto: 'bg-red-600' },
    CANCELADA: { texto: 'Cancelada', filtro: 'Canceladas', clase: 'text-zinc-600 dark:text-zinc-300', punto: 'bg-zinc-400' },
};
const ORIGEN: Partial<Record<CitaInicio['origin'], string>> = {
    MIRROR: 'Agendada en el hospital',
    WHATSAPP: 'Agendada por WhatsApp',
    TELEGRAM: 'Agendada por Telegram',
    MANUAL: 'Agendada por el personal',
};

function estadoDe(c: CitaInicio): Estado {
    if (c.status !== 'SCHEDULED') return 'CANCELADA';
    if (c.attendanceStatus === 'ATTENDED') return 'ATENDIDA';
    return c.attendanceStatus === 'NO_SHOW' ? 'NO_ASISTIO' : 'ESPERA';
}

const dia = (c: CitaInicio) => diaLocal(new Date(c.scheduleSlot.startTime));
const mas = (d: string, n: number) => {
    const x = new Date(`${d}T12:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
};

/** Lo que se usa poco, para que cada renglón tenga una sola acción principal. */
function MasAcciones({ nombre, children }: { nombre: string; children: React.ReactNode }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!abierto) return;
        const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
        const escape = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', escape);
        };
    }, [abierto]);
    return (
        <div ref={caja} className="relative">
            <button
                type="button"
                aria-label={`Más acciones para ${nombre}`}
                aria-expanded={abierto}
                onClick={() => setAbierto(!abierto)}
                className="rounded-lg border border-zinc-300 p-2 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
                <MoreHorizontal aria-hidden className="h-4 w-4" />
            </button>
            {abierto && (
                <div
                    onClick={() => setAbierto(false)}
                    className="absolute right-0 z-20 mt-1 w-64 rounded-lg border border-zinc-200 bg-white p-1 text-zinc-800 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                    {children}
                </div>
            )}
        </div>
    );
}

const OPCION =
    'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800';
const FILTRO = 'rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100';

/** La agenda del médico: sus pacientes por día, con una acción principal en cada cita. */
export default function AgendaMedico({
    citas,
    epsList,
    desdeHoy,
    hayMas,
    tope,
    historiaDelHospital,
    atencionEnsayo,
    ocupada,
    recordatorios,
    onAsistencia,
    onRecordar,
    onAnular,
    onHistoriaPropia,
}: {
    citas: CitaInicio[];
    epsList: { id: string; name: string }[];
    desdeHoy: boolean;
    hayMas: boolean;
    tope?: number;
    historiaDelHospital: boolean;
    atencionEnsayo: boolean;
    /** La cita con algo en curso. */
    ocupada: string | null;
    /** Recordatorios enviados desde esta ventana. */
    recordatorios: Record<string, string>;
    onAsistencia: (id: string, estado: string) => void;
    onRecordar: (id: string, canal: string) => void;
    onAnular: (id: string, cupoId: string) => void;
    onHistoriaPropia: (c: CitaInicio) => void;
}) {
    const router = useRouter();
    const params = useSearchParams();
    const [filtro, setFiltro] = useState<Estado | null>(null);
    const [busca, setBusca] = useState('');
    const hoy = diaLocal(new Date());
    const [desde, hasta] = [params.get('startDate') ?? '', params.get('endDate') ?? ''];

    const ir = (cambios: Record<string, string>) => {
        const p = new URLSearchParams(params);
        for (const [k, v] of Object.entries(cambios)) {
            if (v && v !== 'all') p.set(k, v);
            else p.delete(k);
        }
        router.replace(`/dashboard?${p.toString()}`);
    };

    const buscado = normalizarBusqueda(busca);
    const encontradas = citas.filter((c) => !buscado || normalizarBusqueda(`${c.patient.fullName} ${c.patient.cedula}`).includes(buscado));
    const cuantas = (e: Estado) => encontradas.filter((c) => estadoDe(c) === e).length;
    // Las canceladas solo si se piden: no son pacientes que vayan a llegar.
    const visibles = encontradas.filter((c) => (filtro ? estadoDe(c) === filtro : estadoDe(c) !== 'CANCELADA'));
    const siguiente = citas.find((c) => estadoDe(c) === 'ESPERA' && dia(c) === hoy)?.id;
    const dias = [...new Set(visibles.map(dia))];

    const atajos = [
        { texto: 'Hoy', desde: hoy, hasta: hoy },
        { texto: 'Mañana', desde: mas(hoy, 1), hasta: mas(hoy, 1) },
        { texto: 'Desde hoy', desde: '', hasta: '' },
    ];
    const chip = (activo: boolean) =>
        `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            activo
                ? 'bg-blue-700 text-white'
                : 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
        }`;

    const renglon = (c: CitaInicio) => {
        const estado = estadoDe(c);
        const vigente = c.status === 'SCHEDULED';
        const propia = !vigente || estado !== 'ATENDIDA' ? null : !c.clinicalRecord ? 'Iniciar historia' : c.clinicalRecord.status === 'DRAFT' ? 'Continuar borrador' : 'Ver historia firmada';
        const enviado = recordatorios[c.id] ?? c.reminderSentAt ?? null;
        const canal = canalDelRecordatorio(c.patient, c.origin);
        const enCurso = ocupada === c.id;
        const delHospital = c.origin === 'MIRROR';
        const boton = 'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold';
        const suave = 'border border-zinc-300 text-zinc-800 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800';
        const lleno = 'bg-blue-700 text-white hover:bg-blue-800';
        return (
            <li
                key={c.id}
                className={`flex flex-col gap-3 p-4 xl:flex-row xl:items-center ${c.id === siguiente ? 'bg-blue-50 dark:bg-blue-950/30' : ''}`}
            >
                <div className="flex min-w-0 flex-1 gap-4">
                    <div className="w-20 shrink-0">
                        <p className="font-semibold tabular-nums text-zinc-900 dark:text-white">{formatTimeOnly(c.scheduleSlot.startTime)}</p>
                        <p className="text-xs tabular-nums text-zinc-600 dark:text-zinc-300">a {formatTimeOnly(c.scheduleSlot.endTime)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="font-semibold text-zinc-900 dark:text-white">
                            {c.patient.fullName}
                            {c.id === siguiente && <span className="ml-2 text-sm font-medium text-blue-800 dark:text-blue-200">Sigue</span>}
                        </p>
                        <p className="text-sm text-zinc-700 dark:text-zinc-200">
                            Documento {c.patient.cedula}
                            {c.eps && ` · ${c.eps.name}`}
                        </p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300">
                            {c.scheduleSlot.service.name}
                            {ORIGEN[c.origin] && ` · ${ORIGEN[c.origin]}`}
                        </p>
                    </div>
                </div>
                <p
                    className={`flex shrink-0 items-center gap-2 pl-24 text-sm font-medium xl:w-28 xl:pl-0 ${ESTADOS[estado].clase}`}
                    title={vigente && delHospital ? 'La asistencia la registra el hospital' : undefined}
                >
                    <span aria-hidden className={`h-2 w-2 rounded-full ${ESTADOS[estado].punto}`} />
                    {ESTADOS[estado].texto}
                </p>
                {vigente && (
                    <div className="flex flex-wrap items-center gap-2 pl-24 xl:justify-end xl:pl-0">
                        {/* Entrar a cualquiera de las dos queda anotado: no se precargan. */}
                        {atencionEnsayo && (
                            <Link href={`/dashboard/atencion/${c.id}`} prefetch={false} className={`${boton} ${c.id === siguiente ? lleno : suave}`}>
                                <Stethoscope aria-hidden className="h-4 w-4" /> Atender (ensayo)
                            </Link>
                        )}
                        {historiaDelHospital && (
                            <Link href={`/dashboard/historia/${c.id}`} prefetch={false} aria-label="Historia del hospital" title="Historia del hospital" className={`${boton} ${suave}`}>
                                <FileText aria-hidden className="h-4 w-4" /> Historia
                            </Link>
                        )}
                        {propia && !atencionEnsayo && (
                            <button type="button" onClick={() => onHistoriaPropia(c)} className={`${boton} ${suave}`}>
                                <NotebookPen aria-hidden className="h-4 w-4" /> {propia}
                            </button>
                        )}
                        {(estado !== 'ATENDIDA' || !delHospital || (propia && atencionEnsayo)) && (
                            <MasAcciones nombre={c.patient.fullName}>
                                {propia && atencionEnsayo && (
                                    <button type="button" onClick={() => onHistoriaPropia(c)} className={OPCION}>
                                        <NotebookPen aria-hidden className="h-4 w-4" /> {propia} en AgenIA
                                    </button>
                                )}
                                {!delHospital &&
                                    (
                                        [
                                            ['ATTENDED', 'Marcar que asistió'],
                                            ['NO_SHOW', 'Marcar que no asistió'],
                                            ['PENDING', 'Volver a «Por atender»'],
                                        ] as const
                                    )
                                        .filter(([v]) => v !== c.attendanceStatus)
                                        .map(([v, texto]) => (
                                            <button key={v} type="button" disabled={enCurso} onClick={() => onAsistencia(c.id, v)} className={OPCION}>
                                                <span aria-hidden className={`mx-1 h-2 w-2 rounded-full ${ESTADOS[v === 'ATTENDED' ? 'ATENDIDA' : v === 'NO_SHOW' ? 'NO_ASISTIO' : 'ESPERA'].punto}`} />
                                                {texto}
                                            </button>
                                        ))}
                                {estado !== 'ATENDIDA' && (
                                    <>
                                        <button
                                            type="button"
                                            disabled={enCurso}
                                            onClick={() => onRecordar(c.id, canal)}
                                            title={enviado ? `Enviado el ${formatAppointmentShort(enviado)}` : undefined}
                                            className={OPCION}
                                        >
                                            <Bell aria-hidden className="h-4 w-4" /> {enviado ? 'Reenviar recordatorio' : `Recordar por ${canal}`}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={enCurso}
                                            onClick={() => onAnular(c.id, c.scheduleSlotId)}
                                            className={`${OPCION} text-red-700 dark:text-red-300`}
                                        >
                                            <XCircle aria-hidden className="h-4 w-4" /> Anular y liberar el cupo
                                        </button>
                                    </>
                                )}
                            </MasAcciones>
                        )}
                        {enCurso && <Loader2 aria-label="Un momento" className="h-4 w-4 animate-spin text-zinc-600" />}
                    </div>
                )}
            </li>
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                {atajos.map((a) => (
                    <button
                        key={a.texto}
                        type="button"
                        aria-pressed={desde === a.desde && hasta === a.hasta}
                        onClick={() => ir({ startDate: a.desde, endDate: a.hasta })}
                        className={chip(desde === a.desde && hasta === a.hasta)}
                    >
                        {a.texto}
                    </button>
                ))}
                {/* La llave repinta las fechas cuando las cambia un atajo. */}
                <div key={`${desde}|${hasta}`} className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                    <input type="date" aria-label="Fecha inicial" defaultValue={desde} onChange={(e) => ir({ startDate: e.target.value })} className={FILTRO} />
                    a
                    <input type="date" aria-label="Fecha final" defaultValue={hasta} onChange={(e) => ir({ endDate: e.target.value })} className={FILTRO} />
                </div>
                <select
                    aria-label="EPS"
                    defaultValue={params.get('eps') ?? 'all'}
                    onChange={(e) => ir({ eps: e.target.value })}
                    className={`${FILTRO} max-w-52`}
                >
                    <option value="all">Todas las EPS</option>
                    {epsList.map((e) => (
                        <option key={e.id} value={e.id}>
                            {e.name}
                        </option>
                    ))}
                </select>
                <label className="relative min-w-52 flex-1">
                    <span className="sr-only">Buscar paciente</span>
                    <Search aria-hidden className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                    <input
                        type="search"
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Buscar por nombre o documento"
                        className={`${FILTRO} w-full pl-9 placeholder:text-zinc-500`}
                    />
                </label>
            </div>

            <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(Object.keys(ESTADOS) as Estado[]).map((e) => (
                    <button
                        key={e}
                        type="button"
                        aria-pressed={filtro === e}
                        onClick={() => setFiltro(filtro === e ? null : e)}
                        className={`flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left dark:bg-zinc-900 ${
                            filtro === e ? 'border-blue-700 ring-1 ring-blue-700' : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-700'
                        }`}
                    >
                        <span className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                            <span aria-hidden className={`h-2 w-2 rounded-full ${ESTADOS[e].punto}`} />
                            {ESTADOS[e].filtro}
                        </span>
                        <span className="text-xl font-semibold tabular-nums text-zinc-900 dark:text-white">{cuantas(e)}</span>
                    </button>
                ))}
            </div>

            {(desdeHoy || hayMas) && (
                <div className="space-y-1 text-sm text-zinc-600 dark:text-zinc-300">
                    {desdeHoy && <p>Se muestran las citas desde hoy. Para ver las anteriores, elija una fecha inicial.</p>}
                    {hayMas && (
                        <p role="status" className="font-semibold text-amber-800 dark:text-amber-300">
                            Se muestran las primeras {tope} citas. Para ver las demás, acote con las fechas o la EPS.
                        </p>
                    )}
                </div>
            )}

            {visibles.length === 0 && (
                <p className="rounded-xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                    {citas.length === 0 ? 'No tiene citas en estas fechas.' : 'Ninguna cita con esos filtros.'}
                </p>
            )}

            {dias.map((d) => {
                const delDia = visibles.filter((c) => dia(c) === d);
                return (
                    <section key={d} aria-label={formatDateOnly(delDia[0].scheduleSlot.startTime)}>
                        <h2 className="mb-2 mt-6 flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-zinc-900 dark:text-white">
                            {d === hoy ? 'Hoy' : d === mas(hoy, 1) ? 'Mañana' : null}
                            <span className={d === hoy || d === mas(hoy, 1) ? 'font-normal text-zinc-600 dark:text-zinc-300' : ''}>
                                {formatDateOnly(delDia[0].scheduleSlot.startTime)}
                            </span>
                            <span className="text-sm font-normal text-zinc-600 dark:text-zinc-300">
                                {delDia.length === 1 ? '1 cita' : `${delDia.length} citas`}
                            </span>
                        </h2>
                        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-700 dark:border-zinc-700 dark:bg-zinc-900">
                            {delDia.map(renglon)}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
