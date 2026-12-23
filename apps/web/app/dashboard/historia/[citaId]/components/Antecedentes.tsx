import { ChevronRight, Info, ShieldAlert, ShieldQuestionMark, TestTubes, TriangleAlert } from 'lucide-react';
import type { AlergiaRegistrada } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import type { antecedentesDeLaCitaAction } from '@/app/actions/historia-hospital';
import { Cuadro, TARJETA, TONOS } from '../../../components/medico/piezas';

const deDonde = (x: { fechaIso: string; medico: string | null; veces: number }) =>
    `${formatDateShort(x.fechaIso)}${x.medico ? ` · ${x.medico}` : ''}${x.veces > 1 ? ` · igual en ${x.veces} atenciones` : ''}`;

function Alergia({ a }: { a: AlergiaRegistrada }) {
    return (
        <li className="rounded-xl bg-white px-3 py-2 ring-1 ring-red-200">
            <span className="block whitespace-pre-wrap font-semibold text-red-900">{a.texto}</span>
            <span className="text-xs text-zinc-600">{deDonde(a)}</span>
        </li>
    );
}

const Aclara = ({ children }: { children: React.ReactNode }) => (
    <p className="mt-3 flex gap-1.5 text-xs text-zinc-600">
        <Info aria-hidden className="h-4 w-4 shrink-0 text-zinc-500" /> <span>{children}</span>
    </p>
);

/**
 * Las alergias y los exámenes que ya están escritos en la historia del hospital.
 * Nunca dice «no tiene alergias»: dice qué quedó escrito, y pide preguntar.
 */
export default function Antecedentes({ res }: { res: Awaited<ReturnType<typeof antecedentesDeLaCitaAction>> }) {
    if (!res.success)
        return (
            <p role="alert" className="flex gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-300">
                <TriangleAlert aria-hidden className="h-5 w-5 shrink-0" />
                <span>
                    No se pudieron traer las alergias ni los exámenes del hospital. {res.error} Pregúntele al paciente y mírelos en el sistema del hospital.
                </span>
            </p>
        );
    const { alergias, examenes, revisadas, alDiaDesde } = res.datos;
    const registra = alergias.filter((a) => !a.niega);
    const niega = alergias.filter((a) => a.niega);
    const hay = registra.length > 0;
    return (
        <div className="grid items-start gap-4 lg:grid-cols-2">
            <section aria-labelledby="alergias" className={`p-4 text-sm sm:p-5 ${hay ? 'rounded-2xl bg-red-50 ring-2 ring-red-400' : TARJETA}`}>
                <div className="mb-3 flex items-center gap-3">
                    <Cuadro icono={hay ? ShieldAlert : ShieldQuestionMark} className={hay ? 'bg-red-600 text-white' : TONOS.gris} />
                    <h2 id="alergias" className="text-base font-semibold text-zinc-900">
                        Alergias en la historia del hospital
                    </h2>
                </div>
                {hay && (
                    <ul className="max-h-52 space-y-1.5 overflow-y-auto p-px">
                        {registra.map((a) => (
                            <Alergia key={a.texto} a={a} />
                        ))}
                    </ul>
                )}
                {niega.length > 0 && (
                    <p className={`text-zinc-700 ${hay ? 'mt-2' : ''}`}>
                        {hay ? 'En otras atenciones quedó' : 'Quedó'} escrito que no tiene, la última vez el{' '}
                        {formatDateShort(niega.map((a) => a.fechaIso).sort().at(-1)!)}.
                    </p>
                )}
                {alergias.length === 0 && (
                    <p className="text-zinc-700">
                        {revisadas === 0
                            ? 'AgenIA todavía no tiene historias de este paciente.'
                            : `No hay nada escrito sobre alergias en las ${revisadas} atenciones que tiene AgenIA.`}
                    </p>
                )}
                <Aclara>
                    Pregúntele siempre al paciente: aquí solo sale lo que alguien escribió
                    {alDiaDesde ? `, leído el ${formatAppointmentShort(alDiaDesde)}` : ', y todavía puede faltar parte por leer'}.
                </Aclara>
            </section>
            <section aria-labelledby="examenes-hospital" className={`p-4 text-sm sm:p-5 ${TARJETA}`}>
                <div className="mb-3 flex items-center gap-3">
                    <Cuadro icono={TestTubes} />
                    <h2 id="examenes-hospital" className="text-base font-semibold text-zinc-900">
                        Exámenes que anotó el médico
                    </h2>
                </div>
                {examenes.length === 0 ? (
                    <p className="text-zinc-700">No hay resultados escritos en las historias que tiene AgenIA.</p>
                ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto p-px">
                        {examenes.map((e, i) => (
                            <details key={e.fechaIso + i} open={i === 0} className="group">
                                <summary className="flex cursor-pointer list-none items-start gap-1.5">
                                    <ChevronRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90" />
                                    <span>
                                        <span className="font-medium text-zinc-900">{e.fechaExamenes ? `Exámenes del ${e.fechaExamenes}` : 'Exámenes sin fecha propia'}</span>
                                        <span className="block text-xs text-zinc-600">escritos el {deDonde(e)}</span>
                                    </span>
                                </summary>
                                <dl className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1.5">
                                    {e.resultados.map((r, j) => (
                                        <div key={j} className="rounded-lg bg-zinc-50 px-2.5 py-1.5">
                                            <dt className="text-xs text-zinc-600">{r.examen}</dt>
                                            <dd className="whitespace-pre-wrap break-words font-semibold text-zinc-900">{r.valor}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </details>
                        ))}
                    </div>
                )}
                <Aclara>Es lo que el médico copió en la consulta, no el informe del laboratorio.</Aclara>
            </section>
        </div>
    );
}
