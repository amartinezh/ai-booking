import {
  haceMeses,
  leerExamenesExigidos,
  leerFechaDelListado,
  leerListadoCronicos,
  leerNumeroDelListado,
  ordenarPorPrioridad,
  seguimientoCronico,
  validarCronicoDelHospital,
  validarPacienteDelListado,
  type CronicoGuardado,
  type PacienteDelListado,
} from './cronicos';

// Datos inventados.
const persona = (x: Partial<PacienteDelListado> = {}): PacienteDelListado => ({
  documento: '900000001', nombre: 'P', celular: null, hipertension: true, diabetes: false,
  enfermedadRenal: false, ultimoControl: null, proximoControl: null, presion: null,
  filtracion: null, examenes: {}, ...x,
});
const his = (x: Partial<CronicoGuardado> = {}): CronicoGuardado => ({
  ultimoControl: null, examenes: {}, laboratorioLeido: true, ...x,
});
const HOY = '2026-12-23';

// Como el Anexo 5: bloques repetidos, encabezados mal escritos y comodines.
const ENC = [
  'AÑO', 'PRIMER_APELLIDO', 'SEGUNDO_APELLIDO', 'NOMBRE', 'TIPO_DE_DOCUMENTO', 'NUMERO_DE_IDENTIFICACION',
  'TELEFONO', 'CELULAR', 'HTA', 'TIPO_DE_DIAGNOSTICO', 'DIABETES', 'ENFERMEDAD_RENAL',
  'CREATININA', 'FECHA_DE_TOMA', 'FECHA_DE_ULTIMO_CONTROL', 'FECHA_DE_PROXIMO_CONTROL',
  'TENSION_ARTERIAL_SISTOLICA1', 'TENSION_ARTERIAL_DIASTOLICA1', 'CREATININA1', 'FECHA_DE_TOMA1',
  'HEMOBLOBINA_GLICOSILADA1', 'FECHA_DE_TOMA', 'COLESTEROL_TOTAL1', 'FECHA_DE_TOMA', 'COLESTEROL_HDL1', 'FECHA_DE_TOMA',
  'LDL_PREVIO', 'FECHA_DE_TOMA', 'COLESTEROL_LDL1', 'FECHA_DE_TOMA', 'TFG_DEL_ULTIMO_CONTROL', 'CELULAR_ACOMPAÑANTE', 'ESTADO', 'CUMPLE_COLESTEROL_LDL',
];
const fila = (doc: string, estado = 'ACTIVO', creat1 = ['1,2', '2026-07-09']) => [
  '2026', 'PÉREZ', '', 'ANA', 'CC', doc, '6068591111', '310 111 2233', 'X', 'ANTIGUO', '', 'X',
  '0,9', '2019-11-15', '2026-05-05', '2999-12-31', '110', '80', ...creat1,
  '7,4', '2026-06-01', '180', '2026-06-01', '45', '2026-06-01', '90', '2025-06-11', '87', '2026-06-01', '74,7', '3200000000', estado, '25',
];

