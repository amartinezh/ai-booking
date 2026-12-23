'use client';

import { useMemo, useRef, useState } from 'react';
import {
    Bot,
    Check,
    CircleAlert,
    Clock3,
    CloudCheck,
    CloudOff,
    FileHeart,
    FlaskConical,
    HeartPulse,
    IdCard,
    Loader2,
    LockKeyhole,
    LockKeyholeOpen,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Stethoscope,
    Trash2,
    UserRound,
    UserRoundPen,
    type LucideIcon,
} from 'lucide-react';
import {
    LIMITES_ATENCION,
    PLANTILLAS_CNT,
    aplicarPropuesta,
    avisosDeAlergia,
    campoAplica,
    contenidoNuevo,
    edadEnAnios,
    esAutomatico,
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
import { iconoDeServicio } from '../../../components/medico/iconos';
import { Anillo, Avatar, BOTON_ICONO, BOTON_LLENO, BOTON_SUAVE, Dato, Marca, TARJETA, nombreLegible, servicioCorto } from '../../../components/medico/piezas';
import { usePregunta } from '../../../components/medico/Pregunta';
import Antecedentes from '../../../historia/[citaId]/components/Antecedentes';
import AvisoCronico from '../../../historia/[citaId]/components/AvisoCronico';
import Camino, { pasosDe, seccionesDe } from './Camino';
import Faltantes, { IA_POR_REVISAR, ID_FALTANTES } from './Faltantes';
import Ordenes, { Diagnosticos } from './Ordenes';
import PanelAsistente, { BotonDictar } from './PanelAsistente';
import SeccionCnt, { bloquesDe } from './SeccionCnt';
import { useAsistente } from './useAsistente';
import { CAJA, ETIQUETA, Problemas, Seccion, irA, irALoQueFalta } from './piezas';
import { useAutoguardado } from './useAutoguardado';

const SIN_ALERGIAS: AlergiaRegistrada[] = [];
/** La única plantilla que el hospital cuenta como control de crónicos. */
const CONTROL_CRONICOS = 844;
const PLANTILLAS: Record<number, { icono: LucideIcon; para: string }> = {
    870: { icono: Stethoscope, para: 'Una consulta de medicina general' },
    [CONTROL_CRONICOS]: { icono: HeartPulse, para: 'Hipertensión, diabetes y enfermedad renal' },
};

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
    const { preguntar, ventana } = usePregunta();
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
            // Una sección que solo tiene un rótulo no dice nada.
            bloques: bloquesDe(plantilla.campos.filter((c) => campoAplica(plantilla, c, contenido, hoy))).filter((b) => b.some((c) => c.tipo !== 6)),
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

    const edad = edadEnAnios((contenido?.paciente ?? paciente).fechaNacimiento, hoy);
    const sexo = (contenido?.paciente ?? paciente).sexo;
    const alergia = registradas.find((a) => !a.niega);
    const encabezado = (
        <header className="space-y-4">
            <div className={`overflow-hidden ${TARJETA}`}>
                <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                    <Avatar grande nombre={paciente.nombre} />
                    <div className="min-w-0 flex-1 basis-72">
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{nombreLegible(paciente.nombre)}</h1>
                        <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-zinc-700">
                            {(edad !== null || sexo) && (
                                <Dato icono={UserRound} etiqueta="Edad y sexo">
                                    {[edad !== null && `${edad} años`, sexo === 'F' ? 'Mujer' : sexo === 'M' && 'Hombre'].filter(Boolean).join(' · ')}
                                </Dato>
                            )}
                            {paciente.eps && (
                                <Dato icono={ShieldCheck} etiqueta="EPS">
                                    {paciente.eps}
                                </Dato>
                            )}
                            <Dato icono={IdCard} etiqueta="Documento">
                                {paciente.documento}
                            </Dato>
                            <Dato icono={Clock3} etiqueta="Cita">
                                {formatAppointmentShort(datos.cita.inicioIso)}
                            </Dato>
                            {datos.cita.servicio && (
                                <Dato icono={iconoDeServicio(datos.cita.servicio)} etiqueta="Consulta">
                                    {servicioCorto(datos.cita.servicio)}
                                </Dato>
                            )}
                        </div>
                        {alergia && (
                            <p className="mt-2.5 inline-flex max-w-full items-start gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-sm font-semibold text-white">
                                <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> <span>Alergia: {alergia.texto}</span>
                            </p>
                        )}
                    </div>
                    {conHistoria && (
                        <a href={`/dashboard/historia/${citaId}`} target="_blank" rel="noopener noreferrer" className={BOTON_SUAVE}>
                            <FileHeart aria-hidden className="h-4 w-4" /> Historia del hospital
                        </a>
                    )}
                </div>
                <p className="flex items-start gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-950 sm:px-5">
                    <FlaskConical aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                        <strong>Ensayo: esto no vale como historia clínica.</strong> Queda solo en AgenIA y no le llega al paciente. Atienda y firme en el
                        sistema del hospital.
                    </span>
                </p>
            </div>
            {plantillaCodigo === null && (
                <section aria-labelledby="que-consulta">
                    <h2 id="que-consulta" className="mb-3 text-lg font-semibold text-zinc-900">
                        ¿Qué consulta es?
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {PLANTILLAS_CNT.map((p) => {
                            const { icono: Icono, para } = PLANTILLAS[p.codigo] ?? { icono: Stethoscope, para: '' };
                            const sugerida = controlPendiente && p.codigo === CONTROL_CRONICOS;
                            return (
                                <button
                                    key={p.codigo}
                                    type="button"
                                    onClick={() => empezar(p.codigo)}
                                    aria-label={p.nombre}
                                    aria-describedby={`para-${p.codigo}`}
                                    className={`group flex items-center gap-4 p-4 text-left transition-shadow hover:shadow-lg ${TARJETA} ${sugerida ? 'ring-2! ring-blue-600!' : 'hover:ring-blue-400!'}`}
                                >
                                    <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-white transition-transform group-hover:scale-105">
                                        <Icono className="h-7 w-7" />
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block text-base font-semibold text-zinc-900">{p.nombre}</span>
                                        <span id={`para-${p.codigo}`} className="block text-sm text-zinc-600">
                                            {para} · los {p.campos.filter((c) => c.tipo !== 6).length} campos de CNT
                                        </span>
                                        {sugerida && (
                                            <span className="mt-1.5 block">
                                                <Marca tono="azul" icono={Check}>
                                                    Le toca el control
                                                </Marca>
                                            </span>
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}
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
                <p className="flex items-center gap-2 text-sm text-zinc-600">
                    <Bot aria-hidden className="h-4 w-4 shrink-0" /> El dictado por voz y el asistente de IA están apagados. Los enciende el Administrador en
                    Espejo → Resumen de la atención.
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
                {panel}
            </>
        );

    const pasos = pasosDe(calculado.bloques);
    const orden = pasos.flatMap((p) => p.donde);
    const porRevisar = [...(contenido.porRevisar ?? [])].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    /** Aceptar uno lleva al que sigue: se revisa de corrido. */
    const revisado = (donde: string[]) => {
        const quedan = porRevisar.filter((x) => !donde.includes(x));
        cambiar({ porRevisar: quedan });
        const ultimoVisto = Math.max(...donde.map((d) => orden.indexOf(d)));
        const sigue = quedan.find((x) => orden.indexOf(x) > ultimoVisto) ?? quedan[0];
        if (sigue) irA(sigue);
    };
    const { valores, revision, alergias } = calculado;
    // Lo que llenó la IA y falta mirar ya tiene su franja en el camino.
    const sinLlenar = revision.errores.filter((p) => p.donde !== IA_POR_REVISAR);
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

    const terminar = async () => {
        setError(null);
        setReviso(true);
        if (revision.errores.length > 0) {
            // Uno solo, a su sitio; varios, a la lista, que apenas se va a pintar.
            const uno = revision.errores.length === 1;
            requestAnimationFrame(() => (uno ? irALoQueFalta(revision.errores[0].donde) : irA(ID_FALTANTES, 'start')));
            return;
        }
        // Avisa y no impide: lo decide el médico.
        if (cronico && cronico.pendientes.length > 0) {
            const asi = await preguntar({
                titulo: '¿Terminar con esto pendiente?',
                icono: HeartPulse,
                tono: 'ojo',
                detalle: (
                    <ul className="space-y-2 text-left">
                        {cronico.pendientes.map((p) => (
                            <li key={p} className="flex gap-2 rounded-xl bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-200">
                                <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" /> <span>{p}</span>
                            </li>
                        ))}
                    </ul>
                ),
                si: 'Terminar así',
                no: 'Volver a la consulta',
            });
            if (!asi) return irA('aviso-cronico', 'start');
        }
        await enOrden(async () => {
            // Se manda siempre: los datos del paciente pudieron completarse en AgenIA después.
            guardado.cambio(plantilla.codigo, ultimo.current ?? contenido);
            if (!(await guardado.guardar())) return setError('No se pudo guardar, así que no se terminó.');
            const r = await terminarAtencionAction(citaId, guardado.leerRevision());
            if (!r.success) return setError(r.revision?.errores[0]?.texto ?? r.error);
            guardado.ponerRevision(r.datos.revision);
            cerrada.current = true;
            setTerminadaIso(r.datos.terminadaIso);
        });
    };
    const reabrir = () =>
        enOrden(async () => {
            const r = await reabrirAtencionAction(citaId, guardado.leerRevision());
            if (!r.success) return setError(r.error);
            guardado.ponerRevision(r.datos.revision);
            cerrada.current = false;
            setTerminadaIso(null);
        });
    const descartar = async () => {
        const borrar = await preguntar({
            titulo: '¿Borrar esta atención de ensayo?',
            icono: Trash2,
            tono: 'mal',
            detalle: 'No se puede recuperar.',
            si: 'Sí, borrarla',
            no: 'No, dejarla',
            borra: true,
        });
        if (!borrar) return;
        await enOrden(async () => {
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
    };

    const g = guardado.estado;
    // Lo obligatorio que ya está, para el anillo de la barra.
    const pedidos = new Set([
        'diagnosticos',
        ...calculado.bloques
            .flat()
            .filter((c) => (c.obligatorio && c.tipo !== 98 && !esAutomatico(plantilla, c)) || c.tipo === 99)
            .map((c) => `campo-${c.indice}`),
        ...revision.errores.map((p) => p.donde),
    ]);
    const hechos = pedidos.size - new Set(revision.errores.map((p) => p.donde)).size;
    const propiosDeCnt = {
        plantilla,
        contenido,
        valores,
        porRevisar,
        copiado,
        de,
        poner,
        elegir,
        noTomar,
        onRevisado: revisado,
        diagnosticos: (
            <Diagnosticos contenido={contenido} cambiar={cambiar} catalogos={datos.catalogos} hoy={hoy} de={de} porRevisar={porRevisar} onRevisado={revisado} />
        ),
    };
    const estadoDelGuardado: [LucideIcon, string, string] = terminada
        ? [LockKeyhole, `Terminada ${formatAppointmentShort(terminadaIso)}`, 'text-emerald-800']
        : g.tipo === 'pendiente'
          ? [Loader2, 'Guardando…', 'text-zinc-600']
          : g.tipo === 'guardado'
            ? [CloudCheck, g.iso ? `Guardado ${formatTimeOnly(g.iso)}` : 'Sin guardar todavía', 'text-zinc-600']
            : g.tipo === 'error'
              ? [CloudOff, `No se ha guardado: ${g.texto} Se reintenta solo; no cierre esta ventana.`, 'text-red-700']
              : [CloudOff, 'Guardado detenido', 'text-red-700'];
    const [IconoGuardado, textoGuardado, colorGuardado] = estadoDelGuardado;
    const ATAJO = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold';
    return (
        <>
            {encabezado}
            {!terminada && reviso && revision.errores.length > 0 && <Faltantes pasos={pasos} errores={revision.errores} porRevisar={porRevisar.length} />}

            <Camino
                pasos={pasos}
                contenido={contenido}
                errores={revision.errores}
                porRevisar={terminada ? [] : porRevisar}
                soloLectura={detenido}
                onSiguiente={() => irA(porRevisar[0])}
                onTodos={() => cambiar({ porRevisar: [] })}
            />

            {alergias.length > 0 && (
                <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-900 ring-2 ring-red-500">
                    <p className="flex items-center gap-2 font-semibold">
                        <ShieldAlert aria-hidden className="h-5 w-5 text-red-700" /> Revise las alergias antes de formular
                    </p>
                    <ul className="mt-2 space-y-1.5">
                        {alergias.map((p) => (
                            <li key={p.donde}>
                                <button type="button" onClick={() => irA(p.donde)} className="w-full rounded-xl bg-white px-3 py-2 text-left ring-1 ring-red-200 hover:ring-red-500">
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
                    <Seccion titulo="Datos del paciente que faltan en AgenIA" icono={UserRoundPen} tono="ojo" id="paciente">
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

                {seccionesDe(calculado.bloques).map(({ campos, sistemas, paso, primera }) => (
                    <SeccionCnt
                        key={campos[0].indice}
                        {...propiosDeCnt}
                        campos={campos}
                        sistemas={sistemas}
                        paso={paso}
                        id={primera ? `paso-${paso}` : undefined}
                    />
                ))}

                <Ordenes contenido={contenido} cambiar={cambiar} catalogos={datos.catalogos} hoy={hoy} de={de} porRevisar={porRevisar} onRevisado={revisado} />
            </fieldset>

            {panel}
            {ventana}

            {/* Fija abajo: el formulario es largo y el guardado tiene que verse siempre. */}
            <div
                className={`fixed inset-x-0 bottom-0 z-30 space-y-2 border-t border-zinc-200 bg-white px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.18)] md:left-20 ${panel ? 'xl:right-96' : ''}`}
            >
                {g.tipo === 'conflicto' && (
                    <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-300">
                        <p>{g.texto} Lo último que escribió aquí no se guardó: cópielo antes de recargar.</p>
                        <button type="button" onClick={() => window.location.reload()} className="mt-2 font-semibold underline">
                            Recargar
                        </button>
                    </div>
                )}
                {error && (
                    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-300">
                        {error}
                    </p>
                )}
                <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2">
                    <span className={hechos === pedidos.size ? 'text-emerald-700' : 'text-blue-700'}>
                        <Anillo valor={hechos} total={pedidos.size} tam={48}>
                            {hechos === pedidos.size ? (
                                <Check aria-hidden className="h-5 w-5" />
                            ) : (
                                <span className="text-xs font-bold text-zinc-900">{Math.floor((hechos / pedidos.size) * 100)}%</span>
                            )}
                        </Anillo>
                    </span>
                    <div className="min-w-0 text-sm">
                        <p className="font-semibold text-zinc-900">
                            {plantilla.nombre} <span className="font-normal text-zinc-600">· ensayo</span>
                        </p>
                        <p role="status" className={`flex items-start gap-1.5 ${colorGuardado}`}>
                            <IconoGuardado aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${g.tipo === 'pendiente' && !terminada ? 'animate-spin' : ''}`} />
                            <span>{textoGuardado}</span>
                        </p>
                    </div>
                    {/* Lo de arriba no se ve mientras se escribe: el formulario es largo. */}
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                        {alergias.length > 0 && (
                            <button type="button" onClick={() => irA(alergias[0].donde)} className={`${ATAJO} bg-red-600 text-white hover:bg-red-700`}>
                                <ShieldAlert aria-hidden className="h-4 w-4" /> Posible alergia ({alergias.length})
                            </button>
                        )}
                        {!terminada && cronico && cronico.pendientes.length > 0 && (
                            <button type="button" onClick={() => irA('aviso-cronico', 'start')} className={`${ATAJO} bg-amber-100 text-amber-950 hover:bg-amber-200`}>
                                <HeartPulse aria-hidden className="h-4 w-4" /> Crónico: {resumenCronico(cronico)}
                            </button>
                        )}
                        {!terminada && reviso && sinLlenar.length > 0 && (
                            <button type="button" onClick={() => irALoQueFalta(sinLlenar[0].donde)} className={`${ATAJO} bg-red-50 text-red-800 hover:bg-red-100`}>
                                <CircleAlert aria-hidden className="h-4 w-4" /> Ir a lo que falta ({sinLlenar.length})
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button type="button" disabled={ocupado} onClick={descartar} aria-label="Borrar ensayo" title="Borrar ensayo" className={`${BOTON_ICONO} hover:bg-red-50 hover:text-red-700`}>
                            <Trash2 aria-hidden className="h-5 w-5" />
                        </button>
                        {/* En pantallas anchas el panel ya está a la vista, con su propio botón. */}
                        {panel && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setPanelAbierto(true)}
                                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-100 px-3 text-sm font-semibold text-violet-900 hover:bg-violet-200 sm:px-4 xl:hidden"
                                >
                                    <Sparkles aria-hidden className="h-5 w-5" /> <span className="max-sm:sr-only">Asistente de IA</span>
                                </button>
                                {!detenido && <BotonDictar asistente={asistente} disabled={false} soloIcono="max-sm:sr-only" className="h-10 max-sm:px-3 xl:hidden" />}
                            </>
                        )}
                        {terminada ? (
                            <button type="button" disabled={ocupado} onClick={reabrir} className={BOTON_SUAVE}>
                                <LockKeyholeOpen aria-hidden className="h-4 w-4" /> Volver a abrir
                            </button>
                        ) : (
                            <button type="button" disabled={ocupado || g.tipo === 'conflicto'} onClick={terminar} className={BOTON_LLENO}>
                                {ocupado ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Check aria-hidden className="h-4 w-4" />}
                                {ocupado ? 'Un momento…' : 'Revisar y terminar'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
