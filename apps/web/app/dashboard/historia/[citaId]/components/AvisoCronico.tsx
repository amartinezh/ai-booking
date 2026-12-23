import {
    BadgeCheck,
    CalendarClock,
    CalendarX2,
    CheckCheck,
    ChevronRight,
    CircleHelp,
    ClipboardPlus,
    FlaskConical,
    HeartPulse,
    Hourglass,
    Info,
    Pill,
    TriangleAlert,
    type LucideIcon,
} from 'lucide-react';
import {
    LIMITES_CRONICOS,
    TEXTO_ESTADO_EXAMEN,
    enFrase,
    type AlertaCronica,
    type EstadoExamenCronico,
    type ExamenCronico,
    type ExamenDelCronico,
    type FichaCronica,
    type MedicamentoDelCronico,
} from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import { ICONO_EXAMEN } from '../../../components/medico/iconos';
import { Anillo, Cuadro, Marca, TARJETA, TONOS, textoLegible, type Tono } from '../../../components/medico/piezas';

/** Al mediodía en UTC, para que en Bogotá siga siendo el mismo día. */
const dia = (d: string) => formatDateShort(`${d}T12:00:00Z`);
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const enDias = (n: number) => (n === 1 ? '1 día' : `${n} días`);

const EXAMEN: Record<EstadoExamenCronico, [Tono, LucideIcon]> = {
    AL_DIA: ['bien', BadgeCheck],
    RECIBIDO: ['bien', BadgeCheck],
    ANOTADO: ['bien', BadgeCheck],
    ORDENADO: ['ojo', Hourglass],
    VENCIDO: ['mal', CalendarX2],
    SIN_REGISTRO: ['mal', CalendarX2],
    SIN_CONFIRMAR: ['gris', CircleHelp],
};
const SIN_PENDIENTE = new Set<EstadoExamenCronico>(['AL_DIA', 'RECIBIDO', 'ANOTADO']);
const TRATAMIENTO: Record<MedicamentoDelCronico['estado'], { texto: string; tono: Tono; barra: string }> = {
    VIGENTE: { texto: 'Vigente', tono: 'bien', barra: 'bg-emerald-600' },
    POR_ACABARSE: { texto: 'Por acabarse', tono: 'ojo', barra: 'bg-amber-500' },
    TERMINADO: { texto: 'Se acabó', tono: 'mal', barra: 'bg-red-600' },
    SIN_FECHA: { texto: 'Sin duración escrita', tono: 'gris', barra: 'bg-zinc-400' },
};
const COLOR: Partial<Record<Tono, string>> = { bien: 'text-emerald-600', ojo: 'text-amber-500', mal: 'text-red-600', gris: 'text-zinc-400' };

/** Una de las tres cifras de arriba: el anillo, el número y lo que quiere decir. */
function Cifra({ tono, icono: Icono, valor, total, cifra, children }: { tono: Tono; icono: LucideIcon; valor: number; total: number; cifra: string; children: React.ReactNode }) {
    return (
        <div className="flex items-center gap-3.5">
            <span className={COLOR[tono]}>
                <Anillo valor={valor} total={total} tam={64}>
                    <Icono aria-hidden className="h-6 w-6" />
                </Anillo>
            </span>
            <div className="min-w-0">
                <p className="text-xl font-bold leading-tight text-zinc-900">{cifra}</p>
                <div className="text-sm text-zinc-700">{children}</div>
            </div>
        </div>
    );
}

