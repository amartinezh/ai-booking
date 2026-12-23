import { HeartPulse } from 'lucide-react';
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

/** Al mediodía en UTC, para que en Bogotá siga siendo el mismo día. */
const dia = (d: string) => formatDateShort(`${d}T12:00:00Z`);

const VERDE = 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-100';
const AMBAR = 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100';
const ROJO = 'bg-red-100 text-red-900 dark:bg-red-900/60 dark:text-red-100';
const GRIS = 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100';
const AZUL = 'bg-blue-100 text-blue-900 dark:bg-blue-900/60 dark:text-blue-100';

const COLOR_EXAMEN: Record<EstadoExamenCronico, string> = {
    AL_DIA: VERDE,
    RECIBIDO: VERDE,
    ANOTADO: VERDE,
    ORDENADO: AMBAR,
    VENCIDO: ROJO,
    SIN_REGISTRO: ROJO,
    SIN_CONFIRMAR: GRIS,
};
const SIN_PENDIENTE = new Set<EstadoExamenCronico>(['AL_DIA', 'RECIBIDO', 'ANOTADO']);
const TRATAMIENTO: Record<MedicamentoDelCronico['estado'], { texto: string; color: string }> = {
    VIGENTE: { texto: 'Vigente', color: VERDE },
    POR_ACABARSE: { texto: 'Por acabarse', color: AMBAR },
    TERMINADO: { texto: 'Se acabó', color: ROJO },
    SIN_FECHA: { texto: 'Sin duración escrita', color: GRIS },
};

const Marca = ({ color, children }: { color: string; children: React.ReactNode }) => (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{children}</span>
);

