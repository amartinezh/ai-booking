'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
    BadgeCheck,
    Bean,
    CalendarCheck,
    CalendarX2,
    Candy,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    FileSpreadsheet,
    FlaskConical,
    HeartPulse,
    Hourglass,
    IdCard,
    Info,
    ListChecks,
    Microscope,
    Phone,
    Search,
    Trash2,
    TriangleAlert,
    Upload,
    UsersRound,
    type LucideIcon,
} from 'lucide-react';
import { EXAMENES_CRONICOS, type ExamenCronico, type FilaCronico } from '@agenia/shared';
import {
    anotarDescargaCronicosAction,
    borrarListadoCronicosAction,
    cambiarExamenesCronicosAction,
    type ListadoCronicos,
    type SeguimientoDelListado,
} from '@/app/actions/cronicos';
import { CONTROL_EN_TEXTO, EXAMEN_EN_TEXTO, descargarCronicos } from '@/lib/cronicos-excel';
import { formatAppointmentCompact } from '@/lib/date';
import { ICONO_EXAMEN } from '../../components/medico/iconos';
import { Avatar, BOTON_LLENO, BOTON_SUAVE, Cuadro, Dato, Icono, Marca, TONOS, nombreLegible, servicioCorto, type Tono } from '../../components/medico/piezas';
import CargarListado from './CargarListado';

const POR_PAGINA = 50;
const TARJETA = 'rounded-2xl bg-white dark:bg-zinc-900 ring-1 ring-zinc-200 dark:ring-zinc-800';
const FILTROS = [
    {
        id: 'control',
        texto: 'Sin control en 3 meses',
        icono: CalendarX2,
        tono: 'mal',
        cumple: (f: FilaCronico) => f.control.estado !== 'AL_DIA',
    },
    {
        id: 'examenes',
        texto: 'Con exámenes pendientes',
        icono: FlaskConical,
        tono: 'ojo',
        cumple: (f: FilaCronico) => f.examenesPendientes > 0,
    },
    {
        id: 'ordenados',
        texto: 'Ordenados y sin hacer',
        icono: Hourglass,
        tono: 'ojo',
        cumple: (f: FilaCronico) => f.examenes.some((e) => e.estado === 'ORDENADO'),
    },
    {
        id: 'recibidos',
        texto: 'Recibidos sin validar',
        icono: Microscope,
        tono: 'azul',
        cumple: (f: FilaCronico) => f.examenes.some((e) => e.estado === 'RECIBIDO'),
    },
    {
        id: 'revisar',
        texto: 'Revisar primero',
        icono: TriangleAlert,
        tono: 'mal',
        cumple: (f: FilaCronico) => f.avisos.length > 0,
    },
    { id: 'todos', texto: 'Todos', icono: UsersRound, tono: 'gris', cumple: () => true },
] as const;
type Filtro = (typeof FILTROS)[number]['id'];

/** `AAAA-MM-DD` → `DD/MM/AAAA`. Son días, no instantes: no hay zona horaria que aplicar. */
const dia = (f: string | null): string => (f ? f.split('-').reverse().join('/') : '—');

const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

const CONTROL: Record<FilaCronico['control']['estado'], [Tono, LucideIcon]> = {
    AL_DIA: ['bien', CalendarCheck],
    VENCIDO: ['mal', CalendarX2],
    SIN_REGISTRO: ['gris', CircleHelp],
};
const EXAMEN: Record<FilaCronico['examenes'][number]['estado'], [Tono, LucideIcon]> = {
    AL_DIA: ['bien', BadgeCheck],
    RECIBIDO: ['azul', Microscope],
    ORDENADO: ['ojo', Hourglass],
    VENCIDO: ['mal', CalendarX2],
    SIN_REGISTRO: ['gris', CircleHelp],
};
const AVISO = 'flex gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-200';