function Examen({ e, onOrdenar }: { e: ExamenDelCronico; onOrdenar?: (claves: ExamenCronico[]) => void }) {
    const [tono, IconoEstado] = EXAMEN[e.estado];
    const Icono = ICONO_EXAMEN[e.clave];
    const detalle = [
        e.fecha ? `Último: ${dia(e.fecha)}` : e.estado === 'SIN_CONFIRMAR' ? null : 'Ninguno en los últimos 2 años',
        e.ordenado && !SIN_PENDIENTE.has(e.estado) && `Ordenado el ${dia(e.ordenado)}`,
        e.resultado &&
            `Valor escrito: ${e.resultado.valor} (${e.resultado.fechaExamenes ? `examen del ${e.resultado.fechaExamenes}` : `en la consulta del ${formatDateShort(e.resultado.fechaIso)}`})`,
    ].filter(Boolean);
    return (
        <li className="flex flex-col gap-2 rounded-xl bg-white p-3 ring-1 ring-zinc-200">
            <div className="flex items-center gap-2.5">
                <Cuadro icono={Icono} className={TONOS[e.ordenadoHoy ? 'azul' : tono]} />
                <p className="min-w-0 flex-1 font-semibold leading-tight text-zinc-900">{e.nombre}</p>
                {e.ordenadoHoy ? (
                    <Marca tono="azul" icono={CheckCheck}>
                        En las órdenes de hoy
                    </Marca>
                ) : (
                    <Marca tono={tono} icono={IconoEstado}>
                        {TEXTO_ESTADO_EXAMEN[e.estado]}
                    </Marca>
                )}
            </div>
            <ul className="flex-1 space-y-0.5 text-xs text-zinc-600">
                {detalle.map((t) => (
                    <li key={String(t)}>{t}</li>
                ))}
                {e.estado === 'ORDENADO' && <li className="font-medium text-amber-900">Pregúntele si se lo hizo.</li>}
            </ul>
            {(e.falta || e.estado === 'ORDENADO') && !e.ordenadoHoy && onOrdenar && (
                <button
                    type="button"
                    onClick={() => onOrdenar([e.clave])}
                    aria-label={`Ordenar ${e.nombre}`}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-teal-50 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100"
                >
                    <ClipboardPlus aria-hidden className="h-4 w-4" /> {e.falta ? 'Ordenar' : 'Ordenar de nuevo'}
                </button>
            )}
        </li>
    );
}

function Medicamento({ m, hoy }: { m: MedicamentoDelCronico; hoy: string }) {
    const { texto, tono, barra } = TRATAMIENTO[m.estado];
    const quedan = m.hasta ? diasEntre(hoy, m.hasta) : null;
    const total = m.hasta ? Math.max(1, diasEntre(m.formulado, m.hasta)) : 1;
    return (
        <li className="rounded-xl bg-white p-3 ring-1 ring-zinc-200">
            <div className="flex items-center gap-2.5">
                <Cuadro icono={Pill} className={TONOS[m.formuladoHoy ? 'azul' : tono]} />
                <p className="min-w-0 flex-1 font-semibold leading-tight text-zinc-900">{textoLegible(m.nombre)}</p>
                {m.formuladoHoy ? (
                    <Marca tono="azul" icono={CheckCheck}>
                        En la fórmula de hoy
                    </Marca>
                ) : (
                    <Marca tono={tono}>{texto}</Marca>
                )}
            </div>
            {m.indicacion && <p className="mt-1.5 text-zinc-700">{textoLegible(m.indicacion)}</p>}
            {quedan !== null && (
                <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200">
                    <div className={`h-full rounded-full ${barra}`} style={{ width: `${Math.min(100, Math.max(0, 100 - (quedan / total) * 100))}%` }} />
                </div>
            )}
            <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-zinc-600">
                <span>
                    Formulado el {dia(m.formulado)}
                    {m.hasta && ` · alcanza hasta el ${dia(m.hasta)}`}
                    {m.proximaEntrega && ` · próxima entrega desde el ${dia(m.proximaEntrega)}`}
                </span>
                {quedan !== null && <span className="font-semibold text-zinc-800">{quedan < 0 ? `Se acabó hace ${enDias(-quedan)}` : `Quedan ${enDias(quedan)}`}</span>}
            </p>
        </li>
    );
}

const DICE = { HISTORIA: 'historia del hospital', LISTADO: 'listado de la EPS', HOY: 'consulta de hoy' } as const;
const Titulo = ({ children }: { children: React.ReactNode }) => <h3 className="font-semibold text-zinc-900">{children}</h3>;
const Aclara = ({ children }: { children: React.ReactNode }) => (
    <p className="mt-2 flex gap-1.5 text-xs text-zinc-600">
        <Info aria-hidden className="h-4 w-4 shrink-0 text-zinc-500" /> <span>{children}</span>
    </p>
);

/**
 * El aviso de paciente crónico: por qué, cómo va el control, los exámenes y el
 * tratamiento. Nunca dice que no es crónico: dice que no encontró nada.
 */