function Examen({ e, onOrdenar }: { e: ExamenDelCronico; onOrdenar?: (claves: ExamenCronico[]) => void }) {
    return (
        <li className="flex items-start justify-between gap-3 py-1.5">
            <span className="min-w-0 flex-1">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{e.nombre}</span>
                <span className="block text-xs text-zinc-600 dark:text-zinc-300">
                    {[
                        e.fecha ? `Último: ${dia(e.fecha)}` : e.estado === 'SIN_CONFIRMAR' ? null : 'Ninguno en los últimos 2 años',
                        e.ordenado && !SIN_PENDIENTE.has(e.estado) && `Ordenado el ${dia(e.ordenado)}`,
                        e.estado === 'ORDENADO' && 'pregúntele si se lo hizo',
                        e.resultado &&
                            `Valor escrito: ${e.resultado.valor} (${e.resultado.fechaExamenes ? `examen del ${e.resultado.fechaExamenes}` : `en la consulta del ${formatDateShort(e.resultado.fechaIso)}`})`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
                {e.ordenadoHoy ? <Marca color={AZUL}>En las órdenes de hoy</Marca> : <Marca color={COLOR_EXAMEN[e.estado]}>{TEXTO_ESTADO_EXAMEN[e.estado]}</Marca>}
                {(e.falta || e.estado === 'ORDENADO') && !e.ordenadoHoy && onOrdenar && (
                    <button
                        type="button"
                        onClick={() => onOrdenar([e.clave])}
                        aria-label={`Ordenar ${e.nombre}`}
                        className="text-xs font-semibold text-blue-700 underline dark:text-blue-300"
                    >
                        {e.falta ? 'Ordenar' : 'Ordenar de nuevo'}
                    </button>
                )}
            </span>
        </li>
    );
}

function Medicamento({ m }: { m: MedicamentoDelCronico }) {
    return (
        <li className="flex items-start justify-between gap-3 py-1.5">
            <span className="min-w-0 flex-1">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">{m.nombre}</span>
                {m.indicacion && <span className="block text-zinc-700 dark:text-zinc-200">{m.indicacion}</span>}
                <span className="block text-xs text-zinc-600 dark:text-zinc-300">
                    Formulado el {dia(m.formulado)}
                    {m.hasta && ` · alcanza hasta el ${dia(m.hasta)}`}
                    {m.proximaEntrega && ` · próxima entrega desde el ${dia(m.proximaEntrega)}`}
                </span>
            </span>
            {m.formuladoHoy ? <Marca color={AZUL}>En la fórmula de hoy</Marca> : <Marca color={TRATAMIENTO[m.estado].color}>{TRATAMIENTO[m.estado].texto}</Marca>}
        </li>
    );
}

const DICE = { HISTORIA: 'historia del hospital', LISTADO: 'listado de la EPS', HOY: 'consulta de hoy' } as const;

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
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                No se pudo revisar si es un paciente crónico. Mírelo en el sistema del hospital.
            </p>
        );
    if (!alerta.esCronico)
        return (
            <p className="rounded-xl border border-zinc-200 px-4 py-3 text-sm text-zinc-700 dark:border-zinc-700 dark:text-zinc-200">
                No se encontró una enfermedad crónica en lo que AgenIA ha leído del hospital. Eso no quiere decir que no la tenga.
            </p>
        );

    const { control, examenes, tratamiento, pendientes, valores } = alerta;
    const controlMal = alerta.enPrograma && control.estado !== 'AL_DIA';
    const atento = controlMal || pendientes.length > 0 || valores.length > 0;
    // Lo que hay que resolver, a la vista; lo que está bien, recogido: debajo vienen las alergias.
    const bien = examenes.filter((e) => SIN_PENDIENTE.has(e.estado) && !e.ordenadoHoy);
    const porVer = examenes.filter((e) => !bien.includes(e));
    const faltan = examenes.filter((e) => e.falta).map((e) => e.clave);
    return (
        <section
            id="aviso-cronico"
            tabIndex={-1}
            aria-labelledby="cronico-titulo"
            className={`scroll-mt-6 rounded-xl border-2 p-4 text-sm ${
                atento ? 'border-amber-400 bg-amber-50/60 dark:border-amber-600 dark:bg-amber-950/30' : 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/30'
            }`}
        >
            <div className="flex flex-wrap items-center gap-2">
                <HeartPulse aria-hidden className={`h-5 w-5 ${atento ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`} />
                <h2 id="cronico-titulo" className="text-base font-semibold text-zinc-900 dark:text-white">
                    Paciente crónico
                </h2>
                {alerta.enfermedades.map((e) => (
                    <Marca key={e.clave} color={GRIS}>
                        {e.nombre}
                    </Marca>
                ))}
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                {[
                    ...alerta.enfermedades.map(
                        (e) =>
                            `${e.nombre}: ${e.dice.map((d) => DICE[d]).join(' y ')}${e.fechaIso ? `, ${e.veces === 1 ? 'una atención' : `${e.veces} atenciones`}, la última el ${formatDateShort(e.fechaIso)}` : ''}`,
                    ),
                    ...(ficha.listados.length > 0 ? [`Está en el listado ${ficha.listados.map((l) => `«${l}»`).join(', ')}`] : []),
                ].join(' · ')}
            </p>

            {alerta.enPrograma && (
                <p className={`mt-3 font-medium ${controlMal ? 'text-red-800 dark:text-red-200' : 'text-emerald-900 dark:text-emerald-100'}`}>
                    {control.fecha
                        ? `Último control de crónicos: ${dia(control.fecha)}${controlMal ? `. Pasaron más de ${LIMITES_CRONICOS.mesesControl} meses.` : ', al día.'}`
                        : 'No aparece ningún control de crónicos.'}
                    {control.proximo && <span className="font-normal"> Próximo según la EPS: {dia(control.proximo)}.</span>}
                </p>
            )}
            {nota && <p className="mt-1 text-zinc-800 dark:text-zinc-100">{nota}</p>}
            {valores.length > 0 && (
                <p className="mt-1 font-medium text-red-800 dark:text-red-200">Revise primero, según el listado de la EPS: {valores.join(' · ')}.</p>
            )}

            <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
                {examenes.length > 0 && (
                    <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-semibold text-zinc-900 dark:text-white">Exámenes, cada {LIMITES_CRONICOS.mesesExamenes} meses</h3>
                            {faltan.length > 1 && onOrdenar && (
                                <button
                                    type="button"
                                    onClick={() => onOrdenar(faltan)}
                                    className="rounded-lg bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                                >
                                    Ordenar los {faltan.length} que faltan
                                </button>
                            )}
                        </div>
                        <ul className="mt-1 divide-y divide-zinc-100 dark:divide-zinc-800">
                            {porVer.map((e) => (
                                <Examen key={e.clave} e={e} onOrdenar={onOrdenar} />
                            ))}
                        </ul>
                        {bien.length > 0 && (
                            <details className="mt-1">
                                <summary className="cursor-pointer text-emerald-800 dark:text-emerald-200">
                                    <span className="font-medium">Ya los tiene ({bien.length}):</span> {bien.map((e) => enFrase(e.nombre)).join(', ')}
                                </summary>
                                <ul className="mt-1 divide-y divide-zinc-100 dark:divide-zinc-800">
                                    {bien.map((e) => (
                                        <Examen key={e.clave} e={e} />
                                    ))}
                                </ul>
                            </details>
                        )}
                        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">
                            {alerta.laboratorioLeido
                                ? `Fechas del laboratorio del hospital${ficha.laboratorioIso ? `, leídas el ${formatAppointmentShort(ficha.laboratorioIso)}` : ''}. Los hechos en otro laboratorio no salen: pregúntele al paciente.`
                                : 'AgenIA todavía no ha leído el laboratorio de este paciente: no se sabe si se los hizo.'}
                        </p>
                    </div>
                )}
                <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
                    <h3 className="font-semibold text-zinc-900 dark:text-white">Tratamiento que trae formulado</h3>
                    {tratamiento.length === 0 ? (
                        <p className="mt-1 text-zinc-700 dark:text-zinc-200">No hay fórmulas de los últimos meses en las historias que tiene AgenIA.</p>
                    ) : (
                        <ul className="mt-1 max-h-60 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
                            {tratamiento.map((m) => (
                                <Medicamento key={m.codigo + m.nombre} m={m} />
                            ))}
                        </ul>
                    )}
                    <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">Es lo formulado en el hospital. No dice si el paciente lo está tomando.</p>
                </div>
            </div>
        </section>
    );
}
