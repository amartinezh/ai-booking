import { servicioQueNoSeAgenda } from './servicio-no-agendable';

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
});
