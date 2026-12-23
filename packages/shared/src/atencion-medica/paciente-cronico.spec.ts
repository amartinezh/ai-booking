import { examenPorNombre } from '../cronicos';
import type { HistoriaClinicaHis } from '../historia-clinica';
import type { OrdenResumen } from '../resumen-atencion';
import { contenidoNuevo } from './motor';
import {
  cronicoDeLasHistorias,
  cronicoEnTexto,
  ordenDelExamen,
  resultadosDeCronicos,
  revisarCronico,
  unirDelHospital,
} from './paciente-cronico';
import type { FichaCronica } from './paciente-cronico';

const HOY = '2026-12-23';
const historia = (
  fecha: string,
  o: { cie?: string[]; plantilla?: number; ordenes?: object[]; conIngreso?: boolean } = {},
): HistoriaClinicaHis =>
  ({
    conIngreso: o.conIngreso ?? false,
    campos: [],
    resumen: {
      historia: { guardadaIso: `${fecha}T15:00:00.000Z`, plantilla: o.plantilla ?? 870 },
      diagnosticos: (o.cie ?? []).map((cie10) => ({ cie10 })),
      ordenes: (o.ordenes ?? []).map((x) => ({ escritaIso: null, desdeIso: null, medicamentos: [], examenes: [], ...x })) as unknown as OrdenResumen[],
    },
  }) as unknown as HistoriaClinicaHis;
const med = (codigo: string, duracionDias: number | null, indicacion: string | null = '1 AL DIA') => ({
  codigo, nombre: `MED ${codigo}`, duracionDias, indicacion, frecuencia: 'cada 24 horas',
});
const ficha = (x: Partial<FichaCronica> = {}): FichaCronica => ({
  hoy: HOY,
  enfermedades: [],
  listados: [],
  delListado: null,
  exigidos: null,
  hospital: { ultimoControl: null, examenes: {}, laboratorioLeido: true },
  laboratorioIso: null,
  resultados: {},
  tratamiento: [],
  ordenables: {},
  ...x,
});
const hta = { clave: 'HIPERTENSION' as const, veces: 3, fechaIso: '2026-08-01T15:00:00.000Z' };
const base = () => contenidoNuevo({ sexo: 'F', fechaNacimiento: '1960-01-01' });

describe('lo que sale de las historias', () => {
  it('enfermedades, último control y exámenes ordenados', () => {
    const r = cronicoDeLasHistorias([
      historia('2026-11-02', { cie: ['J00X'] }),
      historia('2026-08-01', { cie: ['I10X', 'E119', 'E118'], plantilla: 844, ordenes: [{ examenes: [{ codigo: '903895 ' }, { codigo: '902210' }] }] }),
      historia('2026-02-01', { cie: ['I10X'], plantilla: 844 }),
    ]);
    expect(r.enfermedades).toEqual([
      { clave: 'HIPERTENSION', veces: 2, fechaIso: '2026-08-01T15:00:00.000Z' },
      { clave: 'DIABETES', veces: 1, fechaIso: '2026-08-01T15:00:00.000Z' },
    ]);
    expect(r.hospital).toEqual({
      ultimoControl: '2026-08-01',
      laboratorioLeido: false,
      examenes: { CREATININA: { ordenado: '2026-08-01', realizado: null, recibido: null } },
    });
  });

  it('una serie mensual es un solo tratamiento, y manda la fórmula más reciente', () => {
    const serie = ['2026-11-15', '2026-12-15', '2027-01-14'].map((d, i) => ({
      desdeIso: i === 0 ? null : `${d}T05:00:00.000Z`,
      medicamentos: [med('LOSARTAN', 90)],
    }));
    const r = cronicoDeLasHistorias([
      historia('2026-11-15', { ordenes: serie }),
      historia('2026-05-01', { ordenes: [{ medicamentos: [med('LOSARTAN', 90, 'VIEJA')] }] }),
      historia('2026-12-01', { conIngreso: true, ordenes: [{ medicamentos: [med('DIPIRONA', 1)] }] }),
    ]);
    expect(r.tratamiento).toEqual([
      expect.objectContaining({
        codigo: 'LOSARTAN', indicacion: '1 AL DIA', formulado: '2026-11-15', hasta: '2027-02-13',
        entregas: ['2026-11-15', '2026-12-15', '2027-01-14'],
      }),
    ]);
  });

  it('si la duración es la de cada mes, alcanza hasta la última entrega', () => {
    const r = cronicoDeLasHistorias([
      historia('2026-11-15', {
        ordenes: [{ medicamentos: [med('A', 30)] }, { desdeIso: '2027-01-14T05:00:00.000Z', medicamentos: [med('A', 30)] }],
      }),
    ]);
    expect(r.tratamiento[0].hasta).toBe('2027-02-13');
  });

  it('los exámenes se reconocen por su nombre, sin confundir los de orina', () => {
    expect(['Glicemia.', 'Colesterol total.', 'Colesterol HDL.', 'Res. Hemoglobina glicosilada%', 'Res. Microalbuminuria ml/dl', 'Creatinina'].map(examenPorNombre))
      .toEqual(['GLICEMIA', 'COLESTEROL_TOTAL', 'HDL', 'HBA1C', 'MICROALBUMINURIA', 'CREATININA']);
    expect(['Depuración Creatinina', 'CREATININA EN ORINA PARCIAL', 'Hemoglobina', 'TFG (Mujeres)'].map(examenPorNombre)).toEqual([null, null, null, null]);
  });

  it('de cada examen queda el último valor escrito', () => {
    const g = (fechaIso: string, valor: string) => ({ fechaIso, fechaExamenes: null, medico: null, veces: 1, resultados: [{ examen: 'Glicemia.', valor }] });
    expect(resultadosDeCronicos([g('2026-08-01', '98'), g('2026-02-01', '140')]).GLICEMIA?.valor).toBe('98');
  });

  it('al unir dos lecturas queda la fecha más nueva', () => {
    const r = unirDelHospital(
      { ultimoControl: '2026-08-01', laboratorioLeido: false, examenes: { HDL: { ordenado: '2026-08-01', realizado: null } } },
      { ultimoControl: '2026-05-01', laboratorioLeido: true, examenes: { HDL: { ordenado: '2026-05-01', realizado: '2026-05-03', recibido: null } } },
    );
    expect(r).toEqual({
      ultimoControl: '2026-08-01', laboratorioLeido: true,
      examenes: { HDL: { ordenado: '2026-08-01', realizado: '2026-05-03', recibido: null } },
    });
  });
});