export default function AvisoCronico({
    ficha,
    alerta,
    onOrdenar,
    nota,
}: {
    ficha: FichaCronica | null;
    alerta: AlertaCronica | null;
    /** Sin esto no se ofrece ordenar: solo se consulta, o la atención no ha empezado. */
    onOrdenar?: (claves: ExamenCronico[]) => void;
    nota?: string | null;
}) {
    if (!ficha || !alerta)
        return (
            <p role="alert" className="flex gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-300">
                <TriangleAlert aria-hidden className="h-5 w-5 shrink-0" /> No se pudo revisar si es un paciente crónico. Mírelo en el sistema del hospital.
            </p>
        );
    if (!alerta.esCronico)
        return (
            <p className={`flex items-center gap-3 p-4 text-sm text-zinc-700 ${TARJETA}`}>
                <Cuadro icono={HeartPulse} className={TONOS.gris} />
                <span>No se encontró una enfermedad crónica en lo que AgenIA ha leído del hospital. Eso no quiere decir que no la tenga.</span>
            </p>
        );

    const { control, examenes, tratamiento, pendientes, valores } = alerta;
    const { hoy } = ficha;
    const controlMal = alerta.enPrograma && control.estado !== 'AL_DIA';
    const atento = controlMal || pendientes.length > 0 || valores.length > 0;
    // Lo que hay que resolver, a la vista; lo que está bien, recogido: debajo vienen las alergias.
    const bien = examenes.filter((e) => SIN_PENDIENTE.has(e.estado) && !e.ordenadoHoy);
    const porVer = examenes.filter((e) => !bien.includes(e));
    const faltan = examenes.filter((e) => e.falta).map((e) => e.clave);
    const conFecha = tratamiento.filter((m) => m.hasta);
    const primero = [...conFecha].sort((a, b) => a.hasta!.localeCompare(b.hasta!))[0];
    const dias = control.fecha ? diasEntre(control.fecha, hoy) : null;
    return (
        <section
            id="aviso-cronico"
            tabIndex={-1}
            aria-labelledby="cronico-titulo"
            className={`scroll-mt-32 overflow-hidden rounded-2xl bg-white text-sm outline-none ring-2 ${atento ? 'ring-amber-400' : 'ring-emerald-400'}`}
        >
            <div className={`flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5 ${atento ? 'bg-amber-100' : 'bg-emerald-50'}`}>
                <HeartPulse aria-hidden className={`h-6 w-6 ${atento ? 'text-amber-800' : 'text-emerald-700'}`} />
                <h2 id="cronico-titulo" className="mr-2 text-base font-semibold text-zinc-900">
                    Paciente crónico
                </h2>
                {alerta.enfermedades.map((e) => (
                    <span key={e.clave} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-800">
                        {e.nombre}
                    </span>
                ))}
            </div>

            <div className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-4 md:grid-cols-3">
                    {alerta.enPrograma && (
                        <Cifra
                            tono={controlMal ? 'mal' : 'bien'}
                            icono={CalendarClock}
                            valor={dias ?? 1}
                            total={dias === null ? 1 : LIMITES_CRONICOS.mesesControl * 30}
                            cifra={dias === null ? 'Sin control' : dias === 0 ? 'Control hoy' : `Hace ${enDias(dias)}`}
                        >
                            <p className={controlMal ? 'font-medium text-red-800' : ''}>
                                {control.fecha
                                    ? `Último control de crónicos: ${dia(control.fecha)}${controlMal ? `. Pasaron más de ${LIMITES_CRONICOS.mesesControl} meses.` : ', al día.'}`
                                    : 'No aparece ningún control de crónicos.'}
                            </p>
                            {control.proximo && <p>Próximo según la EPS: {dia(control.proximo)}.</p>}
                        </Cifra>
                    )}
                    {examenes.length > 0 && (
                        <Cifra
                            tono={!alerta.laboratorioLeido ? 'gris' : faltan.length > 0 ? 'mal' : porVer.length > 0 ? 'ojo' : 'bien'}
                            icono={FlaskConical}
                            valor={bien.length}
                            total={examenes.length}
                            cifra={alerta.laboratorioLeido ? `${bien.length} de ${examenes.length} al día` : 'Exámenes'}
                        >
                            <p>
                                {alerta.laboratorioLeido ? 'Exámenes que se piden' : 'Sin confirmar si los tiene al día. Se piden'} cada {LIMITES_CRONICOS.mesesExamenes} meses.
                            </p>
                        </Cifra>
                    )}
                    {primero ? (
                        <Cifra
                            tono={TRATAMIENTO[primero.estado].tono}
                            icono={Pill}
                            valor={Math.max(0, diasEntre(hoy, primero.hasta!))}
                            total={Math.max(1, diasEntre(primero.formulado, primero.hasta!))}
                            cifra={primero.hasta! < hoy ? 'Se acabó' : `Quedan ${enDias(diasEntre(hoy, primero.hasta!))}`}
                        >
                            <p>De tratamiento formulado, hasta el {dia(primero.hasta!)}.</p>
                        </Cifra>
                    ) : (
                        <Cifra tono="gris" icono={Pill} valor={0} total={1} cifra="Tratamiento">
                            <p>No hay fórmulas de los últimos meses en las historias que tiene AgenIA.</p>
                        </Cifra>
                    )}
                </div>

                {nota && (
                    <p className="flex gap-2 rounded-xl bg-blue-50 p-3 font-medium text-blue-900">
                        <Info aria-hidden className="h-5 w-5 shrink-0" /> <span>{nota}</span>
                    </p>
                )}
                {valores.length > 0 && (
                    <p className="flex gap-2 rounded-xl bg-red-50 p-3 font-medium text-red-900">
                        <TriangleAlert aria-hidden className="h-5 w-5 shrink-0" /> <span>Revise primero, según el listado de la EPS: {valores.join(' · ')}.</span>
                    </p>
                )}

                {examenes.length > 0 && (
                    <div>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <Titulo>Exámenes por resolver</Titulo>
                            {faltan.length > 1 && onOrdenar && (
                                <button
                                    type="button"
                                    onClick={() => onOrdenar(faltan)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                                >
                                    <ClipboardPlus aria-hidden className="h-4 w-4" /> Ordenar los {faltan.length} que faltan
                                </button>
                            )}
                        </div>
                        {porVer.length > 0 ? (
                            <ul className="grid gap-2.5 md:grid-cols-2">
                                {porVer.map((e) => (
                                    <Examen key={e.clave} e={e} onOrdenar={onOrdenar} />
                                ))}
                            </ul>
                        ) : (
                            <p className="text-zinc-700">Ninguno.</p>
                        )}
                        {bien.length > 0 && (
                            <details className="group mt-2.5">
                                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-1.5">
                                    <ChevronRight aria-hidden className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-90" />
                                    <span className="mr-1 font-medium text-zinc-800">Ya los tiene ({bien.length})</span>
                                    {bien.map((e) => (
                                        <Marca key={e.clave} tono="bien" icono={BadgeCheck}>
                                            {enFrase(e.nombre)}
                                        </Marca>
                                    ))}
                                </summary>
                                <ul className="mt-2.5 grid gap-2.5 md:grid-cols-2">
                                    {bien.map((e) => (
                                        <Examen key={e.clave} e={e} />
                                    ))}
                                </ul>
                            </details>
                        )}
                        <Aclara>
                            {alerta.laboratorioLeido
                                ? `Fechas del laboratorio del hospital${ficha.laboratorioIso ? `, leídas el ${formatAppointmentShort(ficha.laboratorioIso)}` : ''}. Los hechos en otro laboratorio no salen: pregúntele al paciente.`
                                : 'AgenIA todavía no ha leído el laboratorio de este paciente: no se sabe si se los hizo.'}
                        </Aclara>
                    </div>
                )}
                {tratamiento.length > 0 && (
                    <div>
                        <Titulo>Tratamiento que trae formulado</Titulo>
                        <ul className="mt-2 grid max-h-96 gap-2.5 overflow-y-auto p-px md:grid-cols-2">
                            {tratamiento.map((m) => (
                                <Medicamento key={m.codigo + m.nombre} m={m} hoy={hoy} />
                            ))}
                        </ul>
                        <Aclara>Es lo formulado en el hospital. No dice si el paciente lo está tomando.</Aclara>
                    </div>
                )}
                <details className="group text-xs text-zinc-600">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium">
                        <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-open:rotate-90" /> Por qué sale como crónico
                    </summary>
                    <ul className="mt-1.5 space-y-0.5 pl-5.5">
                        {alerta.enfermedades.map((e) => (
                            <li key={e.clave}>
                                {e.nombre}: {e.dice.map((d) => DICE[d]).join(' y ')}
                                {e.fechaIso && `, ${e.veces === 1 ? 'una atención' : `${e.veces} atenciones`}, la última el ${formatDateShort(e.fechaIso)}`}
                            </li>
                        ))}
                        {ficha.listados.length > 0 && <li>Está en el listado {ficha.listados.map((l) => `«${l}»`).join(', ')}</li>}
                    </ul>
                </details>
            </div>
        </section>
    );
}