describe('leerListadoCronicos', () => {
  it('encuentra las columnas por su nombre, también con un título encima', () => {
    const r = leerListadoCronicos([['Anexo 5'], ENC, fila('75.040.001')]);
    expect(r).toMatchObject({ error: null, descartadas: { inactivos: 0, sinDocumento: 0, repetidos: 0 } });
    expect(r.sinColumna).toEqual(['glicemia', 'microalbuminuria', 'triglicéridos']);
    expect(r.pacientes).toEqual([
      {
        documento: '75040001', nombre: 'ANA PÉREZ', celular: '3101112233',
        hipertension: true, diabetes: false, enfermedadRenal: true,
        ultimoControl: '2026-05-05', proximoControl: null,
        presion: { sistolica: 110, diastolica: 80 }, filtracion: 74.7,
        examenes: {
          CREATININA: { fecha: '2026-07-09', valor: 1.2 },
          HBA1C: { fecha: '2026-06-01', valor: 7.4 },
          COLESTEROL_TOTAL: { fecha: '2026-06-01', valor: 180 },
          HDL: { fecha: '2026-06-01', valor: 45 },
          LDL: { fecha: '2026-06-01', valor: 87 },
        },
      },
    ]);
  });

  it('de un examen repetido toma el más nuevo de esa persona', () => {
    const r = leerListadoCronicos([ENC, fila('75040001', 'ACTIVO', ['', ''])]);
    expect(r.pacientes[0].examenes.CREATININA).toEqual({ fecha: '2019-11-15', valor: 0.9 });
  });

  it('deja fuera fallecidos, repetidos (con y sin ceros) y sin documento, y los cuenta', () => {
    const r = leerListadoCronicos([ENC, fila('75040001'), fila('0075040001'), fila('75040002', 'FALLECIDO'), fila('')]);
    expect(r.pacientes).toHaveLength(1);
    expect(r.descartadas).toEqual({ inactivos: 1, repetidos: 1, sinDocumento: 1 });
  });

  it('basta la columna del documento; sin ella no se carga', () => {
    expect(leerListadoCronicos([['Cédula'], ['75040001']])).toMatchObject({ error: null, pacientes: [{ documento: '75040001', nombre: '' }] });
    expect(leerListadoCronicos([['Nombre'], ['ANA']]).error).toMatch(/columna del documento/);
    expect(leerListadoCronicos([]).error).toBeTruthy();
    expect(leerListadoCronicos([['CEDULA'], ['']]).error).toBeTruthy();
  });

  it('una hemoglobina sola no es la glicosilada', () => {
    const r = leerListadoCronicos([['CEDULA', 'HEMOGLOBINA', 'FECHA_DE_TOMA'], ['75040001', '13', '2026-12-01']]);
    expect(r.pacientes[0].examenes).toEqual({});
  });

  it('lo que lee pasa la validación del servidor', () => {
    const [p] = leerListadoCronicos([ENC, fila('75040001')]).pacientes;
    expect(validarPacienteDelListado(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});

describe('fechas y números del listado', () => {
  it.each([
    ['2026-11-05', '2026-11-05'], ['5/11/2026', '2026-11-05'], ['2026-11-05 00:00:00', '2026-11-05'],
    ['2999-12-31', null], ['1900-01-01', null], ['31/02/2026', null], ['11/5/26', null], ['', null], ['NO', null],
  ])('fecha %s → %s', (t, r) => expect(leerFechaDelListado(t)).toBe(r));
  it.each([['7,4', 7.4], ['7.4', 7.4], ['1.234,5', 1234.5], ['0', null], ['-1', null], ['NA', null]])(
    'número %s → %s', (t, r) => expect(leerNumeroDelListado(t)).toBe(r));
  it.each([['2026-12-23', 3, '2026-09-23'], ['2026-05-31', 3, '2026-02-28'], ['2026-02-10', 6, '2025-08-10']])(
    '%s menos %s meses → %s', (h, m, r) => expect(haceMeses(h, m)).toBe(r));
});

describe('seguimientoCronico', () => {
  it('manda la fecha más nueva: el hospital corrige un listado atrasado', () => {
    const r = seguimientoCronico(persona({ ultimoControl: '2026-05-01' }), his({ ultimoControl: '2026-12-01' }), ['HDL'], HOY);
    expect(r.control).toEqual({ estado: 'AL_DIA', fecha: '2026-12-01', fuente: 'HOSPITAL' });
    const alReves = seguimientoCronico(persona({ ultimoControl: '2026-11-01' }), his({ ultimoControl: '2026-01-01' }), ['HDL'], HOY);
    expect(alReves.control).toMatchObject({ estado: 'AL_DIA', fuente: 'LISTADO' });
  });

  it('el día 3 meses exactos todavía está al día; el anterior no', () => {
    const de = (f: string) => seguimientoCronico(persona({ ultimoControl: f }), null, ['HDL'], HOY).control.estado;
    expect(de('2026-09-23')).toBe('AL_DIA');
    expect(de('2026-09-22')).toBe('VENCIDO');
    expect(seguimientoCronico(persona(), null, ['HDL'], HOY).control.estado).toBe('SIN_REGISTRO');
  });

  it('una fecha futura no pone al día a nadie', () => {
    const r = seguimientoCronico(persona({ ultimoControl: '2027-05-01' }), his({ ultimoControl: '2028-01-01' }), ['HDL'], HOY);
    expect(r.control.estado).toBe('SIN_REGISTRO');
  });

  it('distingue el examen ordenado del hecho', () => {
    const r = seguimientoCronico(
      persona({ examenes: { LDL: { fecha: '2026-01-10', valor: 90 } } }),
      his({
        examenes: {
          HDL: { ordenado: '2026-11-24', realizado: null },
          LDL: { ordenado: '2026-01-05', realizado: null },
          GLICEMIA: { ordenado: '2026-11-24', realizado: '2026-11-28' },
        },
      }),
      ['HDL', 'LDL', 'GLICEMIA', 'CREATININA'],
      HOY,
    );
    expect(r.examenes.map((e) => e.estado)).toEqual(['ORDENADO', 'VENCIDO', 'AL_DIA', 'SIN_REGISTRO']);
    expect(r.examenesPendientes).toBe(3);
  });

  it('recibido sin validar: no es pendiente, pero tampoco está al día', () => {
    const estado = (d: { ordenado?: string; realizado?: string; recibido?: string }) => {
      const r = seguimientoCronico(
        persona({}),
        his({ examenes: { HDL: { ordenado: null, realizado: null, ...d } } }),
        ['HDL'],
        HOY,
      );
      return [r.examenes[0]!.estado, r.examenesPendientes];
    };
    expect(estado({ recibido: '2026-08-10' })).toEqual(['RECIBIDO', 0]);
    expect(estado({ recibido: '2026-08-10', ordenado: '2026-08-01' })).toEqual(['RECIBIDO', 0]);
    expect(estado({ recibido: '2026-08-10', realizado: '2025-01-10' })).toEqual(['RECIBIDO', 0]);
    // Uno validado manda; uno recibido hace más de 6 meses, o con fecha futura, no sirve.
    expect(estado({ recibido: '2026-08-10', realizado: '2026-07-10' })).toEqual(['AL_DIA', 0]);
    expect(estado({ recibido: '2026-01-10', ordenado: '2026-12-01' })).toEqual(['ORDENADO', 1]);
    expect(estado({ recibido: '2026-01-10' })).toEqual(['SIN_REGISTRO', 1]);
    expect(estado({ recibido: '2027-01-10' })).toEqual(['SIN_REGISTRO', 1]);
  });

  it('avisa los valores para mirar primero, sin repetir lo ya sabido', () => {
    const p = persona({
      presion: { sistolica: 150, diastolica: 110 }, filtracion: 42, diabetes: true,
      examenes: { HBA1C: { fecha: '2026-10-01', valor: 9.3 } },
    });
    expect(seguimientoCronico(p, null, ['HDL'], HOY).avisos).toHaveLength(3);
    expect(seguimientoCronico({ ...p, enfermedadRenal: true, diabetes: false, presion: null }, null, ['HDL'], HOY).avisos).toEqual([]);
  });
});

it('ordena: atrasados con aviso, atrasados (primero sin registro), con exámenes pendientes, al día', () => {
  const f = (nombre: string, p: Partial<PacienteDelListado>) => ({
    nombre, ...seguimientoCronico(persona(p), null, ['HDL'], HOY),
  });
  const hdl = { HDL: { fecha: '2026-12-01', valor: 40 } };
  const r = ordenarPorPrioridad([
    f('al día', { ultimoControl: '2026-12-01', examenes: hdl }),
    f('exámenes', { ultimoControl: '2026-12-01' }),
    f('vencido', { ultimoControl: '2026-01-01', examenes: hdl }),
    f('sin registro', { examenes: hdl }),
    f('aviso', { ultimoControl: '2026-08-01', presion: { sistolica: 190, diastolica: 90 } }),
  ]);
  expect(r.map((x) => x.nombre)).toEqual(['aviso', 'sin registro', 'vencido', 'exámenes', 'al día']);
});

describe('lo que llega de afuera', () => {
  it('no guarda campos de más y rechaza lo raro', () => {
    const p = persona();
    expect(validarPacienteDelListado({ ...p, direccion: 'X' })).toEqual(p);
    for (const malo of [null, 'x', { ...p, documento: '9 0' }, { ...p, celular: '123' }, { ...p, ultimoControl: 'ayer' },
      { ...p, examenes: { OTRO: { fecha: '2026-01-01', valor: 1 } } }, { ...p, examenes: { HDL: null } }, { ...p, presion: { sistolica: 'a' } }])
      expect(validarPacienteDelListado(malo)).toBeNull();
  });
  it('la respuesta del hospital: solo fechas de exámenes conocidos', () => {
    const c = { documento: '9', ultimoControl: null, examenes: { HDL: { ordenado: null, realizado: '2026-01-01', recibido: null } } };
    expect(validarCronicoDelHospital({ ...c, texto: 'x' })).toEqual(c);
    for (const malo of [null, { ...c, documento: '' }, { ...c, ultimoControl: '2026' }, { ...c, examenes: { X: { ordenado: null, realizado: null } } }])
      expect(validarCronicoDelHospital(malo)).toBeNull();
  });
  it('un agente anterior no manda «recibido»: vale, y uno mal escrito no', () => {
    const c = (recibido?: unknown) => ({
      documento: '9', ultimoControl: null, examenes: { HDL: { ordenado: null, realizado: null, recibido } },
    });
    expect(validarCronicoDelHospital(c())?.examenes.HDL?.recibido).toBeNull();
    expect(validarCronicoDelHospital(c('2026-08-10'))?.examenes.HDL?.recibido).toBe('2026-08-10');
    expect(validarCronicoDelHospital(c('ayer'))).toBeNull();
  });

  it('exámenes exigidos: vacío o inválido son todos', () => {
    expect(leerExamenesExigidos(null)).toHaveLength(8);
    expect(leerExamenesExigidos(['X'])).toHaveLength(8);
    expect(leerExamenesExigidos(['LDL', 'HDL', 'LDL'])).toEqual(['HDL', 'LDL']);
  });
});
