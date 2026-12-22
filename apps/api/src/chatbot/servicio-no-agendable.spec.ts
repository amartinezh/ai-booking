import {
  pideControlDeCronicos,
  servicioQueNoSeAgenda,
  tramiteQueNoEsCita,
} from './servicio-no-agendable';

const MENU_HOSPITAL = ['Consulta ambulatoria de medicina general'];

describe('servicioQueNoSeAgenda — servicios que no se agendan por el asistente', () => {
  it.each([
    // 2026-10-23, tal cual.
    ['Odontología', 'odontología'],
    ['O dontologia', null], // no se adivina
    ['Ecografía obtetrica trasvaginal Y ecografía de mama', 'ecografías'],
    [
      'Ecografía Doppler de vasos arteriales de miembros inferiores',
      'ecografías',
    ],
    ['Ecografía', 'ecografías'],
    ['Doppler', 'ecografías'],
    ['me duelen las muelas', 'odontología'],
    ['cita con el dentista', 'odontología'],
    ['rayos x de tórax', 'rayos X'],
    ['exámenes de laboratorio', 'laboratorio'],
    ['citología', 'citología'],
    ['psicólogo', 'psicología'],
    ['ginecología', 'ginecología'],
    ['pediatra para mi hijo', 'pediatría'],
    ['un especialista', 'especialistas'],
    // 2026-12-02, tal cual (de 10 a 17 personas por semana).
    ['Lectura de exámenes', 'lectura de exámenes'],
    ['Lectura de ecsamenes', 'lectura de exámenes'],
    ['Lectura de resultados', 'lectura de exámenes'],
    ['Para el resultado de unos examenes', 'lectura de exámenes'],
    ['Consulta para resultados de exámenes', 'lectura de exámenes'],
    ['Revisión de examen de mamá', 'lectura de exámenes'],
    [
      'Para decir SITA por favor para lectura de exámenes',
      'lectura de exámenes',
    ],
    [
      'Lectura de examenes con el Dr Adrián Camilo Salazar',
      'lectura de exámenes',
    ],
    ['para una entrega de exámenes', 'lectura de exámenes'],
    ['resultados de laboratorio', 'laboratorio'], // sin «para», como antes
    ['De gestantea', 'control prenatal'],
    ['Cresimiento y desarrollo', 'crecimiento y desarrollo'],
    ['control de crecimiento y desarrollo', 'crecimiento y desarrollo'],
    ['niño sano', 'crecimiento y desarrollo'],
    // Lo que no es un servicio conocido sigue el camino de siempre.
    ['Henry Antonio Ospina', null],
    ['Para el Marte', null],
    ['A', null],
    ['', null],
  ])('«%s» → %p', (texto, esperado) => {
    expect(servicioQueNoSeAgenda(texto, MENU_HOSPITAL)).toBe(esperado);
  });

  it('si la clínica sí lo ofrece por el asistente, no es este caso', () => {
    expect(
      servicioQueNoSeAgenda('Odontología', ['Medicina General', 'Odontología']),
    ).toBeNull();
    expect(
      servicioQueNoSeAgenda('ecografía', ['Ecografías obstétricas']),
    ).toBeNull();
  });

  it('«lectura de exámenes de sangre» es una lectura, no laboratorio; «exámenes de sangre» solos, laboratorio', () => {
    expect(
      servicioQueNoSeAgenda('lectura de exámenes de sangre', MENU_HOSPITAL),
    ).toBe('lectura de exámenes');
    expect(servicioQueNoSeAgenda('exámenes de sangre', MENU_HOSPITAL)).toBe(
      'laboratorio',
    );
  });

  it('«¿debo llevar los resultados de los exámenes?» no pide otro servicio', () => {
    expect(
      servicioQueNoSeAgenda(
        '¿Para la cita debo llevar los resultados de los exámenes?',
        MENU_HOSPITAL,
      ),
    ).toBeNull();
  });

  it('si la clínica enciende «Lectura de exámenes», sigue el camino de siempre', () => {
    expect(
      servicioQueNoSeAgenda('Lectura de exámenes', [
        'Consulta ambulatoria de medicina general',
        'Consulta Ambulatoria Lectura de examenes',
      ]),
    ).toBeNull();
  });

  it('«ecografía obstétrica» es una ecografía, no ginecología', () => {
    expect(servicioQueNoSeAgenda('ecografía obstétrica', MENU_HOSPITAL)).toBe(
      'ecografías',
    );
  });

  it('null y undefined: nada', () => {
    expect(servicioQueNoSeAgenda(null, MENU_HOSPITAL)).toBeNull();
    expect(servicioQueNoSeAgenda(undefined, MENU_HOSPITAL)).toBeNull();
  });

  // 2026-12-09: en el menú de servicios recibían «no logré entender bien su respuesta».
  it.each([
    ['Resultados examenes', 'lectura de exámenes'],
    ['Consulta Resultado de exámenes', 'lectura de exámenes'],
    ['Cita para resultados de laboratorio', 'lectura de exámenes'],
    ['necesito una consulta de resultados de examenes', 'lectura de exámenes'],
    ['Consulta con cardiologo', 'cardiología'],
    ['Cardiología', 'cardiología'],
    ['Servicio de curación', 'curaciones'],
    ['para unas curaciones', 'curaciones'],
  ])('«%s» → %s', (texto, servicio) => {
    expect(servicioQueNoSeAgenda(texto, MENU_HOSPITAL)).toBe(servicio);
  });

  it('«resultados» en medio de otra frase sigue sin pedir otro servicio', () => {
    expect(
      servicioQueNoSeAgenda(
        'Ya tengo los resultados de los exámenes, ¿los llevo?',
        MENU_HOSPITAL,
      ),
    ).toBeNull();
    expect(
      servicioQueNoSeAgenda('me hicieron un electrocardiograma', MENU_HOSPITAL),
    ).toBeNull();
  });
});

