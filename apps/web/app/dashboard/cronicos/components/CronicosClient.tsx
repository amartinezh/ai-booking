'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EXAMENES_CRONICOS, type ExamenCronico, type FilaCronico } from '@agenia/shared';
import {
    anotarDescargaCronicosAction,
    borrarListadoCronicosAction,
    cambiarExamenesCronicosAction,
    type ListadoCronicos,
    type SeguimientoDelListado,
} from '@/app/actions/cronicos';
import { CONTROL_EN_TEXTO, EXAMEN_EN_TEXTO, condiciones, descargarCronicos } from '@/lib/cronicos-excel';
import { formatAppointmentCompact } from '@/lib/date';
import CargarListado from './CargarListado';

const POR_PAGINA = 50;
const TARJETA = 'rounded-2xl bg-white dark:bg-zinc-900 ring-1 ring-zinc-200 dark:ring-zinc-800';
const BOTON =
    'rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50';

const FILTROS = [
    { id: 'control', texto: 'Sin control en 3 meses', cumple: (f: FilaCronico) => f.control.estado !== 'AL_DIA' },
    { id: 'examenes', texto: 'Con exámenes pendientes', cumple: (f: FilaCronico) => f.examenesPendientes > 0 },
    {
        id: 'ordenados',
        texto: 'Ordenados y sin hacer',
        cumple: (f: FilaCronico) => f.examenes.some((e) => e.estado === 'ORDENADO'),
    },
    {
        id: 'recibidos',
        texto: 'Recibidos sin validar',
        cumple: (f: FilaCronico) => f.examenes.some((e) => e.estado === 'RECIBIDO'),
    },
    {
        id: 'revisar',
        texto: 'Revisar primero',
        cumple: (f: FilaCronico) => f.avisos.length > 0,
    },
    { id: 'todos', texto: 'Todos', cumple: () => true },
] as const;
type Filtro = (typeof FILTROS)[number]['id'];

/** `AAAA-MM-DD` → `DD/MM/AAAA`. Son días, no instantes: no hay zona horaria que aplicar. */
const dia = (f: string | null): string => (f ? f.split('-').reverse().join('/') : '—');

const COLOR = {
    AL_DIA: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    RECIBIDO: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    ORDENADO: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    VENCIDO: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    SIN_REGISTRO: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
} as const;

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
        <div className="max-w-7xl mx-auto animate-fade-in space-y-6">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white mb-2">
                        🫀 Seguimiento de crónicos
                    </h1>
                    <p className="text-zinc-500 dark:text-zinc-400 max-w-3xl">
                        Quién lleva más de 3 meses sin control de crónicos y a quién le faltan exámenes de los últimos 6
                        meses, para llamarlo. No le escribe a ningún paciente.
                    </p>
                </div>
                {!cargando && (
                    <button type="button" className={BOTON} onClick={() => setCargando(true)}>
                        Cargar un listado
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
                                <strong className="text-zinc-900 dark:text-white">{listado.nombre}</strong>
                            )}
                            <span className="text-zinc-500">
                                {listado.personas} personas · cargado el {formatAppointmentCompact(listado.cargadoEn)}
                            </span>
                            <span className="ml-auto flex gap-2">
                                {borrando ? (
                                    <>
                                        <button type="button" disabled={ocupado} onClick={borrar} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                                            Sí, borrar el listado
                                        </button>
                                        <button type="button" className={BOTON} onClick={() => setBorrando(false)}>
                                            Cancelar
                                        </button>
                                    </>
                                ) : (
                                    <button type="button" className={BOTON} onClick={() => setBorrando(true)}>
                                        Borrar
                                    </button>
                                )}
                            </span>
                        </div>
                        {faltan > 0 && (
                            <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-200">
                                ⏳ Faltan {faltan} de {listado.personas} personas por consultar en el sistema del
                                hospital. De ellas solo se sabe lo que dice el listado, que puede estar atrasado:{' '}
                                <strong>espere a que termine antes de llamar</strong>. Recargue la página para ver el avance.
                            </p>
                        )}
                        {sinLaboratorio && (
                            <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-900 dark:text-amber-200">
                                🧪 Falta el permiso del hospital para leer el laboratorio. Los exámenes hechos salen solo
                                del listado: uno que diga «Ordenado, sin hacer» o «Vencido» puede estar hecho.
                            </p>
                        )}
                        <details>
                            <summary className="cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-200">
                                Exámenes que se exigen cada 6 meses ({seguimiento.exigidos.length})
                            </summary>
                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                                {EXAMENES_CRONICOS.map((e) => {
                                    const puesto = seguimiento.exigidos.includes(e.clave);
                                    return (
                                        <label key={e.clave} className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                                            <input
                                                type="checkbox"
                                                checked={puesto}
                                                disabled={ocupado || (puesto && seguimiento.exigidos.length === 1)}
                                                onChange={(ev) => cambiarExamen(e.clave, ev.target.checked)}
                                            />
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
                                className={`${TARJETA} p-4 text-left ${filtro === f.id ? 'outline-2 outline-rose-500' : ''}`}
                            >
                                <span className="block text-xs font-medium text-zinc-500">{f.texto}</span>
                                <span className="block text-2xl font-extrabold text-zinc-900 dark:text-white">
                                    {cifras[f.id]}
                                </span>
                            </button>
                        ))}
                    </section>

                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            type="search"
                            aria-label="Buscar por documento o nombre"
                            placeholder="Buscar por documento o nombre…"
                            value={buscar}
                            onChange={(e) => {
                                setBuscar(e.target.value);
                                setPagina(1);
                            }}
                            className="w-72 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                        />
                        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                            <input
                                type="checkbox"
                                checked={sinCita}
                                onChange={(e) => {
                                    setSinCita(e.target.checked);
                                    setPagina(1);
                                }}
                            />
                            Solo sin cita próxima
                        </label>
                        <button
                            type="button"
                            disabled={ocupado || visibles.length === 0}
                            onClick={descargar}
                            className={`${BOTON} ml-auto`}
                        >
                            Descargar en Excel ({visibles.length})
                        </button>
                    </div>

                    <ul className="space-y-3">
                        {visibles.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA).map((f) => (
                            <Persona key={f.id} f={f} />
                        ))}
                        {visibles.length === 0 && (
                            <li className={`${TARJETA} p-8 text-center text-zinc-500`}>No hay personas con este filtro.</li>
                        )}
                    </ul>

                    {paginas > 1 && (
                        <nav className="flex items-center justify-between text-sm text-zinc-500" aria-label="Páginas">
                            <button type="button" className={BOTON} disabled={actual === 1} onClick={() => setPagina(actual - 1)}>
                                Anterior
                            </button>
                            Página {actual} de {paginas}
                            <button type="button" className={BOTON} disabled={actual === paginas} onClick={() => setPagina(actual + 1)}>
                                Siguiente
                            </button>
                        </nav>
                    )}
                    <p className="text-xs text-zinc-500">
                        «Recibido, sin validar»: el laboratorio lo registró y no confirmó el resultado. No se cuenta
                        como pendiente; antes de decirle al paciente que le falta, pregúntele al laboratorio.
                    </p>
                    <p className="text-xs text-zinc-500">
                        «Revisar primero» son valores del listado de la EPS (presión de 180/110 o más, glicosilada de 9 o más
                        en diabéticos, filtración renal menor de 60 sin enfermedad renal). No es un diagnóstico: los
                        confirma un médico.
                    </p>
                </>
            )}
        </div>
    );
}

