import { antecedentesDe, avisosDeAlergia, motivoDeAlergia, niegaAlergias } from './antecedentes';
import type { AtencionLeida } from './antecedentes';
import type { CampoHistoriaHis } from '../historia-clinica';
import { contenidoNuevo, plantillaAtencion } from './motor';

const med = (nombre: string, codigo: string | null = null) => ({ nombre, codigo });
const AMOXICILINA = med('AMOXICILINAFCO250 MG / 5 ML DE BASE X 100 ML · Suspensión oral', 'J01CA025232');

describe('leer el texto de la alergia', () => {
  it.each(['NIEGA', 'NO', 'No refiere', 'NIEGA ALERGIAS MEDICAMENTOSAS', 'MADRE NIEGA', 'NO DESCRIBE.', 'No alergia a penicilina o aas', 'ALERGICOS: NIEGA', '- NIEGA', 'NO-', '- - NIEGA', '-NIEGA ALERGIAS MEDICAMENTOSAS.'])(
    '«%s» niega',
    (t) => expect(niegaAlergias(t)).toBe(true),
  );
  it.each(['PENICILINA', 'NIEGA, PENICILINA', 'NIEGA PERO REFIERE RASH CON DIPIRONA', 'NO TOLERA TRAMADOL', '-', '', 'DIPIRONA. NIEGA OTRAS', '- DIPIRONA', '* DESCONOCE'])(
    '«%s» no se da por negada',
    (t) => expect(niegaAlergias(t)).toBe(false),
  );
});

describe('cruce con el medicamento', () => {
  it.each([
    ['ALERGIA A LA PENICILINA', AMOXICILINA, 'penicilinas'],
    ['pencilina (rash)', AMOXICILINA, 'penicilinas'],
    ['AMOXICILINA', AMOXICILINA, 'el mismo'],
    ['penicilina', med('CEFALEXINATAB Ó CAP250 MG', 'J01DC008141'), 'cruzada'],
    ['AAS', med('DICLOFENACO SODICO 75MG', 'M01AB051'), 'AINES'],
    ['AINES', med('NAPROXENO 250'), 'AINES'],
    ['SULFAS', med('TRIMETOPRIM + SULFAMETOXAZOL', 'J01EE01'), 'sulfas'],
    ['NO TOLERA TRAMADOL', med('TRAMADOL 50 MG'), 'el mismo'],
    ['DIPIRONA. NIEGA OTRAS', med('DIPIRONA 1 G / 2 ML', 'N02BB02'), 'el mismo'],
    ['NIEGA, ES ALERGICO A LOSARTAN', med('LOSARTAN 50 MG'), 'el mismo'],
    ['NIEGA OTRAS Y REFIERE RASH CON LOSARTAN', med('LOSARTAN 50 MG'), 'el mismo'],
  ])('«%s» avisa con %j', (texto, m, motivo) => expect(motivoDeAlergia(texto, m)).toContain(motivo));

  it.each([
    ['NIEGA', AMOXICILINA],
    ['NO ALERGIA A PENICILINA O AAS', AMOXICILINA],
    ['PENICILINA', med('LOSARTAN 50 MG', 'C09CA01')],
    ['SULFAS', med('SULFATO FERROSO 300 MG', 'B03AA07')],
    ['ALERGIA AL POLVO', AMOXICILINA],
    ['CEFALEA CON EL SOL', med('CEFALEXINA 500', 'J01DB01')],
    ['ASMA', med('ACIDO ACETILSALICILICO 100MG', 'N02BA003011H')],
    ['PENICILINA', med('')],
  ])('«%s» no avisa con %j', (texto, m) => expect(motivoDeAlergia(texto, m)).toBeNull());
});

const campo = (grupo: string, nombre: string, valor: string, clase: CampoHistoriaHis['clase'] = 'MEMO'): CampoHistoriaHis => ({
  indice: 1,
  grupo,
  campo: nombre,
  clase,
  valor,
});
const atencion = (dia: string, ...campos: CampoHistoriaHis[]): AtencionLeida => ({ fechaIso: `${dia}T14:00:00.000Z`, medico: 'DRA. PRUEBA', campos });

