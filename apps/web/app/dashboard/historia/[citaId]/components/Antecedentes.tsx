import type { AlergiaRegistrada } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import type { antecedentesDeLaCitaAction } from '@/app/actions/historia-hospital';

const deDonde = (x: { fechaIso: string; medico: string | null; veces: number }) =>
    `${formatDateShort(x.fechaIso)}${x.medico ? ` · ${x.medico}` : ''}${x.veces > 1 ? ` · igual en ${x.veces} atenciones` : ''}`;

function Alergia({ a }: { a: AlergiaRegistrada }) {
    return (
        <li>
            <span className="whitespace-pre-wrap font-medium text-zinc-900 dark:text-zinc-100">{a.texto}</span>{' '}
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{deDonde(a)}</span>
        </li>
    );
}

/**
 * Las alergias y los exámenes que ya están escritos en la historia del hospital.
 * Nunca dice «no tiene alergias»: dice qué quedó escrito, y pide preguntar.
 */
export default function Antecedentes({ res }: { res: Awaited<ReturnType<typeof antecedentesDeLaCitaAction>> }) {
    if (!res.success)
        return (
            <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                No se pudieron traer las alergias ni los exámenes del hospital. {res.error} Pregúntele al paciente y mírelos en el
                sistema del hospital.
            </p>
        );
    const { alergias, examenes, revisadas, alDiaDesde } = res.datos;
    const registra = alergias.filter((a) => !a.niega);
    const niega = alergias.filter((a) => a.niega);
    return (
        <div className="grid items-start gap-3 lg:grid-cols-2">
            <section
                aria-labelledby="alergias"
                className={`rounded-xl border p-4 text-sm ${
                    registra.length > 0
                        ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950'
                        : 'border-zinc-200 dark:border-zinc-700'
                }`}
            >
                <h2 id="alergias" className="mb-2 text-base font-semibold text-zinc-900 dark:text-white">
                    Alergias en la historia del hospital
                </h2>
                {registra.length > 0 && (
                    <ul className="max-h-52 space-y-1 overflow-y-auto">
                        {registra.map((a) => (
                            <Alergia key={a.texto} a={a} />
                        ))}
                    </ul>
                )}
                {niega.length > 0 && (
                    <p className="mt-2 text-zinc-700 dark:text-zinc-200">
                        {registra.length > 0 ? 'En otras atenciones quedó' : 'Quedó'} escrito que no tiene, la última vez el{' '}
                        {formatDateShort(niega.map((a) => a.fechaIso).sort().at(-1)!)}.
                    </p>
                )}
                {alergias.length === 0 && (
                    <p className="text-zinc-700 dark:text-zinc-200">
                        {revisadas === 0
                            ? 'AgenIA todavía no tiene historias de este paciente.'
                            : `No hay nada escrito sobre alergias en las ${revisadas} atenciones que tiene AgenIA.`}
                    </p>
                )}
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">
                    Pregúntele siempre al paciente: aquí solo sale lo que alguien escribió
                    {alDiaDesde ? `, leído el ${formatAppointmentShort(alDiaDesde)}` : ', y todavía puede faltar parte por leer'}.
                </p>
            </section>
            <section aria-labelledby="examenes-hospital" className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-700">
                <h2 id="examenes-hospital" className="mb-2 text-base font-semibold text-zinc-900 dark:text-white">
                    Exámenes que anotó el médico
                </h2>
                {examenes.length === 0 ? (
                    <p className="text-zinc-700 dark:text-zinc-200">No hay resultados escritos en las historias que tiene AgenIA.</p>
                ) : (
                    <div className="max-h-52 space-y-1 overflow-y-auto">
                        {examenes.map((e, i) => (
                            <details key={e.fechaIso + i} open={i === 0}>
                                <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-100">
                                    {e.fechaExamenes ? `Exámenes del ${e.fechaExamenes}` : 'Exámenes sin fecha propia'}
                                    <span className="ml-1 text-xs font-normal text-zinc-500 dark:text-zinc-400">escritos el {deDonde(e)}</span>
                                </summary>
                                <dl className="mb-2 mt-1 space-y-0.5 pl-4">
                                    {e.resultados.map((r, j) => (
                                        <div key={j}>
                                            <dt className="inline text-zinc-600 dark:text-zinc-300">{r.examen}: </dt>
                                            <dd className="inline whitespace-pre-wrap text-zinc-900 dark:text-zinc-100">{r.valor}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </details>
                        ))}
                    </div>
                )}
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-300">
                    Es lo que el médico copió en la consulta, no el informe del laboratorio.
                </p>
            </section>
        </div>
    );
}
