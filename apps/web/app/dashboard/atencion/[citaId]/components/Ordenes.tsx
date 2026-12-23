'use client';

import { Children } from 'react';
import { BedDouble, Calculator, FlaskConical, MessageSquareHeart, Pill, Plus, Send, Trash2, UsersRound, type LucideIcon } from 'lucide-react';
import {
    LIMITES_ATENCION,
    ORIGENES_INCAPACIDAD,
    TIPOS_INCAPACIDAD,
    UNIDADES_FRECUENCIA,
    VIAS_ADMINISTRACION,
    cantidadCalculada,
    type CatalogoClinico,
    type ContenidoAtencion,
    type ProblemaAtencion,
} from '@agenia/shared';
import BuscadorCatalogo from './BuscadorCatalogo';
import { BOTON_ICONO, rotuloLegible } from '../../../components/medico/piezas';
import { CAJA, ETIQUETA, Graves, LlenadoPorIa, Problemas, Seccion, TEXTO } from './piezas';

export interface PropsOrdenes {
    contenido: ContenidoAtencion;
    cambiar: (parte: Partial<ContenidoAtencion>) => void;
    catalogos: Record<CatalogoClinico, number>;
    hoy: string;
    de: (donde: string) => { errores: ProblemaAtencion[]; avisos: ProblemaAtencion[] };
    /** Las listas que llenó la IA y falta revisar. */
    porRevisar: string[];
    onRevisado: (donde: string[]) => void;
}

type Lista = 'diagnosticos' | 'medicamentos' | 'examenes' | 'remisiones' | 'interconsultas';

function Texto({
    etiqueta,
    valor,
    onChange,
    largo,
    ...resto
}: { etiqueta: string; valor: string; onChange: (v: string) => void; largo?: boolean } & Pick<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'inputMode'
>) {
    return (
        <label className={`${ETIQUETA} ${largo ? 'col-span-full' : ''}`}>
            {etiqueta}
            {largo ? (
                <textarea value={valor} onChange={(e) => onChange(e.target.value)} className={`${TEXTO} min-h-11`} />
            ) : (
                <input {...resto} autoComplete="off" value={valor} onChange={(e) => onChange(e.target.value)} className={CAJA} />
            )}
        </label>
    );
}

