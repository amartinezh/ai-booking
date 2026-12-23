'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    ArrowRight,
    Ban,
    Bell,
    CalendarDays,
    CalendarOff,
    CalendarRange,
    CircleCheck,
    Clock3,
    EllipsisVertical,
    FileHeart,
    FlaskConical,
    IdCard,
    Loader2,
    NotebookPen,
    Search,
    ShieldCheck,
    Stethoscope,
    Sun,
    Sunrise,
    UserRoundX,
    XCircle,
    type LucideIcon,
} from 'lucide-react';
import { diaLocal, normalizarBusqueda } from '@agenia/shared';
import { formatAppointmentShort, formatDateOnly, formatTimeOnly } from '@/lib/date';
import { canalDelRecordatorio } from '@/lib/canal-recordatorio';
import type { CitaInicio } from '@/lib/dashboard/citas-inicio';
import { ICONO_ORIGEN, iconoDeServicio } from './medico/iconos';
import { Anillo, Avatar, BOTON_ICONO, BOTON_LLENO, BOTON_SUAVE, Dato, TARJETA, nombreLegible, servicioCorto } from './medico/piezas';

type Estado = 'ESPERA' | 'ATENDIDA' | 'NO_ASISTIO' | 'CANCELADA';

const ESTADOS: Record<Estado, { texto: string; filtro: string; icono: LucideIcon; color: string }> = {
    ESPERA: { texto: 'Por atender', filtro: 'Por atender', icono: Clock3, color: 'bg-blue-50 text-blue-800' },
    ATENDIDA: { texto: 'Atendida', filtro: 'Atendidas', icono: CircleCheck, color: 'bg-emerald-50 text-emerald-800' },
    NO_ASISTIO: { texto: 'No asistió', filtro: 'No asistieron', icono: UserRoundX, color: 'bg-red-50 text-red-800' },
    CANCELADA: { texto: 'Cancelada', filtro: 'Canceladas', icono: Ban, color: 'bg-zinc-100 text-zinc-700' },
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
                title="Más acciones"
                className={BOTON_ICONO}
            >
                <EllipsisVertical aria-hidden className="h-5 w-5" />
            </button>
            {abierto && (
                <div
                    onClick={() => setAbierto(false)}
                    className="absolute right-0 z-20 mt-1 w-64 rounded-xl bg-white p-1.5 text-zinc-800 shadow-xl ring-1 ring-zinc-200"
                >
                    {children}
                </div>
            )}
        </div>
    );
}

const OPCION =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-zinc-100 disabled:opacity-50';
/** Un control de la barra de filtros: la caja con su icono. */
const FILTRO = 'flex h-10 items-center gap-2 rounded-xl bg-zinc-100 px-3 text-sm text-zinc-900 focus-within:ring-2 focus-within:ring-blue-600';
const DENTRO = 'min-w-0 bg-transparent outline-none';
const ICONO_FILTRO = 'h-4 w-4 shrink-0 text-zinc-500';

/** «09:00 a m» → la hora grande y la franja pequeña. */
function Hora({ cita, sigue }: { cita: CitaInicio; sigue: boolean }) {
    const [hora, franja] = formatTimeOnly(cita.scheduleSlot.startTime).split(' ');
    return (
        <p
            title={`${formatTimeOnly(cita.scheduleSlot.startTime)} a ${formatTimeOnly(cita.scheduleSlot.endTime)}`}
            className={`flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-xl ${
                sigue ? 'bg-blue-700 text-white' : 'bg-zinc-100 text-zinc-900'
            }`}
        >
            <span className="text-lg font-bold leading-tight tabular-nums">{hora.replace(/^0/, '')}</span>
            <span className={`text-xs leading-tight ${sigue ? 'text-blue-100' : 'text-zinc-600'}`}>{franja === 'a' ? 'a. m.' : 'p. m.'}</span>
        </p>
    );
}

