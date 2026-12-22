import type { ReactNode } from 'react';
import { nombreTipoHistoria, type CampoHistoriaHis, type HistoriaClinicaHis } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';

/** Las fechas de un campo vienen como día de calendario («2026-12-22»): no se pasan por la zona horaria. */
function valorVisible(c: CampoHistoriaHis): string {
    const m = c.clase === 'FECHA' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.valor) : null;
    return m ? `${m[3]}/${m[2]}/${m[1]}` : c.valor;
}

/** Los campos seguidos del mismo grupo, en el orden de la plantilla. */
function porGrupo(campos: CampoHistoriaHis[]): { grupo: string; campos: CampoHistoriaHis[] }[] {
    const grupos = new Map<string, CampoHistoriaHis[]>();
    for (const c of campos) {
        const g = c.grupo ?? 'Sin grupo';
        grupos.set(g, [...(grupos.get(g) ?? []), c]);
    }
    return [...grupos].map(([grupo, lista]) => ({ grupo, campos: lista }));
}

const TIPO_ORDEN: Record<string, string> = {
    MEDICAMENTOS: 'Fórmula',
    LABORATORIO: 'Laboratorio',
    PROCEDIMIENTO: 'Procedimientos',
    CONSULTA: 'Consultas',
    CIRUGIA: 'Cirugía',
};

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
    return (
        <section className="border-t border-zinc-200 pt-4 dark:border-zinc-700">
            <h3 className="mb-2 font-semibold text-zinc-900 dark:text-white">{titulo}</h3>
            <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-200">{children}</div>
        </section>
    );
}

function Campos({ campos }: { campos: CampoHistoriaHis[] }) {
    return (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {campos.map((c) => (
                <div key={`${c.clase}-${c.indice}`} className={c.clase === 'MEMO' ? 'sm:col-span-2' : undefined}>
                    <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{c.campo}</dt>
                    <dd className="whitespace-pre-wrap break-words">{valorVisible(c)}</dd>
                </div>
            ))}
        </dl>
    );
}

const junto = (partes: (string | null | undefined | false)[]) => partes.filter(Boolean).join(' · ');

/**
 * Una historia del hospital completa. Muestra lo grabado sin interpretarlo: un
 * número en 0 puede ser «no» o «no se llenó» según el campo, así que va aparte
 * con esa advertencia en vez de traducirse.
 */
