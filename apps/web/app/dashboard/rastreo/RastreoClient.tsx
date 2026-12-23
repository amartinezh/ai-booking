'use client';

import Link from 'next/link';
import { useEffect, useId, useState, useTransition } from 'react';
import {
    CalendarDays,
    ChevronDown,
    FolderOpen,
    History,
    Hospital,
    IdCard,
    MessageCircle,
    MessageCircleQuestionMark,
    ScanSearch,
    Search,
    ShieldCheck,
    Smartphone,
} from 'lucide-react';
import { MOTIVOS_CONSULTA, MAX_NOTA_MOTIVO } from '@agenia/shared';
import {
    abrirExpedienteAction,
    buscarPacientesAction,
    enviarConfirmacionHisAction,
    iniciarConsultaHisAction,
    investigarCupoHisAction,
    opcionesCupoHisAction,
} from '@/app/actions/rastreo';
import type {
    CandidatoRastreo,
    ExpedienteA,
    ExpedienteB,
    OpcionMedico,
    ResultadoBusqueda,
} from '@/lib/rastreo/tipos';
import { Avatar, BOTON_LLENO, BOTON_SUAVE, Dato, Encabezado, Marca } from '../components/medico/piezas';
import ExpedienteVista from './components/ExpedienteVista';
import ExpedienteBVista from './components/ExpedienteBVista';

/**
 * Rastreo de paciente (docs/PLAN_RASTREO_PACIENTE.md §4).
 *
 * Dos opciones separadas, como pidió el plan: "Dice que agendó" (A) y "Lo
 * agendaron en el HIS" (B, solo con espejo). La pantalla no decide qué puede ver
 * cada rol: eso lo hace el servidor; aquí solo se muestra lo que llega.
 */

export interface OrganizacionElegible {
    id: string;
    name: string;
    conEspejo: boolean;
}

interface Props {
    /** SUPER_ADMIN elige clínica; los demás roles operan sobre la de su token. */
    esSuperAdmin: boolean;
    organizaciones?: OrganizacionElegible[];
    /** ¿La clínica del usuario tiene espejo con un HIS? (ignorado para SUPER_ADMIN: depende de la elegida). */
    conEspejo: boolean;
    /** ¿Este rol puede investigar citas del HIS (escenario B)? */
    puedeModoB: boolean;
    /** Enlace a la bitácora de consultas, si el rol la puede ver. */
    hrefConsultas: string | null;
}

const CAMPO =
    'h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white';
const ETIQUETA = 'mb-1 block text-sm font-semibold text-zinc-900 dark:text-zinc-100';
const PESTANA = 'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors';
const PESTANA_ELEGIDA = 'bg-blue-700 text-white shadow-sm';
const PESTANA_LIBRE = 'bg-white text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700 dark:hover:bg-zinc-800';

type Vista = 'FORMULARIO' | 'CANDIDATOS' | 'EXPEDIENTE_A' | 'EXPEDIENTE_B';
type Modo = 'A' | 'B';

const COINCIDE_POR: Record<CandidatoRastreo['coincidePor'], string> = {
    CEDULA: 'por cédula',
    TELEFONO: 'por teléfono',
    BSUID: 'por BSUID',
    NOMBRE: 'por nombre',
};

