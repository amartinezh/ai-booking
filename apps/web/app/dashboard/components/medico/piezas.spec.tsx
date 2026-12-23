import { PLANTILLAS_CNT, nombreDelCampo } from '@agenia/shared';
import { dicenLoMismo, nombreLegible, rotuloLegible, servicioCorto, textoLegible } from './piezas';

describe('nombres y rótulos del hospital', () => {
    it('el nombre del paciente pierde las mayúsculas sostenidas y ninguna letra', () => {
        expect(nombreLegible('ANA MARÍA DE LA CRUZ')).toBe('Ana María de la Cruz');
        expect(nombreLegible('Ana McKay')).toBe('Ana McKay');
    });

    it.each([
        ['EXAMEN FISICO.', 'Examen físico'],
        ['DIAGNOSTICO (S)', 'Diagnósticos'],
        ['Proximo control*', 'Próximo control'],
        ['III CUADRANTE', 'III cuadrante'],
        ['HTA/DM CONTROLADA', 'HTA/DM controlada'],
        ['IC/C', 'IC/C'],
        ['E.A.P.B.', 'E.A.P.B.'],
        ['Si.', 'Sí'],
        ['circunferencia abdominal (cm)', 'Circunferencia abdominal (cm)'],
        ['Finalidad de la Consulta', 'Finalidad de la consulta'],
        ['Consulta ambularoria control hipertensos', 'Consulta ambulatoria control hipertensos'],
        ['CITA ODONTOLOGICA', 'Cita odontológica'],
    ])('%s se lee «%s»', (texto, bien) => expect(rotuloLegible(texto)).toBe(bien));

    it('en la agenda el servicio va sin «Consulta ambulatoria de»', () => {
        expect(servicioCorto('Consulta ambulatoria de medicina general')).toBe('Medicina general');
        expect(servicioCorto('Consulta ambularoria control hipertensos')).toBe('Control hipertensos');
        expect(servicioCorto('CONSULTA MEDICA DE CONTROL A LA GESTANTE')).toBe('Control a la gestante');
        expect(servicioCorto('CONSULTA EXTERNA')).toBe('Consulta externa');
        expect(servicioCorto('CITA ODONTOLOGICA')).toBe('Cita odontológica');
    });

    it('un campo que repite su sección se reconoce por el nombre o por las iniciales', () => {
        expect(dicenLoMismo('MC', 'MOTIVO DE CONSULTA')).toBe(true);
        expect(dicenLoMismo('ENFERMEDAD ACTUAL', 'ENFERMEDAD ACTUAL')).toBe(true);
        expect(dicenLoMismo('Conducta', 'CONDUCTA')).toBe(true);
        expect(dicenLoMismo('Pares craneales', 'Neurológico')).toBe(false);
    });

    it('lo que escribió un médico conserva sus palabras, sus puntos y sus tildes', () => {
        expect(textoLegible('ACIDO ACETILSALICILICO 100 MG.')).toBe('Acido acetilsalicilico 100 mg.');
        expect(textoLegible('Toma 1 en la noche.')).toBe('Toma 1 en la noche.');
    });

    it('ningún rótulo de las dos consultas queda vacío ni en mayúscula sostenida', () => {
        const rotulos = Object.values(PLANTILLAS_CNT).flatMap((p) => p.campos.flatMap((c) => [c.grupo, nombreDelCampo(c), ...(c.opciones ?? [])]));
        const malos = rotulos.filter((r) => !rotuloLegible(r) || /\p{Lu}{5,}/u.test(rotuloLegible(r)));
        expect(malos).toEqual([]);
    });
});