describe('antecedentesDe', () => {
  it('junta las alergias iguales y pone primero la que sí registra', () => {
    const r = antecedentesDe([
      atencion('2026-12-01', campo('ANTECEDENTES PERSONALES', 'Alergicos', 'Niega')),
      atencion('2026-06-01', campo('ANTECEDENTES PERSONALES', 'Alergicos', 'PENICILINA')),
      atencion('2026-01-01', campo('ANTECEDENTES PERSONALES', 'Alergicos', 'NIEGA'), campo('Alergicos.', 'NO...', '1', 'NUMERO')),
      atencion('2025-01-01', campo('ANTECEDENTES PERSONALES', 'Alergicos', '-'), campo('Alergicos.', 'NO...', '0', 'NUMERO')),
    ]);
    expect(r.revisadas).toBe(4);
    expect(r.alergias).toMatchObject([
      { texto: 'PENICILINA', niega: false, veces: 1 },
      { texto: 'Niega', niega: true, veces: 2, fechaIso: '2026-12-01T14:00:00.000Z' },
      { texto: 'NO', niega: true },
    ]);
  });

  it('saca los resultados, no lo que se pidió ni los datos de la fórmula, y dice la primera vez', () => {
    const G = 'Paraclínicos que entrega';
    const control = [
      campo(G, 'Glicemia.', '98', 'NUMERO'),
      campo(G, 'Colesterol total.', '0', 'NUMERO'),
      campo(G, 'Constante 140', '140', 'NUMERO'),
      campo(G, 'Peso(Klg)', '70', 'NUMERO'),
      campo(G, 'Fecha de realizacion de examenes', '10/05/2026', 'TEXTO'),
      campo('Paraclínicos solicitados', 'Glicemia', '1', 'NUMERO'),
    ];
    const r = antecedentesDe([
      atencion('2026-12-01', ...control),
      atencion('2026-06-01', ...control),
      atencion('2026-05-01', campo('Examen Físico:', 'Reporte de paraclínicos', 'HB 13')),
    ]);
    expect(r.examenes).toEqual([
      {
        fechaIso: '2026-06-01T14:00:00.000Z',
        fechaExamenes: '10/05/2026',
        medico: 'DRA. PRUEBA',
        veces: 2,
        resultados: [{ examen: 'Glicemia', valor: '98' }],
      },
      { fechaIso: '2026-05-01T14:00:00.000Z', fechaExamenes: null, medico: 'DRA. PRUEBA', veces: 1, resultados: [{ examen: 'Reporte de paraclínicos', valor: 'HB 13' }] },
    ]);
  });
});

describe('avisosDeAlergia', () => {
  const p = plantillaAtencion(870)!;
  const receta = (nombre: string) => ({
    codigo: null, nombre, indicacion: '', via: '', cadaCuanto: '', cadaUnidad: '', duracionDias: '', cantidad: '', farmacia: 'AI' as const, entregas: '1',
  });
  it('usa lo escrito hoy y la historia, un aviso por medicamento', () => {
    const c = { ...contenidoNuevo({ sexo: 'F', fechaNacimiento: '1980-01-01' }), medicamentos: [receta('LOSARTAN'), receta('DIPIRONA'), receta('AMOXICILINA')] };
    c.valores = { 19: 'dipirona' };
    const registradas = [{ texto: 'PENICILINA', niega: false, fechaIso: '2026-06-01T14:00:00.000Z', medico: null, veces: 1 }];
    const r = avisosDeAlergia(p, c, registradas, (iso) => iso.slice(0, 10));
    expect(r.map((x) => x.donde)).toEqual(['medicamentos-1', 'medicamentos-2']);
    expect(r[0].texto).toContain('escrita hoy');
    expect(r[1].texto).toContain('historia del 2026-06-01');
  });
});