describe('el aviso', () => {
  it('sin señales no hay aviso, y para la IA no afirma que no tenga', () => {
    const a = revisarCronico(ficha(), null);
    expect(a).toMatchObject({ esCronico: false, enPrograma: false, examenes: [], pendientes: [] });
    expect(cronicoEnTexto(a)).toContain('no quiere decir que no tenga');
  });

  it('una crónica fuera del programa se muestra y no reclama exámenes', () => {
    const a = revisarCronico(ficha({ enfermedades: [{ ...hta, clave: 'TIROIDES' }] }), null);
    expect(a).toMatchObject({ esCronico: true, enPrograma: false, examenes: [], pendientes: [] });
  });

  it('dice qué falta; la glicosilada solo a diabéticos', () => {
    const f = ficha({
      enfermedades: [hta],
      hospital: {
        ultimoControl: '2026-08-01',
        laboratorioLeido: true,
        examenes: {
          CREATININA: { ordenado: null, realizado: '2026-11-01' },
          HDL: { ordenado: null, realizado: null, recibido: '2026-10-01' },
          LDL: { ordenado: '2026-11-01', realizado: '2026-01-01' },
          GLICEMIA: { ordenado: null, realizado: '2026-01-01' },
        },
      },
      resultados: { TRIGLICERIDOS: { valor: '150', fechaExamenes: '12/11/26', fechaIso: '2026-11-20T15:00:00Z' } },
    });
    const a = revisarCronico(f, null);
    expect(a.control).toMatchObject({ estado: 'VENCIDO', fecha: '2026-08-01' });
    expect(Object.fromEntries(a.examenes.map((e) => [e.clave, e.estado]))).toEqual({
      CREATININA: 'AL_DIA', HDL: 'RECIBIDO', LDL: 'ORDENADO', GLICEMIA: 'VENCIDO',
      TRIGLICERIDOS: 'ANOTADO', COLESTEROL_TOTAL: 'SIN_REGISTRO', MICROALBUMINURIA: 'SIN_REGISTRO',
    });
    expect(a.examenes.find((e) => e.clave === 'TRIGLICERIDOS')?.fecha).toBe('2026-11-12');
    expect(a.pendientes).toEqual(['Exámenes que faltan y no están en las órdenes: glicemia, colesterol total, microalbuminuria.']);
    expect(a.examenes.find((e) => e.clave === 'LDL')).toMatchObject({ fecha: '2026-01-01', ordenado: '2026-11-01', falta: false });
  });

  it('sin haber leído el laboratorio no dice que falten', () => {
    const f = ficha({ enfermedades: [hta], hospital: { ultimoControl: null, examenes: { HDL: { ordenado: '2026-12-01', realizado: null } }, laboratorioLeido: false } });
    const a = revisarCronico(f, null);
    expect(new Set(a.examenes.map((e) => e.estado))).toEqual(new Set(['SIN_CONFIRMAR']));
    expect(a.pendientes).toEqual([]);
  });

  it('se recalcula con lo que el médico escribe hoy', () => {
    const c = base();
    c.diagnosticos = [{ codigo: 'E119', nombre: 'DIABETES' }];
    const f = ficha({ ordenables: { HBA1C: { codigo: '903426', nombre: 'HEMOGLOBINA GLICOSILADA' } } });
    const a = revisarCronico(f, c);
    expect(a.enfermedades).toEqual([expect.objectContaining({ clave: 'DIABETES', dice: ['HOY'] })]);
    expect(a.examenes.find((e) => e.clave === 'HBA1C')?.falta).toBe(true);
    c.examenes = a.examenes.map((e) => ordenDelExamen(f, e.clave));
    expect(c.examenes.find((e) => e.codigo === '903426')?.nombre).toBe('HEMOGLOBINA GLICOSILADA');
    const b = revisarCronico(f, c);
    expect(b.examenes.every((e) => e.ordenadoHoy && !e.falta)).toBe(true);
    expect(b.pendientes).toEqual([]);
  });

  it('el tratamiento: vigente, por acabarse, terminado; y lo formulado hoy no se reclama', () => {
    const t = (codigo: string, formulado: string, hasta: string | null, duracionDias: number | null) => ({
      codigo, nombre: `MED ${codigo}`, indicacion: null, formulado, hasta, duracionDias, entregas: [formulado, '2027-01-10'],
    });
    const f = ficha({
      enfermedades: [{ ...hta, clave: 'EPOC' }],
      tratamiento: [
        t('VIG', '2026-12-01', '2027-03-01', 90),
        t('ACA', '2026-10-01', '2026-12-30', 90),
        t('FIN', '2026-08-01', '2026-10-30', 90),
        t('VIEJO', '2026-01-01', '2026-04-01', 90),
        t('GRIPA', '2026-12-01', '2026-12-06', 5),
        t('SINDIAS', '2026-12-01', null, null),
      ],
    });
    const a = revisarCronico(f, null);
    expect(Object.fromEntries(a.tratamiento.map((m) => [m.codigo, m.estado]))).toEqual({
      VIG: 'VIGENTE', ACA: 'POR_ACABARSE', FIN: 'TERMINADO', SINDIAS: 'SIN_FECHA',
    });
    expect(a.tratamiento[0].proximaEntrega).toBe('2027-01-10');
    expect(a.pendientes).toEqual([
      'Tratamiento que se acabó o está por acabarse y no está en la fórmula: MED ACA (alcanza hasta el 30/12/2026), MED FIN (hasta el 30/10/2026).',
    ]);
    const c = base();
    c.medicamentos = ['ACA', 'FIN'].map((codigo) => ({
      codigo, nombre: 'X', indicacion: '', via: '', cadaCuanto: '', cadaUnidad: '', duracionDias: '', cantidad: '', farmacia: 'AI' as const, entregas: '1',
    }));
    expect(revisarCronico(f, c).pendientes).toEqual([]);
  });

  it('en un listado mandan sus exámenes y salen sus valores preocupantes', () => {
    const a = revisarCronico(
      ficha({
        listados: ['Nueva EPS'],
        exigidos: ['HDL'],
        delListado: {
          hipertension: true, diabetes: false, enfermedadRenal: false, ultimoControl: '2026-12-01', proximoControl: '2027-03-01',
          presion: { sistolica: 185, diastolica: 100 }, filtracion: null, examenes: { HDL: { fecha: '2026-11-01', valor: 40 } },
        },
      }),
      null,
    );
    expect(a.control).toEqual({ estado: 'AL_DIA', fecha: '2026-12-01', proximo: '2027-03-01' });
    expect(a.examenes).toEqual([expect.objectContaining({ clave: 'HDL', estado: 'AL_DIA', fuente: 'LISTADO' })]);
    expect(a.valores).toEqual(['Presión 185/100']);
    expect(cronicoEnTexto(a)).toContain('Hipertensión');
  });
});