export default function CronicosClient({
    listados,
    seguimiento,
    error,
}: {
    listados: ListadoCronicos[];
    seguimiento: SeguimientoDelListado | null;
    error: string | null;
}) {
    const router = useRouter();
    const [ocupado, empezar] = useTransition();
    const [filtro, setFiltro] = useState<Filtro>('control');
    const [sinCita, setSinCita] = useState(false);
    const [buscar, setBuscar] = useState('');
    const [pagina, setPagina] = useState(1);
    const [cargando, setCargando] = useState(listados.length === 0 && !error);
    const [aviso, setAviso] = useState<string | null>(null);
    const [borrando, setBorrando] = useState(false);

    const filas = useMemo(() => seguimiento?.filas ?? [], [seguimiento]);
    const cifras = useMemo(
        () => Object.fromEntries(FILTROS.map((f) => [f.id, filas.filter(f.cumple).length])) as Record<Filtro, number>,
        [filas],
    );
    const visibles = useMemo(() => {
        const cumple = FILTROS.find((f) => f.id === filtro)!.cumple;
        const q = buscar.trim().toLowerCase();
        return filas.filter(
            (f) =>
                cumple(f) &&
                (!sinCita || !f.proximaCita) &&
                (!q || f.documento.toLowerCase().includes(q) || f.nombre.toLowerCase().includes(q)),
        );
    }, [filas, filtro, sinCita, buscar]);
    const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
    const actual = Math.min(pagina, paginas);
    const elegir = (f: Filtro) => {
        setFiltro(f);
        setPagina(1);
    };

    const listado = seguimiento?.listado;
    const faltan = listado ? listado.personas - listado.consultadas : 0;
    const sinLaboratorio = filas.some((f) => f.consultadoEn && !f.laboratorioLeido);

    const descargar = () =>
        empezar(async () => {
            if (!listado || !seguimiento) return;
            setAviso(null);
            const r = await anotarDescargaCronicosAction(listado.id, visibles.length);
            if (!r.success) return setAviso(r.error);
            await descargarCronicos(visibles, `cronicos-${seguimiento.hoy}.xlsx`);
        });

    const cambiarExamen = (clave: ExamenCronico, exigir: boolean) =>
        empezar(async () => {
            if (!listado || !seguimiento) return;
            setAviso(null);
            const nuevos = exigir
                ? [...seguimiento.exigidos, clave]
                : seguimiento.exigidos.filter((c) => c !== clave);
            const r = await cambiarExamenesCronicosAction(listado.id, nuevos);
            if (!r.success) return setAviso(r.error);
            router.refresh();
        });

    const borrar = () =>
        empezar(async () => {
            if (!listado) return;
            const r = await borrarListadoCronicosAction(listado.id);
            setBorrando(false);
            if (!r.success) return setAviso(r.error);
            router.push('/dashboard/cronicos');
            router.refresh();
        });

    return (
        <div className="max-w-7xl mx-auto animate-fade-in space-y-4">
            <header className="flex flex-wrap items-center gap-4">
                <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-white">
                    <HeartPulse className="h-7 w-7" />
                </span>
                <div className="min-w-0 flex-1">
                    <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Seguimiento de crónicos</h1>
                    <p className="text-zinc-600 dark:text-zinc-400">
                        A quién llamar: más de 3 meses sin control o exámenes que faltan en los últimos 6. No le escribe a ningún paciente.
                    </p>
                </div>
                {!cargando && (
                    <button type="button" className={BOTON_LLENO} onClick={() => setCargando(true)}>
                        <Upload aria-hidden className="h-4 w-4" /> Cargar un listado
                    </button>
                )}
            </header>

            {(error || aviso) && (
                <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-200">
                    {error ?? aviso}
                </p>
            )}

            {cargando && (
                <CargarListado
                    existentes={listados.map((l) => l.nombre)}
                    alCerrar={listados.length > 0 ? () => setCargando(false) : undefined}
                    alCargar={(id) => {
                        setCargando(false);
                        router.push(`/dashboard/cronicos?lista=${id}`);
                        router.refresh();
                    }}
                />
            )}

            {listado && seguimiento && (
                <>
                    <section className={`${TARJETA} p-4 space-y-3`}>
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                            <Cuadro icono={FileSpreadsheet} />
                            <div>
                                {listados.length > 1 ? (
                                    <select
                                        aria-label="Listado"
                                        value={listado.id}
                                        onChange={(e) => router.push(`/dashboard/cronicos?lista=${e.target.value}`)}
                                        className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 font-semibold"
                                    >
                                        {listados.map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.nombre}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <strong className="text-base text-zinc-900 dark:text-white">{listado.nombre}</strong>
                                )}
                                <p className="text-zinc-600 dark:text-zinc-400">
                                    {listado.personas} personas · cargado el {formatAppointmentCompact(listado.cargadoEn)}
                                </p>
                            </div>
                            <span className="ml-auto flex gap-2">
                                {borrando ? (
                                    <>
                                        <button type="button" disabled={ocupado} onClick={borrar} className="h-10 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-50">
                                            Sí, borrar el listado
                                        </button>
                                        <button type="button" className={BOTON_SUAVE} onClick={() => setBorrando(false)}>
                                            Cancelar
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setBorrando(true)}
                                        className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
                                    >
                                        <Trash2 aria-hidden className="h-4 w-4" /> Borrar
                                    </button>
                                )}
                            </span>
                        </div>
                        {faltan > 0 && (
                            <p className={AVISO}>
                                <Hourglass aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>
                                    Faltan {faltan} de {listado.personas} personas por consultar en el sistema del hospital. De
                                    ellas solo se sabe lo que dice el listado, que puede estar atrasado:{' '}
                                    <strong>espere a que termine antes de llamar</strong>. Recargue la página para ver el avance.
                                </span>
                            </p>
                        )}
                        {sinLaboratorio && (
                            <p className={AVISO}>
                                <FlaskConical aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>
                                    Falta el permiso del hospital para leer el laboratorio. Los exámenes hechos salen solo del
                                    listado: uno que diga «Ordenado, sin hacer» o «Vencido» puede estar hecho.
                                </span>
                            </p>
                        )}
                        <details className="group">
                            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-200 [&::-webkit-details-marker]:hidden">
                                <ListChecks aria-hidden className="h-4 w-4 text-blue-700 dark:text-blue-300" />
                                Exámenes que se exigen cada 6 meses ({seguimiento.exigidos.length})
                                <ChevronDown aria-hidden className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {EXAMENES_CRONICOS.map((e) => {
                                    const puesto = seguimiento.exigidos.includes(e.clave);
                                    return (
                                        <label
                                            key={e.clave}
                                            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${puesto ? 'bg-blue-50 text-blue-900 ring-blue-300' : 'bg-white text-zinc-600 ring-zinc-300'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={puesto}
                                                disabled={ocupado || (puesto && seguimiento.exigidos.length === 1)}
                                                onChange={(ev) => cambiarExamen(e.clave, ev.target.checked)}
                                                className="accent-blue-700"
                                            />
                                            <Icono de={ICONO_EXAMEN[e.clave]} className="h-4 w-4" />
                                            {e.nombre}
                                        </label>
                                    );
                                })}
                            </div>
                        </details>
                    </section>

                    <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3" aria-label="Filtros">
                        {FILTROS.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                aria-pressed={filtro === f.id}
                                onClick={() => elegir(f.id)}
                                className={`${TARJETA} flex flex-col-reverse justify-end gap-2 p-4 text-left transition-shadow hover:shadow-md ${filtro === f.id ? 'outline-2 outline-blue-700' : ''}`}
                            >
                                <span className="text-sm font-medium leading-tight text-zinc-700 dark:text-zinc-300">{f.texto}</span>
                                <span className="flex w-full items-center justify-between">
                                    <Cuadro icono={f.icono} className={TONOS[f.tono]} />
                                    <span className="text-3xl font-extrabold text-zinc-900 dark:text-white">{cifras[f.id]}</span>
                                </span>
                            </button>
                        ))}
                    </section>

                    <div className="flex flex-wrap items-center gap-3">
                        <label className="relative">
                            <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                            <input
                                type="search"
                                aria-label="Buscar por documento o nombre"
                                placeholder="Nombre o documento"
                                value={buscar}
                                onChange={(e) => {
                                    setBuscar(e.target.value);
                                    setPagina(1);
                                }}
                                className="h-10 w-72 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-9 pr-3 text-sm"
                            />
                        </label>
                        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={sinCita}
                                onChange={(e) => {
                                    setSinCita(e.target.checked);
                                    setPagina(1);
                                }}
                                className="h-4 w-4 accent-blue-700"
                            />
                            Solo sin cita próxima
                        </label>
                        <button
                            type="button"
                            disabled={ocupado || visibles.length === 0}
                            onClick={descargar}
                            className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                        >
                            <FileSpreadsheet aria-hidden className="h-4 w-4" /> Descargar en Excel ({visibles.length})
                        </button>
                    </div>

                    <ul className="space-y-3">
                        {visibles.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA).map((f) => (
                            <Persona key={f.id} f={f} hoy={seguimiento.hoy} />
                        ))}
                        {visibles.length === 0 && (
                            <li className={`${TARJETA} p-8 text-center text-zinc-600 dark:text-zinc-400`}>No hay personas con este filtro.</li>
                        )}
                    </ul>

                    {paginas > 1 && (
                        <nav className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400" aria-label="Páginas">
                            <button type="button" className={BOTON_SUAVE} disabled={actual === 1} onClick={() => setPagina(actual - 1)}>
                                <ChevronLeft aria-hidden className="h-4 w-4" /> Anterior
                            </button>
                            Página {actual} de {paginas}
                            <button type="button" className={BOTON_SUAVE} disabled={actual === paginas} onClick={() => setPagina(actual + 1)}>
                                Siguiente <ChevronRight aria-hidden className="h-4 w-4" />
                            </button>
                        </nav>
                    )}
                    <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                        {NOTAS.map((n) => (
                            <li key={n} className="flex gap-2">
                                <Info aria-hidden className="h-4 w-4 shrink-0" /> <span>{n}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}

const NOTAS = [
    '«Recibido, sin validar»: el laboratorio lo registró y no confirmó el resultado. No se cuenta como pendiente; antes de decirle al paciente que le falta, pregúntele al laboratorio.',
    '«Revisar primero» son valores del listado de la EPS (presión de 180/110 o más, glicosilada de 9 o más en diabéticos, filtración renal menor de 60 sin enfermedad renal). No es un diagnóstico: los confirma un médico.',
];

function Persona({ f, hoy }: { f: FilaCronico; hoy: string }) {
    const [tono, icono] = CONTROL[f.control.estado];
    const fuente = f.control.fuente === 'HOSPITAL' ? 'según el hospital' : 'según el listado';
    const nombre = nombreLegible(f.nombre);
    return (
        <li className={`${TARJETA} p-4`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <Avatar nombre={nombre || f.documento} />
                <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                        <strong className="text-base text-zinc-900 dark:text-white">{nombre || 'Sin nombre en el listado'}</strong>
                        {f.hipertension && <Marca tono="azul" icono={HeartPulse}>Hipertensión</Marca>}
                        {f.diabetes && <Marca tono="azul" icono={Candy}>Diabetes</Marca>}
                        {f.enfermedadRenal && <Marca tono="azul" icono={Bean}>Enfermedad renal</Marca>}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
                        <Dato icono={IdCard} etiqueta="Documento">{f.documento}</Dato>
                        <Dato icono={Phone} etiqueta="Celular">{f.celular ?? 'Sin celular'}</Dato>
                        {!f.consultadoEn && <Dato icono={Hourglass} etiqueta="Falta leer">sin consultar en el hospital</Dato>}
                        {f.proximaCita && (
                            <Dato icono={CalendarCheck} etiqueta="Próxima cita">
                                {formatAppointmentCompact(f.proximaCita.fechaIso)} · {servicioCorto(f.proximaCita.servicio)}
                            </Dato>
                        )}
                    </p>
                </div>
                <div className="flex flex-col items-start gap-1 sm:items-end">
                    <Marca tono={tono} icono={icono}>
                        Control: {CONTROL_EN_TEXTO[f.control.estado]}
                        {f.control.fecha && ` · hace ${diasEntre(f.control.fecha, hoy)} días`}
                    </Marca>
                    {f.control.fecha && (
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">
                            último el {dia(f.control.fecha)}, {fuente}
                        </span>
                    )}
                </div>
            </div>
            {f.avisos.length > 0 && (
                <p className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900 ring-1 ring-red-300">
                    <TriangleAlert aria-hidden className="h-5 w-5 shrink-0 text-red-700" /> {f.avisos.join(' · ')}
                </p>
            )}
            <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                {f.examenes.map((e) => {
                    const [suTono, suIcono] = EXAMEN[e.estado];
                    const fecha = e.estado === 'RECIBIDO' ? e.recibido : e.realizado;
                    return (
                        <li key={e.clave} className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs ${TONOS[suTono]}`}>
                            <Icono de={ICONO_EXAMEN[e.clave]} className="h-5 w-5 shrink-0" />
                            <span className="min-w-0 flex-1">
                                <strong className="block font-semibold">{EXAMENES_CRONICOS.find((x) => x.clave === e.clave)?.nombre}</strong>
                                {`${EXAMEN_EN_TEXTO[e.estado]}${fecha ? ` · ${dia(fecha)}` : ''}${e.estado === 'ORDENADO' ? ` · pedido el ${dia(e.ordenado)}` : ''}`}
                            </span>
                            <Icono de={suIcono} className="h-4 w-4 shrink-0" />
                        </li>
                    );
                })}
            </ul>
        </li>
    );
}