function Opcion({
    etiqueta,
    valor,
    onChange,
    opciones,
    ancha,
}: {
    etiqueta: string;
    valor: string;
    onChange: (v: string) => void;
    opciones: readonly { codigo: string; texto: string }[];
    ancha?: boolean;
}) {
    return (
        <label className={`${ETIQUETA} ${ancha ? 'col-span-2' : ''}`}>
            {etiqueta}
            <select value={valor} onChange={(e) => onChange(e.target.value)} className={CAJA}>
                <option value="">Elija…</option>
                {opciones.map((o) => (
                    <option key={o.codigo} value={o.codigo}>
                        {rotuloLegible(o.texto)}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** Agregar, cambiar y quitar renglones de una de las listas. */
function manejar<L extends Lista>({ contenido, cambiar }: PropsOrdenes, lista: L) {
    type R = ContenidoAtencion[L][number];
    const actual = contenido[lista] as R[];
    const poner = (x: R[]) => cambiar({ [lista]: x } as Partial<ContenidoAtencion>);
    return {
        agregar: (r: R) => poner([...actual, r]),
        editar: (i: number, parte: Partial<R>) => poner(actual.map((r, j) => (j === i ? { ...r, ...parte } : r))),
        quitar: (i: number) => poner(actual.filter((_r, j) => j !== i)),
    };
}

function Renglon({
    id,
    titulo,
    icono: Icono,
    onQuitar,
    problemas,
    children,
}: {
    id: string;
    titulo: string;
    icono: LucideIcon;
    onQuitar: () => void;
    problemas: ReturnType<PropsOrdenes['de']>;
    children: React.ReactNode;
}) {
    return (
        <div id={id} tabIndex={-1} role="group" aria-label={titulo} className="scroll-mt-44 rounded-xl bg-zinc-50 p-3 outline-none ring-1 ring-zinc-200 sm:p-4">
            <div className="mb-2 flex items-center gap-2">
                <Icono aria-hidden className="h-4 w-4 shrink-0 text-teal-700" />
                <p className="flex-1 text-sm font-semibold text-zinc-800">{titulo}</p>
                <button type="button" onClick={onQuitar} aria-label={`Quitar ${titulo.toLowerCase()}`} title="Quitar" className={`${BOTON_ICONO} h-8 w-8 hover:bg-red-50 hover:text-red-700`}>
                    <Trash2 aria-hidden className="h-4 w-4" />
                </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {problemas.avisos.some((p) => p.grave) && (
                    <div className="col-span-full">
                        <Graves avisos={problemas.avisos} />
                    </div>
                )}
                {children}
            </div>
            <Problemas {...problemas} />
        </div>
    );
}

function Agregar({ onClick, children }: { onClick: () => void; children: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition-colors hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800 disabled:opacity-50"
        >
            <Plus aria-hidden className="h-4 w-4" /> {children}
        </button>
    );
}

/** Una lista de órdenes: vacía ocupa un renglón, y va marcada si la llenó la IA. */
function ListaDeOrdenes({
    p,
    donde,
    titulo,
    icono,
    id,
    agregar,
    children,
}: {
    p: PropsOrdenes;
    donde: string;
    titulo: string;
    icono: LucideIcon;
    id?: string;
    agregar?: { texto: string; onClick: () => void };
    children: React.ReactNode;
}) {
    const vacia = Children.toArray(children).length === 0;
    return (
        <Seccion
            titulo={titulo}
            icono={icono}
            tono="orden"
            paso={donde === 'medicamentos' ? 'formula' : 'ordenes'}
            id={id}
            extra={
                vacia &&
                agregar && (
                    <button
                        type="button"
                        onClick={agregar.onClick}
                        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-50"
                    >
                        <Plus aria-hidden className="h-4 w-4" /> {agregar.texto}
                    </button>
                )
            }
        >
            {!vacia && (
                <>
                    <LlenadoPorIa si={p.porRevisar.includes(donde)} onRevisado={() => p.onRevisado([donde])}>
                        <div className="space-y-3">{children}</div>
                    </LlenadoPorIa>
                    {agregar && (
                        <div className="mt-3">
                            <Agregar onClick={agregar.onClick}>{agregar.texto}</Agregar>
                        </div>
                    )}
                </>
            )}
        </Seccion>
    );
}

export function Diagnosticos(p: PropsOrdenes) {
    const { contenido, catalogos, de, porRevisar, onRevisado } = p;
    const m = manejar(p, 'diagnosticos');
    // El principal siempre tiene su campo a la vista.
    const filas = contenido.diagnosticos.length > 0 ? contenido.diagnosticos : [{ codigo: null, nombre: '' }];
    return (
        <div id="diagnosticos" tabIndex={-1} className="scroll-mt-44 outline-none">
            <LlenadoPorIa si={porRevisar.includes('diagnosticos')} onRevisado={() => onRevisado(['diagnosticos'])}>
                <div className="space-y-3">
                    {filas.map((d, i) => (
                        <div key={i} className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                                <BuscadorCatalogo
                                    etiqueta={i === 0 ? 'Diagnóstico principal' : `Diagnóstico relacionado ${i}`}
                                    catalogo="DIAGNOSTICO"
                                    renglones={catalogos.DIAGNOSTICO}
                                    {...d}
                                    onChange={(v) => (contenido.diagnosticos.length === 0 ? m.agregar(v) : m.editar(i, v))}
                                />
                            </div>
                            {i > 0 && (
                                <button
                                    type="button"
                                    onClick={() => m.quitar(i)}
                                    aria-label={`Quitar diagnóstico relacionado ${i}`}
                                    title="Quitar"
                                    className={`${BOTON_ICONO} mt-6 hover:bg-red-50 hover:text-red-700`}
                                >
                                    <Trash2 aria-hidden className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </LlenadoPorIa>
            {contenido.diagnosticos.length > 0 && contenido.diagnosticos.length <= LIMITES_ATENCION.diagnosticosRelacionados && (
                <div className="mt-3">
                    <Agregar onClick={() => m.agregar({ codigo: null, nombre: '' })}>Agregar diagnóstico relacionado</Agregar>
                </div>
            )}
            <Problemas {...de('diagnosticos')} />
        </div>
    );
}

const MEDICAMENTO_NUEVO: ContenidoAtencion['medicamentos'][number] = {
    codigo: null, nombre: '', indicacion: '', via: '', cadaCuanto: '', cadaUnidad: '',
    duracionDias: '', cantidad: '', farmacia: 'AI', entregas: '1',
};
const EXAMEN_NUEVO: ContenidoAtencion['examenes'][number] = { codigo: null, nombre: '', cantidad: '1', indicacion: '', tipo: 'LABORATORIO' };
const REMISION_NUEVA: ContenidoAtencion['remisiones'][number] = { codigo: null, nombre: '', prioridad: '', motivo: '', casoClinico: '' };
const INTERCONSULTA_NUEVA: ContenidoAtencion['interconsultas'][number] = { codigo: null, nombre: '', observaciones: '' };

/** La cuenta ya hecha (dosis × veces al día × días), a un toque. */
function PonerCantidad({ m, onPoner }: { m: ContenidoAtencion['medicamentos'][number]; onPoner: (cantidad: string) => void }) {
    const cantidad = m.cantidad.trim() ? null : cantidadCalculada(m);
    if (!cantidad) return null;
    return (
        <button
            type="button"
            onClick={() => onPoner(cantidad)}
            title="Sale de la indicación, cada cuánto y los días"
            className="mt-1.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
        >
            <Calculator aria-hidden className="h-3.5 w-3.5" /> Poner {cantidad}
        </button>
    );
}

export default function Ordenes(p: PropsOrdenes) {
    const { contenido, cambiar, catalogos, hoy, de } = p;
    const med = manejar(p, 'medicamentos');
    const exa = manejar(p, 'examenes');
    const rem = manejar(p, 'remisiones');
    const itc = manejar(p, 'interconsultas');
    const inc = contenido.incapacidad;
    const editarInc = (parte: Partial<NonNullable<typeof inc>>) => inc && cambiar({ incapacidad: { ...inc, ...parte } });

    return (
        <>
            <ListaDeOrdenes p={p} donde="medicamentos" titulo="Medicamentos" icono={Pill} id="paso-formula" agregar={{ texto: 'Agregar medicamento', onClick: () => med.agregar(MEDICAMENTO_NUEVO) }}>
                {contenido.medicamentos.map((m, i) => (
                    <Renglon key={i} id={`medicamentos-${i}`} titulo={`Medicamento ${i + 1}`} icono={Pill} onQuitar={() => med.quitar(i)} problemas={de(`medicamentos-${i}`)}>
                        <div className="col-span-full">
                            <BuscadorCatalogo
                                etiqueta="Medicamento"
                                catalogo="MEDICAMENTO"
                                renglones={catalogos.MEDICAMENTO}
                                codigo={m.codigo}
                                nombre={m.nombre}
                                onChange={(v) => med.editar(i, v)}
                            />
                        </div>
                        <Texto largo etiqueta="Indicación" valor={m.indicacion} onChange={(indicacion) => med.editar(i, { indicacion })} />
                        <Opcion etiqueta="Vía" valor={m.via} opciones={VIAS_ADMINISTRACION} onChange={(via) => med.editar(i, { via })} />
                        <Texto etiqueta="Cada" inputMode="numeric" valor={m.cadaCuanto} onChange={(cadaCuanto) => med.editar(i, { cadaCuanto })} />
                        <Opcion etiqueta="Unidad" valor={m.cadaUnidad} opciones={UNIDADES_FRECUENCIA} onChange={(cadaUnidad) => med.editar(i, { cadaUnidad })} />
                        <Texto etiqueta="Duración (días)" inputMode="numeric" valor={m.duracionDias} onChange={(duracionDias) => med.editar(i, { duracionDias })} />
                        <div>
                            <Texto etiqueta="Cantidad total" inputMode="numeric" valor={m.cantidad} onChange={(cantidad) => med.editar(i, { cantidad })} />
                            <PonerCantidad m={m} onPoner={(cantidad) => med.editar(i, { cantidad })} />
                        </div>
                        <Texto etiqueta="Entregas mensuales" inputMode="numeric" valor={m.entregas} onChange={(entregas) => med.editar(i, { entregas })} />
                        <label className={`${ETIQUETA} col-span-2`}>
                            Lo entrega
                            <select value={m.farmacia} onChange={(e) => med.editar(i, { farmacia: e.target.value === 'AE' ? 'AE' : 'AI' })} className={CAJA}>
                                <option value="AI">Farmacia del hospital</option>
                                <option value="AE">Otro dispensador</option>
                            </select>
                        </label>
                    </Renglon>
                ))}
            </ListaDeOrdenes>

            <ListaDeOrdenes p={p} donde="examenes" titulo="Exámenes y procedimientos" icono={FlaskConical} id="paso-ordenes" agregar={{ texto: 'Agregar examen', onClick: () => exa.agregar(EXAMEN_NUEVO) }}>
                {contenido.examenes.map((e, i) => (
                    <Renglon key={i} id={`examenes-${i}`} titulo={`Examen ${i + 1}`} icono={FlaskConical} onQuitar={() => exa.quitar(i)} problemas={de(`examenes-${i}`)}>
                        <div className="col-span-full">
                            <BuscadorCatalogo
                                etiqueta="Examen o procedimiento"
                                catalogo="SERVICIO"
                                renglones={catalogos.SERVICIO}
                                codigo={e.codigo}
                                nombre={e.nombre}
                                onChange={(v) => exa.editar(i, v)}
                            />
                        </div>
                        <label className={`${ETIQUETA} col-span-2`}>
                            Tipo
                            <select value={e.tipo} onChange={(x) => exa.editar(i, { tipo: x.target.value as typeof e.tipo })} className={CAJA}>
                                <option value="LABORATORIO">Laboratorio</option>
                                <option value="PROCEDIMIENTO">Procedimiento o imagen</option>
                                <option value="CONSULTA">Consulta</option>
                            </select>
                        </label>
                        <Texto etiqueta="Cantidad" inputMode="numeric" valor={e.cantidad} onChange={(cantidad) => exa.editar(i, { cantidad })} />
                        <Texto largo etiqueta="Indicación" valor={e.indicacion} onChange={(indicacion) => exa.editar(i, { indicacion })} />
                    </Renglon>
                ))}
            </ListaDeOrdenes>

            <ListaDeOrdenes p={p} donde="remisiones" titulo="Remisiones" icono={Send} agregar={{ texto: 'Agregar remisión', onClick: () => rem.agregar(REMISION_NUEVA) }}>
                {contenido.remisiones.map((r, i) => (
                    <Renglon key={i} id={`remisiones-${i}`} titulo={`Remisión ${i + 1}`} icono={Send} onQuitar={() => rem.quitar(i)} problemas={de(`remisiones-${i}`)}>
                        <div className="col-span-full sm:col-span-3">
                            <BuscadorCatalogo
                                etiqueta="Se remite a"
                                catalogo="SERVICIO"
                                renglones={catalogos.SERVICIO}
                                codigo={r.codigo}
                                nombre={r.nombre}
                                onChange={(v) => rem.editar(i, v)}
                            />
                        </div>
                        <Opcion
                            etiqueta="Prioridad"
                            valor={r.prioridad}
                            opciones={['Urgente', 'Prioritaria', 'No prioritaria'].map((x) => ({ codigo: x, texto: x }))}
                            onChange={(prioridad) => rem.editar(i, { prioridad })}
                        />
                        <Texto largo etiqueta="Motivo" valor={r.motivo} onChange={(motivo) => rem.editar(i, { motivo })} />
                        <Texto largo etiqueta="Caso clínico" valor={r.casoClinico} onChange={(casoClinico) => rem.editar(i, { casoClinico })} />
                    </Renglon>
                ))}
            </ListaDeOrdenes>

            <ListaDeOrdenes p={p} donde="interconsultas" titulo="Interconsultas" icono={UsersRound} agregar={{ texto: 'Agregar interconsulta', onClick: () => itc.agregar(INTERCONSULTA_NUEVA) }}>
                {contenido.interconsultas.map((x, i) => (
                    <Renglon key={i} id={`interconsultas-${i}`} titulo={`Interconsulta ${i + 1}`} icono={UsersRound} onQuitar={() => itc.quitar(i)} problemas={de(`interconsultas-${i}`)}>
                        <div className="col-span-full">
                            <BuscadorCatalogo
                                etiqueta="Especialidad"
                                catalogo="ESPECIALIDAD"
                                renglones={catalogos.ESPECIALIDAD}
                                codigo={x.codigo}
                                nombre={x.nombre}
                                onChange={(v) => itc.editar(i, v)}
                            />
                        </div>
                        <Texto largo etiqueta="Observaciones" valor={x.observaciones} onChange={(observaciones) => itc.editar(i, { observaciones })} />
                    </Renglon>
                ))}
            </ListaDeOrdenes>

            <ListaDeOrdenes
                p={p}
                donde="incapacidad"
                titulo="Incapacidad"
                icono={BedDouble}
                agregar={
                    inc
                        ? undefined
                        : {
                              texto: 'Agregar incapacidad',
                              onClick: () => cambiar({ incapacidad: { dias: '', inicio: hoy, tipo: '', origen: '', prorroga: false, descripcion: '' } }),
                          }
                }
            >
                {inc && (
                    <Renglon id="incapacidad" titulo="Incapacidad" icono={BedDouble} onQuitar={() => cambiar({ incapacidad: null })} problemas={de('incapacidad')}>
                        <Texto etiqueta="Días" inputMode="numeric" valor={inc.dias} onChange={(dias) => editarInc({ dias })} />
                        <Texto etiqueta="Desde" type="date" valor={inc.inicio} onChange={(inicio) => editarInc({ inicio })} />
                        <Opcion ancha etiqueta="Tipo" valor={inc.tipo} opciones={TIPOS_INCAPACIDAD} onChange={(tipo) => editarInc({ tipo })} />
                        <Opcion etiqueta="Origen" valor={inc.origen} opciones={ORIGENES_INCAPACIDAD} onChange={(origen) => editarInc({ origen })} />
                        <label className="col-span-full flex items-center gap-2 text-sm text-zinc-800 sm:col-span-3 sm:mt-5">
                            <input type="checkbox" checked={inc.prorroga} onChange={(e) => editarInc({ prorroga: e.target.checked })} />
                            Es prórroga
                        </label>
                        <Texto largo etiqueta="Descripción" valor={inc.descripcion} onChange={(descripcion) => editarInc({ descripcion })} />
                    </Renglon>
                )}
            </ListaDeOrdenes>

            <ListaDeOrdenes p={p} donde="indicaciones" titulo="Indicaciones y recomendaciones" icono={MessageSquareHeart} id="indicaciones">
                <Texto largo etiqueta="Para el paciente" valor={contenido.indicaciones} onChange={(indicaciones) => cambiar({ indicaciones })} />
                <Problemas {...de('indicaciones')} />
            </ListaDeOrdenes>
        </>
    );
}