function Persona({ f }: { f: FilaCronico }) {
    const fuente = f.control.fuente === 'HOSPITAL' ? 'según el hospital' : 'según el listado';
    return (
        <li className={`${TARJETA} p-4`}>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <strong className="text-zinc-900 dark:text-white">{f.nombre || 'Sin nombre en el listado'}</strong>
                <span className="font-mono text-sm text-zinc-500">{f.documento}</span>
                <span className="text-sm text-zinc-500">{f.celular ? `📱 ${f.celular}` : 'Sin celular'}</span>
                <span className="text-sm text-zinc-500">{condiciones(f)}</span>
                {!f.consultadoEn && <span className="text-xs text-amber-700 dark:text-amber-300">⏳ sin consultar en el hospital</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR[f.control.estado]}`}>
                    Control: {CONTROL_EN_TEXTO[f.control.estado]}
                </span>
                {f.control.fecha && (
                    <span className="text-zinc-600 dark:text-zinc-300">
                        último el {dia(f.control.fecha)}, {fuente}
                    </span>
                )}
                {f.proximaCita && (
                    <span className="text-sky-700 dark:text-sky-300">
                        📅 {formatAppointmentCompact(f.proximaCita.fechaIso)} · {f.proximaCita.servicio}
                    </span>
                )}
            </div>
            {f.avisos.length > 0 && (
                <p className="mt-2 text-sm font-medium text-rose-700 dark:text-rose-300">⚠️ {f.avisos.join(' · ')}</p>
            )}
            <ul className="mt-3 flex flex-wrap gap-2">
                {f.examenes.map((e) => (
                    <li key={e.clave} className={`rounded-lg px-2 py-1 text-xs ${COLOR[e.estado]}`}>
                        <strong>{EXAMENES_CRONICOS.find((x) => x.clave === e.clave)?.nombre}</strong>:{' '}
                        {EXAMEN_EN_TEXTO[e.estado]}
                        {e.estado === 'RECIBIDO' ? ` · ${dia(e.recibido)}` : e.realizado && ` · ${dia(e.realizado)}`}
                        {e.estado === 'ORDENADO' && ` · pedido el ${dia(e.ordenado)}`}
                    </li>
                ))}
            </ul>
        </li>
    );
}
