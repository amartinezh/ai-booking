import { preguntaElMomentoDeSuCita } from './pregunta-por-su-cita';
import { textoParaCoincidencia } from './texto-para-coincidencia.util';

// Igual que esConsultaDeCitas: sin tildes ni signos.
const normalizar = (texto: string): string =>
  textoParaCoincidencia(texto).normalize('NFD').replace(/[̀-ͯ]/g, '');

describe('preguntaElMomentoDeSuCita', () => {
  it.each([
    // Los dos mensajes reales.
    'Hoy tengo una cita de odontología y quiero saber la hora',
    'Necesito saber la hora de mi cita con psicología',
    'Tengo una cita hoy, ¿a qué hora es?',
    'Mi mamá tiene una cita mañana y no sé a qué hora',
    '¿Qué día tengo la cita?',
    'Tengo una cita pero se me olvidó la hora',
    'Me podrías recordar la fecha de mi cita',
    'No me acuerdo de la hora, tengo una cita con el médico',
    'Tenía una cita para esta semana, ¿cuál es el día?',
  ])('«%s» pregunta por su cita', (texto) => {
    expect(preguntaElMomentoDeSuCita(normalizar(texto))).toBe(true);
  });

  it.each([
    // Sin pregunta: dice que tiene una cita, nada más.
    'Hoy tengo una cita de odontología',
    'Tengo una cita en Pereira a las 4:30',
    'Mira, a esa hora estoy en Pereira, tengo una cita allá',
    // Pregunta por cupos.
    'Tengo una cita con medicina general, ¿qué día hay para odontología?',
    '¿A qué hora hay citas?',
    'Tengo una cita, ¿a qué hora me pueden dar otra?',
    // Pide una cita.
    'Necesito una cita, ¿a qué hora atienden?',
    'Quiero mi cita, ¿qué día puede ser?',
    // La que está agendando, en condicional.
    '¿A qué hora sería mi cita?',
    '¿Qué día quedaría la cita que tengo que pedir?',
    // Sin cita de por medio.
    '¿A qué hora abren?',
    'Quiero saber la hora de atención',
    '',
  ])('«%s» no', (texto) => {
    expect(preguntaElMomentoDeSuCita(normalizar(texto))).toBe(false);
  });
});