export default function HistoriaCompleta({ historia }: { historia: HistoriaClinicaHis }) {
    const { resumen: r } = historia;
    const enCero = historia.campos.filter((c) => c.clase === 'NUMERO' && c.valor === '0');
    const conValor = historia.campos.filter((c) => !enCero.includes(c));
    const caso = new Map(historia.casosClinicos.map((c) => [c.remision, c.texto]));

    return (
        <article className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
            <header className="text-sm text-zinc-600 dark:text-zinc-300">
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                    {nombreTipoHistoria(historia.tipo)} del {formatAppointmentShort(r.historia.guardadaIso)}
                </h2>
                <p>
                    {junto([
                        r.historia.nombreServicio,
                        r.medico.nombre,
                        r.medico.registro && `Registro ${r.medico.registro}`,
                        `N.º ${r.historia.numero}`,
                    ])}
                </p>
                <p>
                    {junto([
                        r.historia.nombrePlantilla,
                        r.afiliacion.administradora,
                        historia.conIngreso && 'Con ingreso (urgencias u hospitalización)',
                    ])}
                </p>
            </header>

            {r.diagnosticos.length > 0 && (
                <Seccion titulo="Diagnósticos">
                    <ul className="space-y-1">
                        {r.diagnosticos.map((d, i) => (
                            <li key={i}>
                                <strong>{d.cie10}</strong> {d.descripcion}
                                {d.principal && ' (principal)'}
                                {d.tipo && <span className="text-zinc-500"> · {d.tipo}</span>}
                            </li>
                        ))}
                    </ul>
                </Seccion>
            )}

            {porGrupo(conValor).map((g) => (
                <Seccion key={g.grupo} titulo={g.grupo}>
                    <Campos campos={g.campos} />
                </Seccion>
            ))}

            {r.ordenes.map((o) => (
                <Seccion key={`${o.tipo}-${o.numero}`} titulo={`${TIPO_ORDEN[o.tipo] ?? 'Orden'} N.º ${o.numero}`}>
                    {o.desdeIso && <p>Posfechada: se reclama desde el {formatDateShort(o.desdeIso)}.</p>}
                    <ul className="space-y-2">
                        {o.medicamentos.map((m, i) => (
                            <li key={`m${i}`}>
                                <strong>{m.nombre}</strong>
                                <span className="block">
                                    {junto([
                                        m.concentracion,
                                        m.forma,
                                        m.via,
                                        m.cantidad !== null && `Cantidad ${m.cantidad}`,
                                        m.duracionDias !== null && `${m.duracionDias} días`,
                                        m.entregado && 'Entregado por farmacia',
                                    ])}
                                </span>
                                {(m.indicacion ?? m.frecuencia) && (
                                    <span className="block whitespace-pre-wrap">{m.indicacion ?? m.frecuencia}</span>
                                )}
                            </li>
                        ))}
                        {o.examenes.map((e, i) => (
                            <li key={`e${i}`}>
                                <strong>{e.nombre}</strong> {junto([e.codigo, e.cantidad !== null && `Cantidad ${e.cantidad}`])}
                                {e.indicacion && <span className="block whitespace-pre-wrap">{e.indicacion}</span>}
                            </li>
                        ))}
                    </ul>
                </Seccion>
            ))}

            {r.remisiones.map((x) => (
                <Seccion key={x.numero} titulo={`Remisión N.º ${x.numero}`}>
                    <p>{junto([x.remiteA, x.servicioPedido, x.cups && `CUPS ${x.cups}`])}</p>
                    {x.motivo && <p className="whitespace-pre-wrap">Motivo: {x.motivo}</p>}
                    {x.observaciones && <p className="whitespace-pre-wrap">Observaciones: {x.observaciones}</p>}
                    {caso.has(x.numero) && <p className="whitespace-pre-wrap">Caso clínico: {caso.get(x.numero)}</p>}
                </Seccion>
            ))}

            {r.interconsultas.length > 0 && (
                <Seccion titulo="Interconsultas">
                    {r.interconsultas.map((x, i) => (
                        <p key={i} className="whitespace-pre-wrap">
                            {junto([x.especialidad, x.observacion])}
                        </p>
                    ))}
                </Seccion>
            )}

            {r.incapacidades.length > 0 && (
                <Seccion titulo="Incapacidades">
                    {r.incapacidades.map((x) => (
                        <p key={x.numero}>
                            {junto([
                                `N.º ${x.numero}`,
                                x.desdeIso && `Desde el ${formatDateShort(x.desdeIso)}`,
                                x.dias !== null && `${x.dias} días`,
                                x.prorroga && 'Prórroga',
                                x.tipo,
                                x.origen,
                                x.observacion,
                            ])}
                        </p>
                    ))}
                </Seccion>
            )}

            {r.indicaciones.length > 0 && (
                <Seccion titulo="Indicaciones">
                    {r.indicaciones.map((x, i) => (
                        <p key={i} className="whitespace-pre-wrap">
                            {x}
                        </p>
                    ))}
                </Seccion>
            )}

            {enCero.length > 0 && (
                <details className="border-t border-zinc-200 pt-4 text-sm dark:border-zinc-700">
                    <summary className="cursor-pointer font-medium text-zinc-700 dark:text-zinc-200">
                        Campos grabados en 0 ({enCero.length})
                    </summary>
                    <p className="my-2 text-zinc-500">
                        El sistema del hospital guarda 0 tanto para «no» como para lo que no se llenó. No lo tome como una
                        respuesta negativa.
                    </p>
                    <Campos campos={enCero} />
                </details>
            )}
        </article>
    );
}
