'use client';

import { esAutomatico, nombreDelCampo, type CampoPlantilla, type ContenidoAtencion, type PlantillaAtencion, type ProblemaAtencion } from '@agenia/shared';
import { ListChecks } from 'lucide-react';
import { iconoDeSeccion } from '../../../components/medico/iconos';
import { dicenLoMismo, rotuloLegible } from '../../../components/medico/piezas';
import CampoCnt, { Ficha, GrupoDeOpciones } from './CampoCnt';
import { LlenadoPorIa, Seccion } from './piezas';

/** Diagnóstico principal y relacionados: van juntos en un solo buscador. */
const DX = new Set([12, 13, 14, 15]);
const DX_PRINCIPAL = 12;

/** Los campos seguidos de una misma sección. Una sección puede volver a salir más abajo. */
export function bloquesDe(campos: CampoPlantilla[]): CampoPlantilla[][] {
    const r: CampoPlantilla[][] = [];
    for (const c of campos) {
        if (r.at(-1)?.[0].seccion === c.seccion) r.at(-1)!.push(c);
        else r.push([c]);
    }
    return r;
}

/** Un sistema del cuerpo: solo «No refiere / Refiere». Van todos en una tarjeta. */
export const esSistema = (campos: CampoPlantilla[]) =>
    campos.length === 2 && campos.every((c) => c.tipo === 4 && /refiere/i.test(c.campo));

type Clase = 'copiado' | 'casillas' | 'opciones' | 'cifras' | 'cortos' | 'textos' | 'rotulo' | 'diagnosticos';
function claseDe(c: CampoPlantilla): Clase {
    if (c.tipo === 98) return DX.has(c.concepto) ? 'diagnosticos' : 'copiado';
    if (c.tipo === 6) return 'rotulo';
    if (c.tipo === 5) return 'casillas';
    if (c.tipo === 4) return 'opciones';
    if (c.tipo === 3) return 'textos';
    return c.tipo === 0 || /^TA\b/.test(nombreDelCampo(c)) || /saturaci/i.test(c.campo) ? 'cifras' : 'cortos';
}

/** Un texto corto en medio de textos largos (la fuerza muscular) va en la misma rejilla. */
const vaEntreTextos = (campos: CampoPlantilla[], i: number) =>
    campos[i].tipo === 1 && claseDe(campos[i]) === 'cortos' && campos[i - 1]?.tipo === 3 && campos[i + 1]?.tipo === 3;

/** Los seguidos de la misma clase se dibujan juntos; el orden sigue siendo el del hospital. */
function tramos(campos: CampoPlantilla[]): { clase: Clase; campos: CampoPlantilla[] }[] {
    const r: { clase: Clase; campos: CampoPlantilla[] }[] = [];
    campos.forEach((c, i) => {
        const clase = vaEntreTextos(campos, i) ? 'textos' : claseDe(c);
        const previo = r.at(-1);
        if (previo?.clase === clase) previo.campos.push(c);
        else r.push({ clase, campos: [c] });
    });
    return r;
}

/** Cuatro opciones a la vista no caben en una columna. */
const CUATRO = 4;
const REJILLA = {
    cifras: 'grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]',
    cortos: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
    textos: 'grid gap-4',
} as const;

export interface PropsSeccion {
    plantilla: PlantillaAtencion;
    contenido: ContenidoAtencion;
    /** Con lo que AgenIA calcula sola. */
    valores: Record<string, string>;
    porRevisar: string[];
    copiado: Record<number, string | null>;
    de: (donde: string) => { errores: ProblemaAtencion[]; avisos: ProblemaAtencion[] };
    poner: (indice: number, valor: string) => void;
    elegir: (opciones: CampoPlantilla[], indice: number | null) => void;
    noTomar: (indice: number, si: boolean) => void;
    onRevisado: (donde: string[]) => void;
    diagnosticos: React.ReactNode;
}

/** «Fecha Nacimiento F»: la F es del hospital. */
const delHospital = (c: CampoPlantilla) => rotuloLegible(nombreDelCampo(c).replace(/ F$/, ''));

const marcados = (campos: CampoPlantilla[], porRevisar: string[]) => campos.map((c) => `campo-${c.indice}`).filter((d) => porRevisar.includes(d));

