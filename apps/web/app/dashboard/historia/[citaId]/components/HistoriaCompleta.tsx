import type { ReactNode } from 'react';
import { BedDouble, CalendarDays, Check, ChevronRight, ClipboardCheck, FlaskConical, Hash, Hospital, MessageSquareHeart, Pill, Scissors, Send, ShieldCheck, Stethoscope, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { PLANTILLAS_CNT, nombreTipoHistoria, normalizarBusqueda, type CampoHistoriaHis, type HistoriaClinicaHis } from '@agenia/shared';
import { formatAppointmentShort, formatDateShort } from '@/lib/date';
import { iconoDeSeccion, medidaDe } from '../../../components/medico/iconos';
import { Cuadro, Dato, Icono, Marca, TARJETA, TONOS, dicenLoMismo, nombreLegible, rotuloLegible, textoLegible, type Tono } from '../../../components/medico/piezas';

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

const TIPO_ORDEN: Record<string, [string, LucideIcon]> = {
    MEDICAMENTOS: ['Fórmula', Pill],
    LABORATORIO: ['Laboratorio', FlaskConical],
    PROCEDIMIENTO: ['Procedimientos', ClipboardCheck],
    CONSULTA: ['Consultas', Stethoscope],
    CIRUGIA: ['Cirugía', Scissors],
};

function Seccion({ titulo, icono, tono = 'azul', children }: { titulo: string; icono: LucideIcon; tono?: Tono; children: ReactNode }) {
    return (
        <section className={`p-4 sm:p-5 ${TARJETA}`}>
            <h3 className="mb-3 flex items-center gap-3 font-semibold text-zinc-900">
                <Cuadro icono={icono} className={TONOS[tono]} /> {titulo}
            </h3>
            <div className="space-y-2 text-sm text-zinc-700">{children}</div>
        </section>
    );
}

const llave = (grupo: string | null, campo: string) => normalizarBusqueda(`${grupo ?? ''} › ${campo}`);
/** Las casillas y opciones de las plantillas conocidas: en ellas un 1 es «marcada». En las demás se deja el 1. */
const CASILLAS = new Set(PLANTILLAS_CNT.flatMap((p) => p.campos.filter((c) => c.tipo === 4 || c.tipo === 5).map((c) => llave(c.grupo, c.campo))));
const marcada = (c: CampoHistoriaHis) => c.clase === 'NUMERO' && c.valor === '1' && CASILLAS.has(llave(c.grupo, c.campo));

/** Un renglón de una orden. */
const RENGLON = 'rounded-xl bg-zinc-50 px-3 py-2 ring-1 ring-zinc-200';

/** Lo marcado, lo medido y lo escrito: cada cosa como se lee más rápido. */
function Campos({ campos }: { campos: CampoHistoriaHis[] }) {
    const marcadas = campos.filter(marcada);
    const cifras = campos.filter((c) => !marcadas.includes(c) && (c.clase === 'NUMERO' || medidaDe(c.campo)));
    const escritos = campos.filter((c) => !marcadas.includes(c) && !cifras.includes(c));
    return (
        <div className="space-y-3">
            {marcadas.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                    {marcadas.map((c) => (
                        <li key={c.indice}>
                            <Marca tono="azul" icono={Check}>
                                {rotuloLegible(c.campo)}
                            </Marca>
                        </li>
                    ))}
                </ul>
            )}
            {cifras.length > 0 && (
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {cifras.map((c) => {
                        const m = medidaDe(c.campo);
                        return (
                            <div key={`${c.clase}-${c.indice}`} className={RENGLON}>
                                <dt className="flex items-center gap-1.5 text-xs text-zinc-600">
                                    <Icono de={m?.icono} className="h-3.5 w-3.5 shrink-0 text-blue-700" /> {rotuloLegible(m?.nombre ?? c.campo)}
                                </dt>
                                <dd className="font-semibold text-zinc-900">
                                    {valorVisible(c)} {m?.unidad && <span className="text-xs font-normal text-zinc-600">{m.unidad}</span>}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            )}
            {escritos.length > 0 && (
                <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {escritos.map((c) => (
                        <div key={`${c.clase}-${c.indice}`} className={c.clase === 'MEMO' ? 'sm:col-span-2' : undefined}>
                            {/* Hay campos que el hospital llama «-», o igual que su sección. */}
                            <dt className={/\p{L}/u.test(c.campo) && !dicenLoMismo(c.campo, c.grupo ?? '') ? 'text-xs text-zinc-600' : 'sr-only'}>{rotuloLegible(c.campo)}</dt>
                            <dd className="whitespace-pre-wrap break-words font-medium text-zinc-900">{valorVisible(c)}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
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
        <article className="space-y-3">
            <header className={`flex flex-wrap items-center gap-4 p-4 sm:p-5 ${TARJETA}`}>
                <Cuadro icono={CalendarDays} className="bg-blue-700 text-white" />
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-zinc-900">
                        {nombreTipoHistoria(historia.tipo)} del {formatAppointmentShort(r.historia.guardadaIso)}
                    </h2>
                    <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-700">
                        {r.historia.nombreServicio && (
                            <Dato icono={Stethoscope} etiqueta="Servicio">
                                {rotuloLegible(r.historia.nombreServicio)}
                            </Dato>
                        )}
                        {r.medico.nombre && (
                            <Dato icono={UserRound} etiqueta="Profesional">
                                {junto([nombreLegible(r.medico.nombre), r.medico.registro && `Registro ${r.medico.registro}`])}
                            </Dato>
                        )}
                        {r.afiliacion.administradora && (
                            <Dato icono={ShieldCheck} etiqueta="Aseguradora">
                                {r.afiliacion.administradora}
                            </Dato>
                        )}
                        <Dato icono={Hash} etiqueta="Número">
                            {junto([r.historia.numero, r.historia.nombrePlantilla && rotuloLegible(r.historia.nombrePlantilla)])}
                        </Dato>
                        {historia.conIngreso && (
                            <Dato icono={Hospital} etiqueta="Ingreso">
                                Con ingreso (urgencias u hospitalización)
                            </Dato>
                        )}
                    </div>
                </div>
            </header>

            {r.diagnosticos.length > 0 && (
                <Seccion titulo="Diagnósticos" icono={ClipboardCheck}>
                    <ul className="space-y-1.5">
                        {r.diagnosticos.map((d, i) => (
                            <li key={i} className={`flex flex-wrap items-center gap-2 ${RENGLON}`}>
                                <span className="rounded-lg bg-blue-700 px-2 py-0.5 text-xs font-bold text-white">{d.cie10}</span>
                                <span className="font-medium text-zinc-900">{textoLegible(d.descripcion ?? '')}</span>
                                {d.principal && <Marca tono="azul">Principal</Marca>}
                                {d.tipo && <span className="text-xs text-zinc-600">{d.tipo}</span>}
                            </li>
                        ))}
                    </ul>
                </Seccion>
            )}

            {porGrupo(conValor).map((g) => (
                <Seccion key={g.grupo} titulo={rotuloLegible(g.grupo)} icono={iconoDeSeccion(g.grupo)}>
                    <Campos campos={g.campos} />
                </Seccion>
            ))}

            {r.ordenes.map((o) => {
                const [nombre, icono] = TIPO_ORDEN[o.tipo] ?? ['Orden', ClipboardCheck];
                return (
                <Seccion key={`${o.tipo}-${o.numero}`} titulo={`${nombre} N.º ${o.numero}`} icono={icono} tono="orden">
                    {o.desdeIso && <p>Posfechada: se reclama desde el {formatDateShort(o.desdeIso)}.</p>}
                    <ul className="space-y-2">
                        {o.medicamentos.map((m, i) => (
                            <li key={`m${i}`} className={RENGLON}>
                                <strong className="font-semibold text-zinc-900">{textoLegible(m.nombre)}</strong>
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
                            <li key={`e${i}`} className={RENGLON}>
                                <strong className="font-semibold text-zinc-900">{textoLegible(e.nombre)}</strong> {junto([e.codigo, e.cantidad !== null && `Cantidad ${e.cantidad}`])}
                                {e.indicacion && <span className="block whitespace-pre-wrap">{e.indicacion}</span>}
                            </li>
                        ))}
                    </ul>
                </Seccion>
                );
            })}

            {r.remisiones.map((x) => (
                <Seccion key={x.numero} titulo={`Remisión N.º ${x.numero}`} icono={Send} tono="orden">
                    <p>{junto([x.remiteA, x.servicioPedido, x.cups && `CUPS ${x.cups}`])}</p>
                    {x.motivo && <p className="whitespace-pre-wrap">Motivo: {x.motivo}</p>}
                    {x.observaciones && <p className="whitespace-pre-wrap">Observaciones: {x.observaciones}</p>}
                    {caso.has(x.numero) && <p className="whitespace-pre-wrap">Caso clínico: {caso.get(x.numero)}</p>}
                </Seccion>
            ))}

            {r.interconsultas.length > 0 && (
                <Seccion titulo="Interconsultas" icono={UsersRound} tono="orden">
                    {r.interconsultas.map((x, i) => (
                        <p key={i} className="whitespace-pre-wrap">
                            {junto([x.especialidad, x.observacion])}
                        </p>
                    ))}
                </Seccion>
            )}

            {r.incapacidades.length > 0 && (
                <Seccion titulo="Incapacidades" icono={BedDouble} tono="orden">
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
                <Seccion titulo="Indicaciones" icono={MessageSquareHeart} tono="orden">
                    {r.indicaciones.map((x, i) => (
                        <p key={i} className="whitespace-pre-wrap">
                            {x}
                        </p>
                    ))}
                </Seccion>
            )}

            {enCero.length > 0 && (
                <details className={`group p-4 text-sm sm:p-5 ${TARJETA}`}>
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-zinc-800">
                        <ChevronRight aria-hidden className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-90" />
                        <span>Campos grabados en 0 ({enCero.length})</span>
                    </summary>
                    <p className="my-3 text-zinc-600">
                        El sistema del hospital guarda 0 tanto para «no» como para lo que no se llenó. No lo tome como una respuesta negativa.
                    </p>
                    <Campos campos={enCero} />
                </details>
            )}
        </article>
    );
}