describe('control de presión y crónicos (2026-12-22)', () => {
  it.each([
    'Para ver si puedo sacar un control para la presión arterial',
    'No es consulta ambulatorio de medicina general es un control de la presión arterial',
    'Control de hipertensos',
    'Control de hipertencion',
    'Cita de crónicos es un coltrol',
    'control de diabetes',
  ])('«%s» → no se agenda por aquí', (texto) => {
    expect(pideControlDeCronicos(texto)).toBe(true);
    expect(servicioQueNoSeAgenda(texto, MENU_HOSPITAL)).toBe(
      'control de presión y crónicos',
    );
  });

  it.each([
    'consulta para iniciar controles de presión arterial y diabetes',
    'tengo la presión alta y necesito una cita',
    'Necesito un control médico',
    'Medicina general',
    '',
  ])('«%s» sigue el camino de siempre', (texto) => {
    expect(pideControlDeCronicos(texto)).toBe(false);
    expect(servicioQueNoSeAgenda(texto, MENU_HOSPITAL)).toBeNull();
  });

  it('si la clínica sí lo ofrece por el asistente, no es este caso', () => {
    expect(
      servicioQueNoSeAgenda('control de presión', [
        'Consulta ambularoria control hipertensos',
      ]),
    ).toBeNull();
  });
});

describe('tramiteQueNoEsCita', () => {
  it.each([
    'Son autorisaciones',
    'Autorizaciones',
    'necesito una autorización de la EPS',
    'para una autorizacion de medicamentos',
  ])('«%s» → autorizaciones', (texto) => {
    expect(tramiteQueNoEsCita(texto)).toBe('autorizaciones');
  });

  it.each([
    'la autorización de datos',
    'Sí, doy la autorización del tratamiento de mis datos',
    'autorizo',
    'Medicina general',
    '',
  ])('«%s» no es un trámite', (texto) => {
    expect(tramiteQueNoEsCita(texto)).toBeNull();
  });

  it('null y undefined: nada', () => {
    expect(tramiteQueNoEsCita(null)).toBeNull();
    expect(tramiteQueNoEsCita(undefined)).toBeNull();
  });
});