function Tramo({ clase, campos, sinEtiqueta, ...p }: PropsSeccion & { clase: Clase; campos: CampoPlantilla[]; sinEtiqueta: boolean }) {
    const { plantilla, contenido, valores, porRevisar, copiado, de, poner, elegir, noTomar, onRevisado } = p;
    const suyas = marcados(campos, porRevisar);
    if (clase === 'diagnosticos') return campos.some((c) => c.concepto === DX_PRINCIPAL) ? p.diagnosticos : null;
    if (clase === 'rotulo') return campos.map((c) => <p key={c.indice} className="text-sm font-medium text-zinc-700">{rotuloLegible(nombreDelCampo(c))}</p>);
    if (clase === 'copiado') {
        const con = campos.filter((c) => copiado[c.concepto]);
        const sin = campos.filter((c) => !copiado[c.concepto]);
        return (
            <>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
                    {con.map((c) => (
                        <div key={c.indice} className="min-w-0">
                            <dt className="text-xs text-zinc-600">{delHospital(c)}</dt>
                            <dd className="truncate font-medium text-zinc-900" title={copiado[c.concepto]!}>
                                {copiado[c.concepto]}
                            </dd>
                        </div>
                    ))}
                </dl>
                {sin.length > 0 && (
                    <p className="text-xs text-zinc-600">Los pone el hospital: {sin.map((c) => delHospital(c).toLowerCase()).join(', ')}.</p>
                )}
            </>
        );
    }
    if (clase === 'opciones')
        return (
            <LlenadoPorIa si={suyas.length > 0} onRevisado={() => onRevisado(suyas)}>
                <GrupoDeOpciones opciones={campos} valores={contenido.valores} onElegir={(i) => elegir(campos, i)} />
            </LlenadoPorIa>
        );
    if (clase === 'casillas')
        return (
            <LlenadoPorIa si={suyas.length > 0} onRevisado={() => onRevisado(suyas)}>
                <div className="flex flex-wrap gap-2">
                    {campos.map((c) => (
                        <Ficha key={c.indice} campo={c} valor={contenido.valores[c.indice] ?? ''} onValor={(v) => poner(c.indice, v)} />
                    ))}
                </div>
            </LlenadoPorIa>
        );

    const campo = (c: CampoPlantilla) => {
        const automatico = esAutomatico(plantilla, c);
        return (
            <LlenadoPorIa
                key={c.indice}
                className={clase === 'cortos' && c.opciones?.length === CUATRO ? 'sm:col-span-2' : ''}
                si={porRevisar.includes(`campo-${c.indice}`)}
                onRevisado={() => onRevisado([`campo-${c.indice}`])}
            >
                <CampoCnt
                    campo={c}
                    sinEtiqueta={sinEtiqueta}
                    automatico={automatico}
                    valor={(automatico ? valores : contenido.valores)[c.indice] ?? ''}
                    noTomado={contenido.noTomados.includes(c.indice)}
                    onValor={(v) => poner(c.indice, v)}
                    onNoTomado={(si) => noTomar(c.indice, si)}
                    {...de(`campo-${c.indice}`)}
                />
            </LlenadoPorIa>
        );
    };
    // Las constantes de la fórmula son del hospital: están, pero recogidas.
    const constantes = campos.filter((c) => /^constante/i.test(nombreDelCampo(c)));
    return (
        <>
            <div className={campos.length === 1 && campos[0].tipo === 1 && clase === 'cortos' ? 'grid' : `${REJILLA[clase]} ${clase === 'textos' && campos.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {campos.filter((c) => !constantes.includes(c)).map(campo)}
            </div>
            {constantes.length > 0 && (
                <details className="text-sm text-zinc-600">
                    <summary className="cursor-pointer">Constantes de la fórmula ({constantes.length})</summary>
                    <div className={`mt-2 ${REJILLA.cifras}`}>{constantes.map(campo)}</div>
                </details>
            )}
        </>
    );
}

/** Una sección de la plantilla del hospital: los mismos campos y el mismo orden, dibujados según lo que son. */
export default function SeccionCnt({ campos, paso, id, sistemas = [], ...p }: PropsSeccion & { campos: CampoPlantilla[]; paso: string; id?: string; sistemas?: CampoPlantilla[][] }) {
    const titulo = rotuloLegible(campos[0].grupo);
    const partes = tramos(campos);
    // Un «Sí / No» que responde el título va a su lado.
    const responde = sistemas.length === 0 && partes[0].clase === 'opciones' && partes[0].campos.length === 2 ? partes.shift()! : null;
    const unico = sistemas.length === 0 && campos.length === 1 && dicenLoMismo(nombreDelCampo(campos[0]), titulo) ? campos[0] : null;
    const plegada = partes.length > 0 && partes.every((t) => t.clase === 'copiado' || t.clase === 'rotulo');
    return (
        <Seccion
            titulo={titulo}
            icono={sistemas.length > 0 ? ListChecks : iconoDeSeccion(titulo)}
            paso={paso}
            id={id}
            obligatoria={!!unico?.obligatorio}
            plegada={plegada}
            extra={
                responde ? <Tramo {...p} {...responde} sinEtiqueta={false} /> : plegada ? <span className="text-xs text-zinc-600">Se llenan solos</span> : undefined
            }
        >
            {sistemas.length + partes.length > 0 && (
                <div className="space-y-4">
                    {sistemas.length > 0 && (
                        <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
                            {sistemas.map((opciones) => {
                                const suyas = marcados(opciones, p.porRevisar);
                                return (
                                    <LlenadoPorIa key={opciones[0].indice} si={suyas.length > 0} onRevisado={() => p.onRevisado(suyas)}>
                                        <GrupoDeOpciones enRenglon opciones={opciones} valores={p.contenido.valores} onElegir={(i) => p.elegir(opciones, i)} />
                                    </LlenadoPorIa>
                                );
                            })}
                        </div>
                    )}
                    {partes.map((t) => (
                        <Tramo key={t.campos[0].indice} {...p} {...t} sinEtiqueta={!!unico} />
                    ))}
                </div>
            )}
        </Seccion>
    );
}
