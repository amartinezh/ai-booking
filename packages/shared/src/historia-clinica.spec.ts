import {
  LIMITES_HISTORIA_CLINICA,
  desdeDondeLeer,
  leerHistoriaEncendida,
  lotesDeHistorias,
  tocaLeerPaciente,
  validarHistoriaClinica,
  type HistoriaClinicaHis,
} from './historia-clinica';

const historia = (numero = '100', valor = 'x'): HistoriaClinicaHis => ({
  version: 1,
  tipo: 'CON',
  padre: null,
  conIngreso: false,
  resumen: {
    version: 1,
    historia: { numero, guardadaIso: '2026-12-01T14:00:00.000Z', servicio: 'S39141', nombreServicio: null, plantilla: 870, codigoPlantilla: null, nombrePlantilla: null, especialidad: null, edad: 40 },
    paciente: { documento: '900', tipoDocumento: 'CC', nombre: 'P', fechaNacimientoIso: null, celular: null, correo: null, celularAcompanante: null, correoAcompanante: null },
    medico: { codigo: null, nombre: null, documento: null, registro: null },
    afiliacion: { convenio: null, administradora: null, tipoUsuario: null },
    diagnosticos: [], ordenes: [], remisiones: [], incapacidades: [], interconsultas: [], indicaciones: [], campos: [],
  },
  campos: [{ indice: 1, grupo: 'G', campo: 'MC:', clase: 'TEXTO', valor }],
  casosClinicos: [],
});
const AHORA = new Date('2026-12-22T20:00:00Z');
const hace = (h: number) => new Date(AHORA.getTime() - h * 3_600_000);

describe('historia clínica del hospital', () => {
  it('nace apagada: solo `true` la enciende', () => {
    for (const v of [null, undefined, {}, [], 'true', { leerDelHospital: 'true' }, { leerDelHospital: 1 }]) expect(leerHistoriaEncendida(v)).toBe(false);
    expect(leerHistoriaEncendida({ leerDelHospital: true })).toBe(true);
  });

  it('valida la forma sin mostrar contenido', () => {
    expect(validarHistoriaClinica(historia())).toBeNull();
    expect(validarHistoriaClinica({ ...historia(), tipo: 'con' })).toBe('tipo de historia inválido');
    expect(validarHistoriaClinica({ ...historia(), campos: [{ indice: 1, grupo: null, campo: 'A', clase: 'OTRA', valor: 'secreto' }] })).toBe('campo inválido');
    expect(validarHistoriaClinica(historia('100', 'a'.repeat(LIMITES_HISTORIA_CLINICA.maxCaracteresHistoria)))).toBe('historia demasiado grande');
  });

  it('parte los envíos por cantidad y por peso (las tildes pesan doble), sin perder ninguna', () => {
    const muchas = Array.from({ length: 95 }, (_, i) => historia(String(i + 1)));
    expect(lotesDeHistorias(muchas).map((l) => l.length)).toEqual([40, 40, 15]);
    const pesadas = Array.from({ length: 5 }, (_, i) => historia(String(i + 1), 'á'.repeat(150_000)));
    const lotes = lotesDeHistorias(pesadas);
    expect(lotes.flat()).toHaveLength(5);
    for (const l of lotes) expect(Buffer.byteLength(JSON.stringify(l))).toBeLessThan(1_000_000);
    expect(lotesDeHistorias([])).toEqual([]);
  });

  it('lee al paciente nuevo, al de hace 12 horas y al que ya fue atendido', () => {
    expect(tocaLeerPaciente([hace(-5)], null, AHORA)).toBe(true);
    expect(tocaLeerPaciente([hace(-5)], hace(1), AHORA)).toBe(false);
    expect(tocaLeerPaciente([hace(-5)], hace(12), AHORA)).toBe(true);
    // Cita hace 3 h; leído antes de que pasaran las 2 h → otra vez; leído después → no.
    expect(tocaLeerPaciente([hace(3)], hace(2), AHORA)).toBe(true);
    expect(tocaLeerPaciente([hace(3)], hace(0.5), AHORA)).toBe(false);
  });

  it('relee las de los últimos 7 días y, si no hay, sigue desde la última', () => {
    expect(desdeDondeLeer([], AHORA)).toBeNull();
    // Como texto, «99» sería mayor que «1000».
    expect(desdeDondeLeer([{ numero: '99', fecha: hace(24 * 60) }, { numero: '1000', fecha: hace(24 * 30) }], AHORA)).toBe('1000');
    expect(desdeDondeLeer([{ numero: '1000', fecha: hace(24 * 30) }, { numero: '1005', fecha: hace(48) }, { numero: '1009', fecha: hace(1) }], AHORA)).toBe('1004');
  });
});
