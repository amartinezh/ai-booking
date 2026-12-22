#!/usr/bin/env node
/**
 * Genera packages/shared/src/atencion-medica/plantillas-cnt.ts con los campos,
 * reglas y opciones REALES de las plantillas de CNT que AgenIA dibuja
 * (docs/PLAN_ATENCION_MEDICA.md, Fase 2). Salen de los dos volcados del driver:
 * plantillas-campos-real.tsv y plantillas-reglas-real.tsv. No editar el .ts a mano.
 *
 *   node scripts/generar-plantillas-cnt.mjs            escribe el archivo
 *   node scripts/generar-plantillas-cnt.mjs --revisar  falla si no está al día
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DRIVER = join(RAIZ, 'docs/drivers/cnt-sanvicente-anserma');
const SALIDA = join(RAIZ, 'packages/shared/src/atencion-medica/plantillas-cnt.ts');
const PLANTILLAS = ['870', '844'];
const NOMBRES = { 870: 'Consulta externa', 844: 'Control de crónicos' };

function leer(archivo) {
  const lineas = readFileSync(join(DRIVER, archivo), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
  const cab = lineas[0].split('\t');
  return lineas.slice(1).map((l) => Object.fromEntries(l.split('\t').map((v, i) => [cab[i], v])));
}

const reglas = new Map(leer('plantillas-reglas-real.tsv').map((r) => [`${r.plantilla}/${r.concepto}`, r]));
const campos = leer('plantillas-campos-real.tsv');
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));

const salida = PLANTILLAS.map((codigo) => {
  const filas = campos.filter((c) => c.plantilla === codigo).sort((a, b) => Number(a.indice) - Number(b.indice));
  return {
    codigo: Number(codigo),
    nombre: NOMBRES[codigo],
    campos: filas.map((f) => {
      const r = reglas.get(`${codigo}/${f.concepto}`) ?? {};
      const edadMin = num(r.edad_min);
      const edadMax = num(r.edad_max);
      return {
        indice: Number(f.indice),
        concepto: Number(f.concepto),
        tipo: Number(f.tipo),
        seccion: Number(f.grupo_orden),
        grupo: f.grupo,
        campo: f.campo,
        ...(r.obligatorio === '1' ? { obligatorio: true } : {}),
        ...(r.sexo === '1' || r.sexo === '2' ? { sexo: r.sexo === '1' ? 'M' : 'F' } : {}),
        // 0 a 120 es «cualquier edad».
        ...(edadMin ? { edadMin } : {}),
        ...(edadMax && edadMax < 120 ? { edadMax } : {}),
        ...(r.formula === '1' ? { calculado: true } : {}),
        ...(num(r.largo) ? { largo: num(r.largo) } : {}),
        ...(r.valida_rango === '1' ? { minimo: num(r.minimo), maximo: num(r.maximo) } : {}),
        ...(r.por_defecto ? { porDefecto: r.por_defecto } : {}),
        ...(r.opciones ? { opciones: r.opciones.split('|') } : {}),
      };
    }),
  };
});

const texto = `/* GENERADO por scripts/generar-plantillas-cnt.mjs. No editar a mano. */
import type { PlantillaAtencion } from './tipos';

/** Las plantillas de CNT (Hospital San Vicente de Paúl, Anserma) vistas el 2026-12-22. */
export const VERSION_PLANTILLAS_CNT = '2026-12-22';

export const PLANTILLAS_CNT: readonly PlantillaAtencion[] = [
${salida
  .map(
    (p) => `  {
    codigo: ${p.codigo},
    nombre: ${JSON.stringify(p.nombre)},
    campos: [
${p.campos.map((c) => `      ${JSON.stringify(c)},`).join('\n')}
    ],
  },`,
  )
  .join('\n')}
];
`;

if (process.argv.includes('--revisar')) {
  if (readFileSync(SALIDA, 'utf8') !== texto) {
    console.error('plantillas-cnt.ts no corresponde a los .tsv: correr node scripts/generar-plantillas-cnt.mjs');
    process.exit(1);
  }
} else {
  writeFileSync(SALIDA, texto);
  console.log(salida.map((p) => `${p.codigo}: ${p.campos.length} campos`).join(' · '));
}