function Pantalla({
    esSuperAdmin,
    organizaciones = [],
    conEspejo,
    puedeModoB,
    organizationId,
}: Props & { organizationId: string }) {
    const id = useId();
    const [pendiente, startTransition] = useTransition();

    const [modoElegido, setModo] = useState<Modo>('A');
    const [vista, setVista] = useState<Vista>('FORMULARIO');
    const [error, setError] = useState<string | null>(null);

    const [motivo, setMotivo] = useState('');
    const [nota, setNota] = useState('');

    // A
    const [consulta, setConsulta] = useState('');
    const [captura, setCaptura] = useState({ fecha: '', hora: '', medico: '' });
    const [busqueda, setBusqueda] = useState<ResultadoBusqueda | null>(null);
    const [expedienteA, setExpedienteA] = useState<ExpedienteA | null>(null);

    // B
    const [documento, setDocumento] = useState('');
    const [medicos, setMedicos] = useState<OpcionMedico[] | null>(null);
    const [medicoClave, setMedicoClave] = useState('');
    const [fechaB, setFechaB] = useState('');
    const [horaB, setHoraB] = useState('');
    const [expedienteB, setExpedienteB] = useState<ExpedienteB | null>(null);

    const clinica = esSuperAdmin ? organizaciones.find((o) => o.id === organizationId) : undefined;
    const clinicaConEspejo = esSuperAdmin ? !!clinica?.conEspejo : conEspejo;
    const hayModoB = puedeModoB && clinicaConEspejo;
    const orgParaServidor = esSuperAdmin ? organizationId : null;
    // Sin espejo no hay opción B: se DERIVA, no se sincroniza con un efecto.
    const modo: Modo = hayModoB ? modoElegido : 'A';

    // Las opciones de médico del HIS se cargan al abrir la pestaña B.
    useEffect(() => {
        if (modo !== 'B' || !hayModoB || medicos !== null) return;
        if (esSuperAdmin && !organizationId) return;
        let vigente = true;
        opcionesCupoHisAction({ organizationId: orgParaServidor }).then((r) => {
            if (!vigente) return;
            if (r.success) setMedicos(r.data.medicos);
            else setError(r.error);
        });
        return () => {
            vigente = false;
        };
    }, [modo, hayModoB, medicos, esSuperAdmin, organizationId, orgParaServidor]);

    const validarComun = (): string | null => {
        if (esSuperAdmin && !organizationId) return 'Elige la organización que vas a consultar.';
        if (!motivo) return 'Elige el motivo de la consulta.';
        if (motivo === 'OTRO' && nota.trim().length < 5) return 'Explica el motivo en la nota (al menos 5 caracteres).';
        return null;
    };

    const buscar = (e: React.FormEvent) => {
        e.preventDefault();
        const problema = validarComun() ?? (consulta.trim() ? null : 'Escribe una cédula, un teléfono, un BSUID o un nombre y apellido.');
        if (problema) return setError(problema);
        setError(null);
        startTransition(async () => {
            const r = await buscarPacientesAction({ organizationId: orgParaServidor, consulta, motivo, nota });
            if (!r.success) return setError(r.error);
            setBusqueda(r.data);
            setVista('CANDIDATOS');
        });
    };

    const abrir = (c: CandidatoRastreo) => {
        setError(null);
        startTransition(async () => {
            const r = await abrirExpedienteAction({
                organizationId: orgParaServidor,
                sujeto: c.tipo === 'PACIENTE' ? { tipo: 'PACIENTE', id: c.id } : { tipo: 'REMITENTE', whatsappId: c.id },
                motivo,
                nota,
                captura,
            });
            if (!r.success) return setError(r.error);
            setExpedienteA(r.data);
            setVista('EXPEDIENTE_A');
        });
    };

    const investigar = (e: React.FormEvent) => {
        e.preventDefault();
        const problema =
            validarComun() ??
            (!documento.trim() ? 'Escribe la cédula del paciente.' : null) ??
            (!medicoClave ? 'Elige el médico del HIS.' : null) ??
            (!fechaB || !horaB ? 'Indica la fecha y la hora de la cita en el HIS.' : null);
        if (problema) return setError(problema);
        setError(null);
        startTransition(async () => {
            const r = await investigarCupoHisAction({
                organizationId: orgParaServidor,
                documento,
                medicoClave,
                fecha: fechaB,
                hora: horaB,
                motivo,
                nota,
            });
            if (!r.success) return setError(r.error);
            setExpedienteB(r.data);
            setVista('EXPEDIENTE_B');
        });
    };

    // ── Consulta en vivo al HIS (Fase 2) ───────────────────────
    // La pantalla sabe el motivo y lo que se escribió; el panel solo pide y espera.
    // Al llegar la respuesta se REABRE el expediente con los ids, para que los
    // veredictos los calcule el servidor con lo que respondió el hospital.
    const consultaHisA =
        expedienteA?.identidad
            ? {
                  iniciar: () =>
                      iniciarConsultaHisAction({
                          organizationId: orgParaServidor,
                          modo: 'A',
                          pacienteId: expedienteA.identidad!.pacienteId,
                          motivo,
                          nota,
                      }),
                  aplicar: async (ids: string[]) => {
                      const r = await abrirExpedienteAction({
                          organizationId: orgParaServidor,
                          sujeto: expedienteA.sujeto,
                          motivo,
                          nota,
                          captura,
                          consultaHisIds: ids,
                      });
                      if (!r.success) return r.error;
                      setExpedienteA(r.data);
                      return null;
                  },
              }
            : undefined;

    const consultaHisB = expedienteB
        ? {
              iniciar: () =>
                  iniciarConsultaHisAction({
                      organizationId: orgParaServidor,
                      modo: 'B',
                      documento,
                      medicoClave,
                      fecha: fechaB,
                      hora: horaB,
                      motivo,
                      nota,
                  }),
              aplicar: async (ids: string[]) => {
                  const r = await investigarCupoHisAction({
                      organizationId: orgParaServidor,
                      documento,
                      medicoClave,
                      fecha: fechaB,
                      hora: horaB,
                      motivo,
                      nota,
                      consultaHisIds: ids,
                  });
                  if (!r.success) return r.error;
                  setExpedienteB(r.data);
                  return null;
              },
          }
        : undefined;

    // «Enviar confirmación por WhatsApp» (escenario B, §12 #7): con el mismo motivo.
    const enviarConfirmacionB = expedienteB
        ? (datos: { pacienteId: string; slotId: string; verificacion: 'HIS_EN_VIVO' | 'FUNCIONARIO' }) =>
              enviarConfirmacionHisAction({ organizationId: orgParaServidor, ...datos, motivo, nota })
        : undefined;

    const volverAlFormulario = () => {
        setVista('FORMULARIO');
        setError(null);
    };

    const cambiarModo = (m: Modo) => {
        setModo(m);
        setVista('FORMULARIO');
        setError(null);
    };

    return (
        <div className="space-y-6">
            {error && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                    {error}
                </p>
            )}

            {vista === 'FORMULARIO' || vista === 'CANDIDATOS' ? (
                <>
                    <div role="tablist" aria-label="Qué vas a investigar" className="flex flex-wrap gap-2">
                        <button
                            role="tab"
                            type="button"
                            aria-selected={modo === 'A'}
                            onClick={() => cambiarModo('A')}
                            className={`${PESTANA} ${modo === 'A' ? PESTANA_ELEGIDA : PESTANA_LIBRE}`}
                        >
                            <MessageCircleQuestionMark aria-hidden className="h-4 w-4" />
                            Dice que agendó
                        </button>
                        {hayModoB && (
                            <button
                                role="tab"
                                type="button"
                                aria-selected={modo === 'B'}
                                onClick={() => cambiarModo('B')}
                                className={`${PESTANA} ${modo === 'B' ? PESTANA_ELEGIDA : PESTANA_LIBRE}`}
                            >
                                <Hospital aria-hidden className="h-4 w-4" />
                                Lo agendaron en el HIS
                            </button>
                        )}
                    </div>

                    <form onSubmit={modo === 'A' ? buscar : investigar} className="space-y-5 rounded-2xl bg-white p-5 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                        {modo === 'A' ? (
                            <>
                                <div>
                                    <label htmlFor={`${id}-q`} className={ETIQUETA}>
                                        Cédula, teléfono, BSUID o nombre y apellido
                                    </label>
                                    <div className="relative">
                                        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
                                        <input
                                            id={`${id}-q`}
                                            className={`${CAMPO} h-12 pl-11 text-base`}
                                            value={consulta}
                                            onChange={(e) => setConsulta(e.target.value)}
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                                    Le agendaron la cita en el HIS y no le aparece en WhatsApp. Con la cédula y el médico, la fecha y la hora que muestra el HIS, AgenIA revisa qué aviso recibió del hospital para ese cupo.
                                </p>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor={`${id}-doc`} className={ETIQUETA}>
                                            Cédula del paciente
                                        </label>
                                        <input id={`${id}-doc`} inputMode="numeric" className={CAMPO} value={documento} onChange={(e) => setDocumento(e.target.value)} autoComplete="off" />
                                    </div>
                                    <div>
                                        <label htmlFor={`${id}-med`} className={ETIQUETA}>
                                            Médico del HIS
                                        </label>
                                        <select id={`${id}-med`} className={CAMPO} value={medicoClave} onChange={(e) => setMedicoClave(e.target.value)} disabled={medicos === null}>
                                            <option value="">{medicos === null ? 'Cargando médicos…' : 'Elige el médico…'}</option>
                                            {(medicos ?? []).map((m) => (
                                                <option key={m.clave} value={m.clave}>
                                                    {m.etiqueta}
                                                    {m.homologado ? '' : ' (no homologado)'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor={`${id}-fb`} className={ETIQUETA}>
                                            Fecha de la cita en el HIS
                                        </label>
                                        <input id={`${id}-fb`} type="date" className={CAMPO} value={fechaB} onChange={(e) => setFechaB(e.target.value)} />
                                    </div>
                                    <div>
                                        <label htmlFor={`${id}-hb`} className={ETIQUETA}>
                                            Hora de la cita en el HIS
                                        </label>
                                        <input id={`${id}-hb`} type="time" className={CAMPO} value={horaB} onChange={(e) => setHoraB(e.target.value)} />
                                    </div>
                                </div>
                            </>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor={`${id}-motivo`} className={ETIQUETA}>
                                    Motivo de la consulta (obligatorio)
                                </label>
                                <select id={`${id}-motivo`} className={CAMPO} value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                                    <option value="">Elige el motivo…</option>
                                    {MOTIVOS_CONSULTA.map((m) => (
                                        <option key={m.codigo} value={m.codigo}>
                                            {m.etiqueta}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label htmlFor={`${id}-nota`} className={ETIQUETA}>
                                    Nota {motivo === 'OTRO' ? '(obligatoria)' : '(opcional)'}
                                </label>
                                <input id={`${id}-nota`} className={CAMPO} value={nota} maxLength={MAX_NOTA_MOTIVO} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: número de PQRS" />
                            </div>
                        </div>

                        {modo === 'A' && (
                            <details className="group rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
                                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                                    <Smartphone aria-hidden className="h-4 w-4 text-zinc-500" />
                                    <ChevronDown aria-hidden className="order-last ml-auto h-4 w-4 transition-transform group-open:rotate-180" />
                                    Datos de la captura de pantalla (opcional)
                                </summary>
                                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                    Lo que muestra la captura. AgenIA lo compara con las citas registradas; no se guarda la imagen.
                                </p>
                                <div className="mt-2 grid gap-3 sm:grid-cols-3">
                                    <div>
                                        <label htmlFor={`${id}-cf`} className={ETIQUETA}>
                                            Fecha
                                        </label>
                                        <input id={`${id}-cf`} type="date" className={CAMPO} value={captura.fecha} onChange={(e) => setCaptura({ ...captura, fecha: e.target.value })} />
                                    </div>
                                    <div>
                                        <label htmlFor={`${id}-ch`} className={ETIQUETA}>
                                            Hora
                                        </label>
                                        <input id={`${id}-ch`} type="time" className={CAMPO} value={captura.hora} onChange={(e) => setCaptura({ ...captura, hora: e.target.value })} />
                                    </div>
                                    <div>
                                        <label htmlFor={`${id}-cm`} className={ETIQUETA}>
                                            Médico o servicio
                                        </label>
                                        <input id={`${id}-cm`} className={CAMPO} value={captura.medico} onChange={(e) => setCaptura({ ...captura, medico: e.target.value })} />
                                    </div>
                                </div>
                            </details>
                        )}

                        <button type="submit" className={`${BOTON_LLENO} h-11 px-6`} disabled={pendiente}>
                            <Search aria-hidden className="h-4 w-4" />
                            {pendiente ? 'Consultando…' : modo === 'A' ? 'Buscar' : 'Investigar'}
                        </button>
                    </form>

                    {vista === 'CANDIDATOS' && busqueda && (
                        <Candidatos busqueda={busqueda} pendiente={pendiente} onAbrir={abrir} />
                    )}
                </>
            ) : vista === 'EXPEDIENTE_A' && expedienteA ? (
                <ExpedienteVista
                    data={expedienteA}
                    motivo={motivo}
                    nota={nota}
                    organizationId={orgParaServidor}
                    onVolver={() => setVista('CANDIDATOS')}
                    consultaHis={consultaHisA}
                />
            ) : vista === 'EXPEDIENTE_B' && expedienteB ? (
                <ExpedienteBVista
                    data={expedienteB}
                    onVolver={volverAlFormulario}
                    organizationId={orgParaServidor}
                    consultaHis={consultaHisB}
                    enviarConfirmacion={enviarConfirmacionB}
                />
            ) : null}
        </div>
    );
}

/**
 * Contenedor: el encabezado y —solo para SUPER_ADMIN— el selector de
 * organización. La `Pantalla` lleva `key={organizationId}`: cambiar de clínica la
 * REMONTA y descarta todo lo cargado (búsquedas, expediente, médicos del HIS).
 * Así no hay forma de mezclar datos de dos clínicas en pantalla, y no hace falta
 * un efecto que "sincronice" el estado a mano.
 */
export default function RastreoClient(props: Props) {
    const id = useId();
    const { esSuperAdmin, organizaciones = [], hrefConsultas } = props;
    const [organizationId, setOrganizationId] = useState<string>('');

    return (
        <div className="mx-auto w-full max-w-5xl space-y-6">
            <Encabezado
                icono={ScanSearch}
                titulo="Rastreo de paciente"
                accion={
                    hrefConsultas && (
                        <Link href={hrefConsultas} className={BOTON_SUAVE}>
                            <History aria-hidden className="h-4 w-4" /> Ver las consultas registradas
                        </Link>
                    )
                }
            >
                Cuando el paciente dice que pidió la cita y no aparece: qué consta, qué no se sabe y qué hacer. Cada consulta queda registrada.
            </Encabezado>

            {esSuperAdmin && (
                <div>
                    <label htmlFor={`${id}-org`} className={ETIQUETA}>
                        Organización a consultar
                    </label>
                    <select id={`${id}-org`} className={CAMPO} value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
                        <option value="">Elige una organización…</option>
                        {organizaciones.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name}
                                {o.conEspejo ? ' · con espejo' : ''}
                            </option>
                        ))}
                    </select>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        No hay búsqueda entre organizaciones: cada clínica es un mundo aparte.
                    </p>
                </div>
            )}

            <Pantalla key={organizationId} {...props} organizationId={organizationId} />
        </div>
    );
}

function Candidatos({
    busqueda,
    pendiente,
    onAbrir,
}: {
    busqueda: ResultadoBusqueda;
    pendiente: boolean;
    onAbrir: (c: CandidatoRastreo) => void;
}) {
    const { candidatos, hayMas } = busqueda;
    return (
        <section aria-label="Resultados" className="space-y-3">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                {candidatos.length === 0
                    ? 'No se encontró a nadie'
                    : `${candidatos.length} ${candidatos.length === 1 ? 'resultado' : 'resultados'}${hayMas ? ' — hay más, afina la búsqueda' : ''}`}
            </h2>
            {candidatos.length === 0 && (
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Que no aparezca no prueba que el paciente no exista: pudo escribir con otro número u otra cédula. Prueba con otro dato.
                </p>
            )}
            <ul className="space-y-2">
                {candidatos.map((c) => (
                    <li key={`${c.tipo}-${c.id}`} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                        <Avatar nombre={c.tipo === 'REMITENTE' ? '#' : (c.nombre ?? '')} />
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 font-semibold text-zinc-900 dark:text-white">
                                <span>{c.tipo === 'REMITENTE' ? 'Número sin perfil' : c.nombre}</span>
                                <Marca tono="azul">{COINCIDE_POR[c.coincidePor]}</Marca>
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
                                {c.documento && <Dato icono={IdCard} etiqueta="Documento">{c.documento}</Dato>}
                                {c.contacto && <Dato icono={MessageCircle} etiqueta="WhatsApp">{c.contacto}</Dato>}
                                {c.eps && <Dato icono={ShieldCheck} etiqueta="EPS">{c.eps}</Dato>}
                                <Dato icono={CalendarDays} etiqueta="Citas">
                                    {c.tipo === 'PACIENTE' ? `${c.citas} ${c.citas === 1 ? 'cita' : 'citas'}` : 'solo aparece en las conversaciones'}
                                </Dato>
                            </p>
                        </div>
                        <button type="button" onClick={() => onAbrir(c)} disabled={pendiente} className={BOTON_LLENO}>
                            <FolderOpen aria-hidden className="h-4 w-4" />
                            Abrir expediente
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
