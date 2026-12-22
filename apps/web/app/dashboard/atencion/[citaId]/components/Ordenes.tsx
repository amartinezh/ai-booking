'use client';

import {
    LIMITES_ATENCION,
    ORIGENES_INCAPACIDAD,
    TIPOS_INCAPACIDAD,
    UNIDADES_FRECUENCIA,
    VIAS_ADMINISTRACION,
    type CatalogoClinico,
    type ContenidoAtencion,
    type ProblemaAtencion,
} from '@agenia/shared';
import BuscadorCatalogo from './BuscadorCatalogo';
import { BOTON, CAJA, ETIQUETA, Problemas, Seccion } from './piezas';

export interface PropsOrdenes {
    contenido: ContenidoAtencion;
    cambiar: (parte: Partial<ContenidoAtencion>) => void;
    catalogos: Record<CatalogoClinico, number>;
    hoy: string;
    de: (donde: string) => { errores: ProblemaAtencion[]; avisos: ProblemaAtencion[] };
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
        <label className={`${ETIQUETA} ${largo ? 'sm:col-span-full' : ''}`}>
            {etiqueta}
            {largo ? (
                <textarea rows={2} value={valor} onChange={(e) => onChange(e.target.value)} className={CAJA} />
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
}: {
    etiqueta: string;
    valor: string;
    onChange: (v: string) => void;
    opciones: readonly { codigo: string; texto: string }[];
}) {
    return (
        <label className={ETIQUETA}>
            {etiqueta}
            <select value={valor} onChange={(e) => onChange(e.target.value)} className={CAJA}>
                <option value="">Elija…</option>
                {opciones.map((o) => (
                    <option key={o.codigo} value={o.codigo}>
                        {o.texto}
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
    onQuitar,
    problemas,
    children,
}: {
    id: string;
    titulo: string;
    onQuitar: () => void;
    problemas: ReturnType<PropsOrdenes['de']>;
    children: React.ReactNode;
}) {
    return (
        <div id={id} tabIndex={-1} role="group" aria-label={titulo} className="mb-3 scroll-mt-28 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
            <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{titulo}</p>
                <button
                    type="button"
                    onClick={onQuitar}
                    aria-label={`Quitar ${titulo.toLowerCase()}`}
                    className="text-sm font-medium text-red-700 hover:underline dark:text-red-300"
                >
                    Quitar
                </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">{children}</div>
            <Problemas {...problemas} />
        </div>
    );
}

export function Diagnosticos(p: PropsOrdenes) {
    const { contenido, catalogos, de } = p;
    const m = manejar(p, 'diagnosticos');
    // El principal siempre tiene su campo a la vista.
    const filas = contenido.diagnosticos.length > 0 ? contenido.diagnosticos : [{ codigo: null, nombre: '' }];
    return (
        <div id="diagnosticos" tabIndex={-1} className="scroll-mt-28 space-y-2 sm:col-span-full">
            {filas.map((d, i) => (
                <div key={i} className="flex items-start gap-2">
                    <div className="flex-1">
                        <BuscadorCatalogo
                            etiqueta={i === 0 ? 'Diagnóstico principal' : `Diagnóstico relacionado ${i}`}
                            catalogo="DIAGNOSTICO"
                            renglones={catalogos.DIAGNOSTICO}
                            {...d}
                            onChange={(v) => (contenido.diagnosticos.length === 0 ? m.agregar(v) : m.editar(i, v))}
                        />
                    </div>
                    {i > 0 && (
                        <button type="button" onClick={() => m.quitar(i)} aria-label={`Quitar diagnóstico relacionado ${i}`} className={`${BOTON} mt-6`}>
                            Quitar
                        </button>
                    )}
                </div>
            ))}
            {contenido.diagnosticos.length > 0 && contenido.diagnosticos.length <= LIMITES_ATENCION.diagnosticosRelacionados && (
                <button type="button" onClick={() => m.agregar({ codigo: null, nombre: '' })} className={BOTON}>
                    Agregar diagnóstico relacionado
                </button>
            )}
            <Problemas {...de('diagnosticos')} />
        </div>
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
            <Seccion titulo="Medicamentos">
                {contenido.medicamentos.map((m, i) => (
                    <Renglon key={i} id={`medicamentos-${i}`} titulo={`Medicamento ${i + 1}`} onQuitar={() => med.quitar(i)} problemas={de(`medicamentos-${i}`)}>
                        <div className="sm:col-span-full">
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
                        <Texto etiqueta="Cantidad total" inputMode="numeric" valor={m.cantidad} onChange={(cantidad) => med.editar(i, { cantidad })} />
                        <Texto etiqueta="Entregas mensuales" inputMode="numeric" valor={m.entregas} onChange={(entregas) => med.editar(i, { entregas })} />
                        <label className={ETIQUETA}>
                            Lo entrega
                            <select value={m.farmacia} onChange={(e) => med.editar(i, { farmacia: e.target.value === 'AE' ? 'AE' : 'AI' })} className={CAJA}>
                                <option value="AI">Farmacia del hospital</option>
                                <option value="AE">Otro dispensador</option>
                            </select>
                        </label>
                    </Renglon>
                ))}
                <button
                    type="button"
                    className={BOTON}
                    onClick={() =>
                        med.agregar({
                            codigo: null, nombre: '', indicacion: '', via: '', cadaCuanto: '', cadaUnidad: '',
                            duracionDias: '', cantidad: '', farmacia: 'AI', entregas: '1',
                        })
                    }
                >
                    Agregar medicamento
                </button>
            </Seccion>

            <Seccion titulo="Exámenes y procedimientos">
                {contenido.examenes.map((e, i) => (
                    <Renglon key={i} id={`examenes-${i}`} titulo={`Examen ${i + 1}`} onQuitar={() => exa.quitar(i)} problemas={de(`examenes-${i}`)}>
                        <div className="sm:col-span-full">
                            <BuscadorCatalogo
                                etiqueta="Examen o procedimiento"
                                catalogo="SERVICIO"
                                renglones={catalogos.SERVICIO}
                                codigo={e.codigo}
                                nombre={e.nombre}
                                onChange={(v) => exa.editar(i, v)}
                            />
                        </div>
                        <label className={ETIQUETA}>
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
                <button
                    type="button"
                    className={BOTON}
                    onClick={() => exa.agregar({ codigo: null, nombre: '', cantidad: '1', indicacion: '', tipo: 'LABORATORIO' })}
                >
                    Agregar examen
                </button>
            </Seccion>

            <Seccion titulo="Remisiones">
                {contenido.remisiones.map((r, i) => (
                    <Renglon key={i} id={`remisiones-${i}`} titulo={`Remisión ${i + 1}`} onQuitar={() => rem.quitar(i)} problemas={de(`remisiones-${i}`)}>
                        <div className="sm:col-span-2">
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
                <button
                    type="button"
                    className={BOTON}
                    onClick={() => rem.agregar({ codigo: null, nombre: '', prioridad: '', motivo: '', casoClinico: '' })}
                >
                    Agregar remisión
                </button>
            </Seccion>

            <Seccion titulo="Interconsultas">
                {contenido.interconsultas.map((x, i) => (
                    <Renglon key={i} id={`interconsultas-${i}`} titulo={`Interconsulta ${i + 1}`} onQuitar={() => itc.quitar(i)} problemas={de(`interconsultas-${i}`)}>
                        <div className="sm:col-span-full">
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
                <button type="button" className={BOTON} onClick={() => itc.agregar({ codigo: null, nombre: '', observaciones: '' })}>
                    Agregar interconsulta
                </button>
            </Seccion>

            <Seccion titulo="Incapacidad">
                {inc ? (
                    <Renglon id="incapacidad" titulo="Incapacidad" onQuitar={() => cambiar({ incapacidad: null })} problemas={de('incapacidad')}>
                        <Texto etiqueta="Días" inputMode="numeric" valor={inc.dias} onChange={(dias) => editarInc({ dias })} />
                        <Texto etiqueta="Desde" type="date" valor={inc.inicio} onChange={(inicio) => editarInc({ inicio })} />
                        <Opcion etiqueta="Tipo" valor={inc.tipo} opciones={TIPOS_INCAPACIDAD} onChange={(tipo) => editarInc({ tipo })} />
                        <Opcion etiqueta="Origen" valor={inc.origen} opciones={ORIGENES_INCAPACIDAD} onChange={(origen) => editarInc({ origen })} />
                        <label className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-100">
                            <input type="checkbox" checked={inc.prorroga} onChange={(e) => editarInc({ prorroga: e.target.checked })} />
                            Es prórroga
                        </label>
                        <Texto largo etiqueta="Descripción" valor={inc.descripcion} onChange={(descripcion) => editarInc({ descripcion })} />
                    </Renglon>
                ) : (
                    <button
                        type="button"
                        className={BOTON}
                        onClick={() => cambiar({ incapacidad: { dias: '', inicio: hoy, tipo: '', origen: '', prorroga: false, descripcion: '' } })}
                    >
                        Agregar incapacidad
                    </button>
                )}
            </Seccion>

            <Seccion titulo="Indicaciones y recomendaciones" id="indicaciones">
                <Texto largo etiqueta="Para el paciente" valor={contenido.indicaciones} onChange={(indicaciones) => cambiar({ indicaciones })} />
                <Problemas {...de('indicaciones')} />
            </Seccion>
        </>
    );
}
