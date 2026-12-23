'use client';

import { useMemo, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import {
    LIMITES_ATENCION,
    PLANTILLAS_CNT,
    aplicarPropuesta,
    avisosDeAlergia,
    campoAplica,
    contenidoNuevo,
    edadEnAnios,
    esAutomatico,
    nombreDeLoLlenado,
    ordenDelExamen,
    plantillaAtencion,
    resolverDiferencia,
    revisarAtencion,
    revisarCronico,
    valoresCompletos,
    type AlergiaRegistrada,
    type AlertaCronica,
    type CampoPlantilla,
    type ContenidoAtencion,
    type DiagnosticoAtencion,
    type DiferenciaIa,
    type ExamenCronico,
    type SexoPaciente,
} from '@agenia/shared';
import { formatAppointmentShort, formatDateShort, formatTimeOnly } from '@/lib/date';
import {
    descartarAtencionAction,
    reabrirAtencionAction,
    terminarAtencionAction,
    type DatosDeLaAtencion,
} from '@/app/actions/atencion-medica';
import type { antecedentesDeLaCitaAction } from '@/app/actions/historia-hospital';
import Antecedentes from '../../../historia/[citaId]/components/Antecedentes';
import AvisoCronico from '../../../historia/[citaId]/components/AvisoCronico';
import CampoCnt, { GrupoDeOpciones } from './CampoCnt';
import Ordenes, { Diagnosticos } from './Ordenes';
import PanelAsistente, { BotonDictar } from './PanelAsistente';
import { useAsistente } from './useAsistente';
import { BOTON, CAJA, ETIQUETA, LlenadoPorIa, Problemas, Seccion } from './piezas';
import { useAutoguardado } from './useAutoguardado';

const SIN_ALERGIAS: AlergiaRegistrada[] = [];
const DX_PRINCIPAL = 12;
/** La única plantilla que el hospital cuenta como control de crónicos. */
const CONTROL_CRONICOS = 844;
const DX = new Set([12, 13, 14, 15]);

/** Los campos seguidos de una misma sección. Una sección puede volver a salir más abajo. */
function bloques(campos: CampoPlantilla[]): CampoPlantilla[][] {
    const r: CampoPlantilla[][] = [];
    for (const c of campos) {
        if (r.at(-1)?.[0].seccion === c.seccion) r.at(-1)!.push(c);
        else r.push([c]);
    }
    return r;
}

/** Lo que llenó la IA y el médico cambió ya está mirado: se le quita la marca. */
function sinLoCambiado(antes: ContenidoAtencion, nuevo: ContenidoAtencion): ContenidoAtencion {
    if (!nuevo.porRevisar?.length || nuevo.porRevisar !== antes.porRevisar) return nuevo;
    const igual = (donde: string) => {
        const i = Number(donde.replace('campo-', ''));
        if (Number.isInteger(i))
            return antes.valores[i] === nuevo.valores[i] && antes.noTomados.includes(i) === nuevo.noTomados.includes(i);
        return antes[donde as keyof ContenidoAtencion] === nuevo[donde as keyof ContenidoAtencion];
    };
    const porRevisar = nuevo.porRevisar.filter(igual);
    return porRevisar.length === nuevo.porRevisar.length ? nuevo : { ...nuevo, porRevisar };
}

/** Lo pendiente, en pocas palabras: va en la barra de abajo. */
function resumenCronico(a: AlertaCronica): string {
    const examenes = a.examenes.filter((e) => e.falta).length;
    return [
        ...(examenes > 0 ? [examenes === 1 ? 'falta 1 examen' : `faltan ${examenes} exámenes`] : []),
        ...(a.pendientes.length > (examenes > 0 ? 1 : 0) ? ['tratamiento por renovar'] : []),
    ].join(' y ');
}

function irA(donde: string) {
    // Las órdenes se marcan por lista: se va al primer renglón.
    const el = document.getElementById(donde) ?? document.getElementById(`${donde}-0`);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
}

export default function AtencionClient({
    citaId,
    datos,
    conHistoria,
    antecedentes = null,
}: {
    citaId: string;
    datos: DatosDeLaAtencion;
    conHistoria: boolean;
    /** `null` = la historia del hospital está apagada. */
    antecedentes?: Awaited<ReturnType<typeof antecedentesDeLaCitaAction>> | null;
}) {
    const { hoy, atencion } = datos;
    const paciente = {
        ...datos.paciente,
        // Una fecha imposible en AgenIA (futura) es como no tenerla: la completa el médico.
        fechaNacimiento: edadEnAnios(datos.paciente.fechaNacimiento, hoy) === null ? null : datos.paciente.fechaNacimiento,
    };
    const [plantillaCodigo, setPlantillaCodigo] = useState(atencion?.plantilla ?? null);
    const [contenido, setContenido] = useState<ContenidoAtencion | null>(
        // Lo que AgenIA sabe del paciente manda; lo demás lo completó el médico.
        atencion && {
            ...atencion.contenido,
            paciente: {
                sexo: paciente.sexo ?? atencion.contenido.paciente.sexo,
                fechaNacimiento: paciente.fechaNacimiento ?? atencion.contenido.paciente.fechaNacimiento,
            },
        },
    );
    // Lo más nuevo, para lo que llega después de esperar a la IA: el médico pudo seguir escribiendo.
    const ultimo = useRef(contenido);
    const [terminadaIso, setTerminadaIso] = useState(atencion?.estado === 'FINISHED' ? atencion.terminadaIso : null);
    const [reviso, setReviso] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [panelAbierto, setPanelAbierto] = useState(false);
    const guardado = useAutoguardado(citaId, { revision: atencion?.revision ?? 0, iso: atencion?.guardadaIso ?? null });

    const plantilla = plantillaCodigo === null ? null : plantillaAtencion(plantillaCodigo);
    const registradas = antecedentes?.success ? antecedentes.datos.alergias : SIN_ALERGIAS;
    const ficha = antecedentes?.success ? antecedentes.datos.cronico : null;
    const cronico = useMemo(() => ficha && revisarCronico(ficha, contenido), [ficha, contenido]);
    const calculado = useMemo(() => {
        if (!plantilla || !contenido) return null;
        const alergias = avisosDeAlergia(plantilla, contenido, registradas, formatDateShort);
        const revision = revisarAtencion(plantilla, contenido, hoy);
        return {
            valores: valoresCompletos(plantilla, contenido, hoy),
            alergias,
            revision: { ...revision, avisos: [...alergias, ...revision.avisos] },
            bloques: bloques(plantilla.campos.filter((c) => campoAplica(plantilla, c, contenido, hoy))),
        };
    }, [plantilla, contenido, hoy, registradas]);

    const empezar = (codigo: number) => {
        const nuevo = contenidoNuevo({ sexo: paciente.sexo, fechaNacimiento: paciente.fechaNacimiento });
        setPlantillaCodigo(codigo);
        ultimo.current = nuevo;
        setContenido(nuevo);
        guardado.cambio(codigo, nuevo);
    };
    const cambiar = (parte: Partial<ContenidoAtencion>) => {
        const antes = ultimo.current;
        if (!antes || plantillaCodigo === null) return;
        const nuevo = sinLoCambiado(antes, { ...antes, ...parte });
        ultimo.current = nuevo;
        setContenido(nuevo);
        guardado.cambio(plantillaCodigo, nuevo);
    };
    // Se lee al llegar la respuesta de la IA, no al pedirla.
    const cerrada = useRef(atencion?.estado === 'FINISHED');
    const asistente = useAsistente({
        citaId,
        plantilla,
        guardar: guardado.guardar,
        aplicar: (propuesta) => {
            const antes = ultimo.current;
            if (!plantilla || !antes || cerrada.current) return null;
            const r = aplicarPropuesta(plantilla, antes, propuesta);
            if (r.llenados.length > 0) cambiar(r.contenido);
            return { ...r, contenido: ultimo.current ?? r.contenido, antes };
        },
    });
    const enOrden = async (tarea: () => Promise<void>) => {
        setError(null);
        setOcupado(true);
        try {
            await tarea();
        } catch {
            setError('No se pudo contactar al servidor.');
        } finally {
            setOcupado(false);
        }
    };

    const detenido = terminadaIso !== null || guardado.estado.tipo === 'conflicto';
    const ordenarExamenes = (claves: ExamenCronico[]) => {
        const antes = ultimo.current;
        if (!ficha || !antes || detenido) return;
        // Un renglón en blanco no es una orden: se aprovecha el sitio.
        const escritos = antes.examenes.filter((e) => e.nombre.trim());
        const nuevos = claves.slice(0, LIMITES_ATENCION.renglones - escritos.length).map((c) => ordenDelExamen(ficha, c));
        if (nuevos.length > 0) cambiar({ examenes: [...escritos, ...nuevos] });
    };
    const controlPendiente = !!cronico?.enPrograma && cronico.control.estado !== 'AL_DIA';

    const encabezado = (
        <header className="space-y-3">
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>ENSAYO: esto no vale como historia clínica.</strong> Lo que escriba queda solo en AgenIA, no llega al
                hospital y no le llega al paciente. Atienda y firme en el sistema del hospital, como siempre.
            </p>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{paciente.nombre}</h1>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300">
                        Documento {paciente.documento} · Cita {formatAppointmentShort(datos.cita.inicioIso)}
                        {datos.cita.servicio && ` · ${datos.cita.servicio}`}
                    </p>
                </div>
                {conHistoria && (
                    <a href={`/dashboard/historia/${citaId}`} target="_blank" rel="noopener noreferrer" className={BOTON}>
                        Historia del hospital ↗
                    </a>
                )}
            </div>
            {antecedentes?.success && (
                <AvisoCronico
                    ficha={ficha}
                    alerta={cronico}
                    onOrdenar={contenido && !detenido ? ordenarExamenes : undefined}
                    nota={
                        !controlPendiente || detenido || plantillaCodigo === CONTROL_CRONICOS
                            ? null
                            : plantillaCodigo === null
                              ? 'Si hoy le va a hacer el control, elija «Control de crónicos».'
                              : 'Está llenando una consulta externa: el hospital no la cuenta como control de crónicos.'
                    }
                />
            )}
            {antecedentes && <Antecedentes res={antecedentes} />}
            {!datos.asistenteIa && (
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                    El dictado por voz y el asistente de IA están apagados. Los enciende el Administrador en Espejo → Resumen de la atención.
                </p>
            )}
        </header>
    );
    const panel = datos.asistenteIa && (
        <PanelAsistente
            asistente={asistente}
            contenido={plantilla ? contenido : null}
            soloLectura={detenido}
            abierto={panelAbierto}
            onCerrar={() => setPanelAbierto(false)}
            onIr={(donde) => {
                setPanelAbierto(false);
                irA(donde);
            }}
            onDeshacer={(item) => {
                cambiar({ ...item.antes, porRevisar: item.antes.porRevisar ?? [] });
                asistente.quitar(item.id);
            }}
            onResolver={(item, d: DiferenciaIa, como) => {
                if (como !== 'dejar' && plantilla && ultimo.current && !detenido) cambiar(resolverDiferencia(plantilla, ultimo.current, d, como));
                asistente.quitarDiferencia(item.id, d.donde);
            }}
            onDiagnostico={(d: DiagnosticoAtencion) => {
                const escritos = (ultimo.current?.diagnosticos ?? []).filter((x) => x.nombre.trim());
                if (escritos.some((x) => (d.codigo ? x.codigo === d.codigo : x.nombre === d.nombre))) return 'ya';
                if (escritos.length > LIMITES_ATENCION.diagnosticosRelacionados) return 'lleno';
                cambiar({ diagnosticos: [...escritos, d] });
                return 'puesto';
            }}
        />
    );

    if (!plantilla || !contenido || !calculado)
        return (
            <>
                {encabezado}
                <Seccion titulo="¿Qué consulta es?">
                    <div className="flex flex-wrap gap-3">
                        {PLANTILLAS_CNT.map((p) => (
                            <button key={p.codigo} type="button" onClick={() => empezar(p.codigo)} className={BOTON}>
                                {p.nombre}
                            </button>
                        ))}
                    </div>
                </Seccion>
                {panel}
            </>
        );

    const porRevisar = contenido.porRevisar ?? [];
    const revisado = (donde: string[]) => cambiar({ porRevisar: porRevisar.filter((x) => !donde.includes(x)) });
    const { valores, revision, alergias } = calculado;
    const terminada = terminadaIso !== null;
    // Un campo vacío solo se reclama después de pedir la revisión; uno mal escrito, de una vez.
    const de = (donde: string) => ({
        errores: revision.errores.filter((p) => p.donde === donde && (reviso || !!valores[donde.replace('campo-', '')])),
        avisos: revision.avisos.filter((p) => p.donde === donde),
    });

    const poner = (indice: number, valor: string) => {
        const v = { ...contenido.valores };
        if (valor) v[indice] = valor;
        else delete v[indice];
        cambiar({ valores: v });
    };
    const elegir = (opciones: CampoPlantilla[], indice: number | null) => {
        const v = { ...contenido.valores };
        for (const o of opciones) delete v[o.indice];
        if (indice !== null) v[indice] = '1';
        cambiar({ valores: v });
    };
    const noTomar = (indice: number, si: boolean) =>
        cambiar({ noTomados: si ? [...contenido.noTomados, indice] : contenido.noTomados.filter((x) => x !== indice) });

    const edad = edadEnAnios(contenido.paciente.fechaNacimiento, hoy);
    // Lo que CNT copia solo del paciente y de la cita. Lo que AgenIA no tiene lo pone CNT.
    const copiado: Record<number, string | null> = {
        1: paciente.nombre,
        2: paciente.direccion,
        3: paciente.telefono,
        4: contenido.paciente.sexo === 'F' ? 'Femenino' : contenido.paciente.sexo === 'M' ? 'Masculino' : null,
        10: edad === null ? null : `${edad} años`,
        16: paciente.documento,
        17: hoy.split('-').reverse().join('/'),
        18: formatTimeOnly(datos.cita.inicioIso),
        20: paciente.eps,
        107: contenido.paciente.fechaNacimiento?.split('-').reverse().join('/') ?? null,
    };

    const terminar = () =>
        enOrden(async () => {
            setReviso(true);
            if (revision.errores.length > 0) return irA(revision.errores[0].donde);
            // Avisa y no impide: lo decide el médico.
            if (cronico && cronico.pendientes.length > 0 && !window.confirm(`Paciente crónico. ${cronico.pendientes.join('\n\n')}\n\n¿Terminar así?`))
                return irA('aviso-cronico');
            // Se manda siempre: los datos del paciente pudieron completarse en AgenIA después.
            guardado.cambio(plantilla.codigo, contenido);
            if (!(await guardado.guardar())) return setError('No se pudo guardar, así que no se terminó.');
            const r = await terminarAtencionAction(citaId, guardado.leerRevision());
            if (!r.success) return setError(r.revision?.errores[0]?.texto ?? r.error);
            guardado.ponerRevision(r.datos.revision);
            cerrada.current = true;
            setTerminadaIso(r.datos.terminadaIso);
        });
    const reabrir = () =>
        enOrden(async () => {
            const r = await reabrirAtencionAction(citaId, guardado.leerRevision());
            if (!r.success) return setError(r.error);
            guardado.ponerRevision(r.datos.revision);
            cerrada.current = false;
            setTerminadaIso(null);
        });
    const descartar = () =>
        enOrden(async () => {
            if (!window.confirm('¿Borrar esta atención de ensayo? No se puede recuperar.')) return;
            // Un autoguardado en camino la volvería a crear después de borrarla.
            await guardado.guardar();
            const r = await descartarAtencionAction(citaId);
            if (!r.success) return setError(r.error);
            guardado.ponerRevision(0);
            setPlantillaCodigo(null);
            ultimo.current = null;
            cerrada.current = false;
            setContenido(null);
            setTerminadaIso(null);
            setReviso(false);
        });

    const g = guardado.estado;
    return (
        <>
            {encabezado}
            {!terminada && reviso && revision.errores.length > 0 && (
                <details open className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                    <summary className="cursor-pointer font-semibold">
                        {revision.errores.length === 1 ? 'Falta 1 dato para terminar' : `Faltan ${revision.errores.length} datos para terminar`}
                    </summary>
                    <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">
                        {revision.errores.map((p) => (
                            <li key={p.donde + p.texto}>
                                <button type="button" onClick={() => irA(p.donde)} className="text-left underline">
                                    {p.texto}
                                </button>
                            </li>
                        ))}
                    </ul>
                </details>
            )}

            {porRevisar.length > 0 && !terminada && (
                <div
                    id="ia-por-revisar"
                    tabIndex={-1}
                    className="scroll-mt-6 rounded-lg border border-violet-300 bg-violet-50 p-4 text-sm text-violet-950 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-50"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">
                            {porRevisar.length === 1 ? 'La IA llenó 1 dato que falta revisar' : `La IA llenó ${porRevisar.length} datos que falta revisar`}
                        </p>
                        <button type="button" disabled={detenido} onClick={() => revisado(porRevisar)} className="font-medium underline disabled:opacity-50">
                            Ya los revisé todos
                        </button>
                    </div>
                    <ul className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                        {porRevisar.map((d) => (
                            <li key={d}>
                                <button
                                    type="button"
                                    onClick={() => irA(d)}
                                    className="rounded-full border border-violet-300 bg-white px-2.5 py-1 text-xs hover:border-violet-500 dark:bg-zinc-900"
                                >
                                    {nombreDeLoLlenado(plantilla, d)}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {alergias.length > 0 && (
                <div role="alert" className="rounded-lg border-2 border-red-400 bg-red-50 p-4 text-sm text-red-900">
                    <p className="font-semibold">Revise las alergias antes de formular</p>
                    <ul className="mt-1 space-y-1">
                        {alergias.map((p) => (
                            <li key={p.donde}>
                                <button type="button" onClick={() => irA(p.donde)} className="text-left underline">
                                    {p.texto}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Terminada o en conflicto, todo queda solo para leer. */}
            <fieldset disabled={terminada || g.tipo === 'conflicto'} className="min-w-0 space-y-4 pb-32">
                {(paciente.sexo === null || paciente.fechaNacimiento === null) && (
                    <Seccion titulo="Datos del paciente que faltan en AgenIA" id="paciente">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {paciente.sexo === null && (
                                <label className={ETIQUETA}>
                                    Sexo *
                                    <select
                                        value={contenido.paciente.sexo ?? ''}
                                        onChange={(e) =>
                                            cambiar({ paciente: { ...contenido.paciente, sexo: (e.target.value || null) as SexoPaciente | null } })
                                        }
                                        className={CAJA}
                                    >
                                        <option value="">Elija…</option>
                                        <option value="F">Femenino</option>
                                        <option value="M">Masculino</option>
                                    </select>
                                </label>
                            )}
                            {paciente.fechaNacimiento === null && (
                                <label className={ETIQUETA}>
                                    Fecha de nacimiento *
                                    <input
                                        type="date"
                                        max={hoy}
                                        value={contenido.paciente.fechaNacimiento ?? ''}
                                        onChange={(e) => cambiar({ paciente: { ...contenido.paciente, fechaNacimiento: e.target.value || null } })}
                                        className={CAJA}
                                    />
                                </label>
                            )}
                        </div>
                        <Problemas {...de('paciente')} />
                    </Seccion>
                )}

                {calculado.bloques.map((campos) => {
                    const opciones = campos.filter((c) => c.tipo === 4);
                    const copiados = campos.filter((c) => c.tipo === 98 && !DX.has(c.concepto));
                    // Una sección que solo tiene un rótulo no dice nada.
                    if (campos.every((c) => c.tipo === 6)) return null;
                    return (
                        <Seccion key={campos[0].indice} titulo={campos[0].grupo.trim()}>
                            {copiados.length > 0 && (
                                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                                    {copiados.map((c) => (
                                        <div key={c.indice}>
                                            <dt className="text-zinc-500 dark:text-zinc-400">{c.campo.trim()}</dt>
                                            <dd className="text-zinc-900 dark:text-zinc-100">
                                                {copiado[c.concepto] || <span className="text-zinc-500 dark:text-zinc-400">Lo pone el hospital</span>}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                            <div className={`grid gap-3 ${campos.some((c) => c.tipo === 3) ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                                {campos.map((c) => {
                                    if (c.concepto === DX_PRINCIPAL)
                                        return (
                                            <Diagnosticos key={c.indice} contenido={contenido} cambiar={cambiar} catalogos={datos.catalogos} hoy={hoy} de={de} />
                                        );
                                    if (c.tipo === 98) return null;
                                    if (c.tipo === 4) {
                                        const marcas = opciones.map((o) => `campo-${o.indice}`).filter((d) => porRevisar.includes(d));
                                        return c === opciones[0] ? (
                                            <LlenadoPorIa key={c.indice} si={marcas.length > 0} ancho onRevisado={() => revisado(marcas)}>
                                                <GrupoDeOpciones opciones={opciones} valores={contenido.valores} onElegir={(i) => elegir(opciones, i)} />
                                            </LlenadoPorIa>
                                        ) : null;
                                    }
                                    const automatico = esAutomatico(plantilla, c);
                                    return (
                                        <LlenadoPorIa
                                            key={c.indice}
                                            si={porRevisar.includes(`campo-${c.indice}`)}
                                            ancho={c.tipo === 3 || c.tipo === 6}
                                            onRevisado={() => revisado([`campo-${c.indice}`])}
                                        >
                                            <CampoCnt
                                                campo={c}
                                                automatico={automatico}
                                                valor={(automatico ? valores : contenido.valores)[c.indice] ?? ''}
                                                noTomado={contenido.noTomados.includes(c.indice)}
                                                onValor={(v) => poner(c.indice, v)}
                                                onNoTomado={(si) => noTomar(c.indice, si)}
                                                {...de(`campo-${c.indice}`)}
                                            />
                                        </LlenadoPorIa>
                                    );
                                })}
                            </div>
                        </Seccion>
                    );
                })}

                <Ordenes contenido={contenido} cambiar={cambiar} catalogos={datos.catalogos} hoy={hoy} de={de} />
            </fieldset>

            {panel}

            {/* Fija abajo: el formulario es largo y el guardado tiene que verse siempre. */}
            <div
                className={`fixed inset-x-0 bottom-0 z-30 space-y-2 border-t border-zinc-200 bg-white p-3 shadow-lg md:left-72 dark:border-zinc-700 dark:bg-zinc-900 ${panel ? 'xl:right-96' : ''}`}
            >
                {g.tipo === 'conflicto' && (
                    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                        <p>{g.texto} Lo último que escribió aquí no se guardó: cópielo antes de recargar.</p>
                        <button type="button" onClick={() => window.location.reload()} className="mt-2 font-semibold underline">
                            Recargar
                        </button>
                    </div>
                )}
                {error && (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                        {error}
                    </p>
                )}
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
                    <div className="text-sm">
                        <p className="font-medium text-zinc-900 dark:text-white">{plantilla.nombre} · ensayo</p>
                        <p role="status" className={g.tipo === 'error' ? 'text-red-700 dark:text-red-300' : 'text-zinc-600 dark:text-zinc-300'}>
                            {terminada
                                ? `Terminada ${formatAppointmentShort(terminadaIso)}`
                                : g.tipo === 'pendiente'
                                  ? 'Guardando…'
                                  : g.tipo === 'guardado'
                                    ? g.iso
                                        ? `Guardado ${formatTimeOnly(g.iso)}`
                                        : 'Sin guardar todavía'
                                    : g.tipo === 'error'
                                      ? `No se ha guardado: ${g.texto} Se reintenta solo; no cierre esta ventana.`
                                      : 'Guardado detenido'}
                        </p>
                        {/* El aviso de arriba no se ve mientras se formula: el formulario es largo. */}
                        {alergias.length > 0 && (
                            <button
                                type="button"
                                onClick={() => irA(alergias[0].donde)}
                                className="block text-sm font-semibold text-red-700 underline dark:text-red-300"
                            >
                                ⚠️ Posible alergia ({alergias.length})
                            </button>
                        )}
                        {!terminada && cronico && cronico.pendientes.length > 0 && (
                            <button
                                type="button"
                                onClick={() => irA('aviso-cronico')}
                                className="block text-left text-sm font-semibold text-amber-800 underline dark:text-amber-300"
                            >
                                ⚠️ Crónico: {resumenCronico(cronico)}
                            </button>
                        )}
                        {!terminada && reviso && revision.errores.length > 0 && (
                            <button
                                type="button"
                                onClick={() => irA(revision.errores[0].donde)}
                                className="text-sm font-medium text-red-700 underline dark:text-red-300"
                            >
                                Ir a lo que falta ({revision.errores.length})
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {/* En pantallas anchas el panel ya está a la vista, con su propio botón. */}
                        {panel && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setPanelAbierto(true)}
                                    className={`flex items-center gap-1.5 xl:hidden ${BOTON}`}
                                >
                                    <Bot aria-hidden className="h-4 w-4" /> Asistente de IA
                                </button>
                                {!detenido && <BotonDictar asistente={asistente} disabled={false} className="xl:hidden" />}
                            </>
                        )}
                        <button type="button" disabled={ocupado} onClick={descartar} className={BOTON}>
                            Borrar ensayo
                        </button>
                        {terminada ? (
                            <button type="button" disabled={ocupado} onClick={reabrir} className={BOTON}>
                                Volver a abrir
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={ocupado || g.tipo === 'conflicto'}
                                onClick={terminar}
                                className="rounded-lg bg-blue-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                            >
                                {ocupado ? 'Un momento…' : 'Revisar y terminar'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