/** La agenda del médico: sus pacientes por día, con una acción principal en cada cita. */
export default function AgendaMedico({
    citas,
    epsList,
    hayMas,
    tope,
    historiaDelHospital,
    atencionEnsayo,
    historiaPropia,
    ocupada,
    recordatorios,
    onAsistencia,
    onRecordar,
    onAnular,
    onHistoriaPropia,
}: {
    citas: CitaInicio[];
    epsList: { id: string; name: string }[];
    hayMas: boolean;
    tope?: number;
    historiaDelHospital: boolean;
    atencionEnsayo: boolean;
    /** La historia se lleva en AgenIA. Con un hospital conectado no: se lleva allá, y la propia solo se abre si ya existe. */
    historiaPropia: boolean;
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
    const siguiente = citas.find((c) => estadoDe(c) === 'ESPERA' && dia(c) === hoy);
    const dias = [...new Set(visibles.map(dia))];
    const deHoy = citas.filter((c) => dia(c) === hoy && estadoDe(c) !== 'CANCELADA');
    const atendidas = deHoy.filter((c) => estadoDe(c) === 'ATENDIDA').length;
    const faltan = deHoy.filter((c) => estadoDe(c) === 'ESPERA').length;

    const atajos = [
        { texto: 'Hoy', icono: Sun, desde: hoy, hasta: hoy },
        { texto: 'Mañana', icono: Sunrise, desde: mas(hoy, 1), hasta: mas(hoy, 1) },
        { texto: 'Desde hoy', icono: CalendarRange, desde: '', hasta: '' },
    ];

    /** Entrar a la atención o a la historia queda anotado: no se precargan. */
    const atender = (c: CitaInicio, clase: string) =>
        atencionEnsayo && (
            <Link href={`/dashboard/atencion/${c.id}`} prefetch={false} aria-label="Atender (ensayo)" className={clase}>
                <Stethoscope aria-hidden className="h-4 w-4" /> Atender
            </Link>
        );
    const historia = (c: CitaInicio, clase: string) =>
        historiaDelHospital && (
            <Link
                href={`/dashboard/historia/${c.id}`}
                prefetch={false}
                aria-label="Historia del hospital"
                title="Historia del hospital"
                className={clase}
            >
                <FileHeart aria-hidden className="h-5 w-5" />
            </Link>
        );

    const renglon = (c: CitaInicio) => {
        const estado = estadoDe(c);
        const { icono: IconoEstado, texto, color } = ESTADOS[estado];
        const vigente = c.status === 'SCHEDULED';
        const conPropia = vigente && estado === 'ATENDIDA' && (historiaPropia || c.clinicalRecord);
        const propia = !conPropia ? null : !c.clinicalRecord ? 'Iniciar historia' : c.clinicalRecord.status === 'DRAFT' ? 'Continuar borrador' : 'Ver historia firmada';
        const enviado = recordatorios[c.id] ?? c.reminderSentAt ?? null;
        const canal = canalDelRecordatorio(c.patient, c.origin);
        const enCurso = ocupada === c.id;
        const delHospital = c.origin === 'MIRROR';
        const sigue = c.id === siguiente?.id;
        const origen = ICONO_ORIGEN[c.origin];
        return (
            <li
                key={c.id}
                className={`flex flex-wrap items-center gap-x-4 gap-y-3 p-3 transition-shadow hover:shadow-md ${TARJETA} ${sigue ? 'ring-2! ring-blue-600!' : ''}`}
            >
                <div className="flex min-w-0 flex-1 basis-80 items-center gap-3 sm:gap-4">
                    <Hora cita={c} sigue={sigue} />
                    <span className="hidden sm:block">
                        <Avatar nombre={c.patient.fullName} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2">
                            <span className={`truncate font-semibold ${vigente ? 'text-zinc-900' : 'text-zinc-600 line-through'}`} title={c.patient.fullName}>
                                {nombreLegible(c.patient.fullName)}
                            </span>
                            {sigue && <span className="shrink-0 rounded-full bg-blue-700 px-2 py-0.5 text-xs font-semibold text-white">Sigue</span>}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
                            <Dato icono={iconoDeServicio(c.scheduleSlot.service.name)} etiqueta="Consulta">
                                {servicioCorto(c.scheduleSlot.service.name)}
                            </Dato>
                            {c.eps && (
                                <Dato icono={ShieldCheck} etiqueta="EPS">
                                    {c.eps.name}
                                </Dato>
                            )}
                            <Dato icono={IdCard} etiqueta="Documento">
                                {c.patient.cedula}
                            </Dato>
                            {origen && <Dato icono={origen[0]} etiqueta={origen[1]} />}
                        </div>
                    </div>
                </div>
                <div className="ml-auto flex items-center gap-1">
                    {/* «Por atender» ya lo dice el botón: basta el icono. */}
                    <span
                        title={vigente && delHospital ? `${texto}. La asistencia la registra el hospital.` : texto}
                        className={`mr-2 inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full text-sm font-medium ${color} ${estado === 'ESPERA' ? 'w-8 justify-center' : 'px-3'}`}
                    >
                        <IconoEstado aria-hidden className="h-4 w-4 shrink-0" />
                        <span className={estado === 'ESPERA' ? 'sr-only' : ''}>{texto}</span>
                    </span>
                    {vigente && (
                        <>
                            {atender(c, sigue ? BOTON_LLENO : BOTON_SUAVE)}
                            {propia && historiaPropia && (
                                <button type="button" onClick={() => onHistoriaPropia(c)} className={BOTON_SUAVE}>
                                    <NotebookPen aria-hidden className="h-4 w-4" /> {propia}
                                </button>
                            )}
                            {historia(c, BOTON_ICONO)}
                            {estado !== 'ATENDIDA' || !delHospital || (propia && !historiaPropia) ? (
                                <MasAcciones nombre={nombreLegible(c.patient.fullName)}>
                                    {propia && !historiaPropia && (
                                        <button type="button" onClick={() => onHistoriaPropia(c)} className={OPCION}>
                                            <NotebookPen aria-hidden className="h-4 w-4" /> {propia} en AgenIA
                                        </button>
                                    )}
                                    {!delHospital &&
                                        (
                                            [
                                                ['ATTENDED', 'Marcar que asistió', CircleCheck],
                                                ['NO_SHOW', 'Marcar que no asistió', UserRoundX],
                                                ['PENDING', 'Volver a «Por atender»', Clock3],
                                            ] as const
                                        )
                                            .filter(([v]) => v !== c.attendanceStatus)
                                            .map(([v, dice, Icono]) => (
                                                <button key={v} type="button" disabled={enCurso} onClick={() => onAsistencia(c.id, v)} className={OPCION}>
                                                    <Icono aria-hidden className="h-4 w-4" /> {dice}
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
                                                className={`${OPCION} text-red-700`}
                                            >
                                                <XCircle aria-hidden className="h-4 w-4" /> Anular y liberar el cupo
                                            </button>
                                        </>
                                    )}
                                </MasAcciones>
                            ) : (
                                // El hueco del menú: los botones quedan en la misma columna que en las demás citas.
                                <span aria-hidden className="w-10 shrink-0" />
                            )}
                            {enCurso && <Loader2 aria-label="Un momento" className="h-5 w-5 animate-spin text-zinc-600" />}
                        </>
                    )}
                </div>
            </li>
        );
    };

    return (
        <div className="space-y-5">
            {/* Cómo va el día y a quién le toca, sin buscarlo en la lista. */}
            <header className="relative overflow-hidden rounded-3xl bg-blue-800 p-5 text-white shadow-lg sm:p-7">
                <svg aria-hidden viewBox="0 0 600 120" preserveAspectRatio="none" className="absolute inset-y-0 right-0 hidden h-full w-3/5 text-blue-600/50 xl:block">
                    <path
                        d="M0 80h150l14-26 16 44 20-82 22 104 18-40h110l12-20 14 34 18-70 20 82 14-26h192"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                    />
                </svg>
                <div className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
                    <div className="flex items-center gap-5">
                        {deHoy.length > 0 && (
                            <Anillo valor={atendidas} total={deHoy.length} tam={92}>
                                <span className="block text-center">
                                    <span className="block text-2xl font-bold leading-none">{atendidas}</span>
                                    <span className="mt-0.5 block text-xs text-blue-100">de {deHoy.length}</span>
                                </span>
                            </Anillo>
                        )}
                        <div>
                            <h1 className="flex flex-wrap items-center gap-3 text-3xl font-bold tracking-tight">
                                Mi agenda
                                {atencionEnsayo && (
                                    <span
                                        title="Lo que escriba al atender queda solo en AgenIA: no llega al hospital ni al paciente."
                                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-2.5 py-1 text-xs font-semibold tracking-normal text-amber-950"
                                    >
                                        <FlaskConical aria-hidden className="h-3.5 w-3.5" /> Ensayo
                                    </span>
                                )}
                            </h1>
                            <p className="mt-1 text-blue-100 first-letter:uppercase">{formatDateOnly(new Date())}</p>
                            <p className="mt-1 font-medium">
                                {deHoy.length === 0
                                    ? citas.length === 0
                                        ? 'Sin citas en estas fechas'
                                        : `${citas.length === 1 ? '1 cita' : `${citas.length} citas`} en estas fechas`
                                    : faltan === 0
                                      ? 'Terminó la agenda de hoy'
                                      : faltan === 1
                                        ? 'Le falta 1 paciente hoy'
                                        : `Le faltan ${faltan} pacientes hoy`}
                            </p>
                        </div>
                    </div>
                    {siguiente && (
                        <section
                            aria-label="El paciente que sigue"
                            className="flex w-full flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-white p-4 text-zinc-900 shadow-xl sm:w-auto sm:min-w-96 sm:flex-nowrap"
                        >
                            <Avatar nombre={siguiente.patient.fullName} />
                            <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 text-sm font-medium text-blue-700">
                                    <Clock3 aria-hidden className="h-4 w-4" /> Sigue a las {formatTimeOnly(siguiente.scheduleSlot.startTime).replace(/^0/, '')}
                                </p>
                                <p className="truncate font-semibold">{nombreLegible(siguiente.patient.fullName)}</p>
                                <p className="truncate text-sm text-zinc-600">{servicioCorto(siguiente.scheduleSlot.service.name)}</p>
                            </div>
                            {atender(siguiente, `${BOTON_LLENO} max-sm:w-full`)}
                            {!atencionEnsayo && historia(siguiente, `${BOTON_ICONO} bg-zinc-100`)}
                        </section>
                    )}
                </div>
            </header>

            <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {(Object.keys(ESTADOS) as Estado[]).map((e) => {
                    const { icono: Icono, filtro: nombre, color } = ESTADOS[e];
                    return (
                        <button
                            key={e}
                            type="button"
                            aria-pressed={filtro === e}
                            onClick={() => setFiltro(filtro === e ? null : e)}
                            className={`flex items-center gap-3 p-3 text-left transition-shadow hover:shadow-md sm:p-4 ${TARJETA} ${filtro === e ? 'ring-2! ring-blue-600!' : ''}`}
                        >
                            <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
                                <Icono className="h-6 w-6" />
                            </span>
                            <span className="flex min-w-0 flex-col-reverse">
                                <span className="truncate text-sm text-zinc-600">{nombre}</span>{' '}
                                <span className="text-2xl font-bold leading-tight text-zinc-900">{cuantas(e)}</span>
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className={`flex flex-wrap items-center gap-2 p-2 ${TARJETA}`}>
                <div role="group" aria-label="Fechas" className="flex rounded-xl bg-zinc-100 p-1">
                    {atajos.map(({ texto, icono: Icono, ...a }) => {
                        const activo = desde === a.desde && hasta === a.hasta;
                        return (
                            <button
                                key={texto}
                                type="button"
                                aria-pressed={activo}
                                onClick={() => ir({ startDate: a.desde, endDate: a.hasta })}
                                className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
                                    activo
                                        ? 'bg-white text-blue-800 shadow-sm'
                                        : 'text-zinc-700 hover:text-zinc-950'
                                }`}
                            >
                                <Icono aria-hidden className="h-4 w-4" /> {texto}
                            </button>
                        );
                    })}
                </div>
                {/* La llave repinta las fechas cuando las cambia un atajo. */}
                <div key={`${desde}|${hasta}`} className={`${FILTRO} max-sm:w-full max-sm:justify-between max-sm:gap-1`}>
                    <CalendarDays aria-hidden className={`${ICONO_FILTRO} max-sm:hidden`} />
                    <input type="date" aria-label="Fecha inicial" defaultValue={desde} onChange={(e) => ir({ startDate: e.target.value })} className={DENTRO} />
                    <ArrowRight aria-hidden className={ICONO_FILTRO} />
                    <input type="date" aria-label="Fecha final" defaultValue={hasta} onChange={(e) => ir({ endDate: e.target.value })} className={DENTRO} />
                </div>
                <div className={FILTRO}>
                    <ShieldCheck aria-hidden className={ICONO_FILTRO} />
                    <select aria-label="EPS" defaultValue={params.get('eps') ?? 'all'} onChange={(e) => ir({ eps: e.target.value })} className={`${DENTRO} max-w-44`}>
                        <option value="all">Todas las EPS</option>
                        {epsList.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.name}
                            </option>
                        ))}
                    </select>
                </div>
                <label className={`${FILTRO} min-w-56 flex-1`}>
                    <span className="sr-only">Buscar paciente</span>
                    <Search aria-hidden className={ICONO_FILTRO} />
                    <input
                        type="search"
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Nombre o documento"
                        className={`${DENTRO} flex-1 placeholder:text-zinc-500`}
                    />
                </label>
            </div>

            {hayMas && (
                <p role="status" className="text-sm font-semibold text-amber-800">
                    Se muestran las primeras {tope} citas. Para ver las demás, acote con las fechas o la EPS.
                </p>
            )}

            {visibles.length === 0 && (
                <div className={`flex flex-col items-center gap-3 p-12 text-center text-zinc-700 ${TARJETA}`}>
                    <CalendarOff aria-hidden className="h-10 w-10 text-zinc-400" />
                    {citas.length === 0 ? 'No tiene citas en estas fechas.' : 'Ninguna cita con esos filtros.'}
                </div>
            )}

            {dias.map((d) => {
                const delDia = visibles.filter((c) => dia(c) === d);
                const cercano = d === hoy ? 'Hoy' : d === mas(hoy, 1) ? 'Mañana' : null;
                return (
                    <section key={d} aria-label={formatDateOnly(delDia[0].scheduleSlot.startTime)}>
                        <h2 className="mb-3 mt-7 flex items-center gap-3 text-zinc-900">
                            <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-lg font-bold text-white">
                                {Number(d.slice(8))}
                            </span>
                            <span>
                                <span className="block text-base font-semibold leading-tight first-letter:uppercase">
                                    {cercano ?? formatDateOnly(delDia[0].scheduleSlot.startTime)}
                                </span>
                                <span className="block text-sm text-zinc-600">
                                    {cercano && `${formatDateOnly(delDia[0].scheduleSlot.startTime)} · `}
                                    {delDia.length === 1 ? '1 cita' : `${delDia.length} citas`}
                                </span>
                            </span>
                        </h2>
                        <ul className="space-y-2">{delDia.map(renglon)}</ul>
                    </section>
                );
            })}
        </div>
    );
}
