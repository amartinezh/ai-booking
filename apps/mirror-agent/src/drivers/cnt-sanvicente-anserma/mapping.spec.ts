import { readFileSync } from 'fs';
import { join } from 'path';
import {
  AnsermaMapping,
  MappingIncompletoError,
  fechaCitaLocal,
  fechaLiteralSql,
  fechaHoraLiteralSql,
  diaSiguienteLiteralSql,
  desenlaceDeAtencion,
  esFichaSinHora,
  feHoraCitAIso,
  feHoraCitAIsoOrNull,
  formatFeHoraCit,
  mapSexo,
  resolveConvenio,
  convenioAlReagendar,
  resolveEspecialidad,
  cuposDelTurno,
  duracionDeServicio,
  partirNombre,
  partirNombreDado,
  TIPO_DOCUMENTO_HIS,
  tipoDocumentoPorEdad,
} from './mapping';

const MAPPING: AnsermaMapping = {
  lugarAtencion: '01',
  centroCostos: '007',
  marcaOrigen: 'ASIGNADA POR WHATSAPP',
  motivoAnulacion: 'WB',
  sexo: { M: 1, F: 0 }, // confirmado contra ESEHSVP (mapping.ts, 2026-09-01)
  // NIT REALES: 900156264 = Nueva EPS, 800088702 = EPS Suramericana.
  // Estuvieron cruzados hasta el 2026-09-02, aquí y en la tabla Eps de
  // AgenIA a la vez, así que el convenio salía bien por accidente.
  convenios: {
    '900156264|SUBSIDIADO': 283, // Nueva EPS subsidiado
    '900156264|SUBSIDIADO|PYP': 489, // …y su PyP, que sí tiene convenio propio
    // Nueva EPS CONTRIBUTIVO no tiene clave A PROPÓSITO: el hospital confirmó
    // el 2026-09-04 que el 473 es de Sura, no un genérico de contributivo, y
    // no dio ninguno para esta combinación. El hueco es el dato.
    '800088702|SUBSIDIADO': 467, // Sura subsidiado
    '800088702|CONTRIBUTIVO': 473, // Sura contributivo
  },
  convenioParticular: 26,
  serviciosPyp: ['I890301AG'],
  especialidadPorServicio: { 'S39141-1': '000', SCITOD: '461' },
  especialidadPorDefecto: '000',
  duracionMinutos: 20,
};

// ══════════════════════════════════════════════════════════════════════════
// FE_HORA_CIT es PARTE DE LA CLAVE PRIMARIA de CITAS_MEDICAS. Un formato
// distinto no da error: crea una cita que la aplicación del hospital no
// encuentra. La prueba de inserción de Fase 0 usó guiones y pasó todos los
// constraints — por eso esto se prueba carácter a carácter.
// ══════════════════════════════════════════════════════════════════════════
describe('formatFeHoraCit', () => {
  const BOGOTA = 'America/Bogota';

  it('usa BARRAS, nunca guiones', () => {
    const out = formatFeHoraCit('2026-09-03T12:20:00.000Z', BOGOTA);
    expect(out).toBe('2026/09/03 07:20');
    expect(out).not.toContain('-');
  });

  it('mide exactamente 16 caracteres', () => {
    expect(formatFeHoraCit('2026-09-03T12:20:00.000Z', BOGOTA)).toHaveLength(
      16,
    );
    expect(formatFeHoraCit('2026-01-05T14:05:00.000Z', BOGOTA)).toHaveLength(
      16,
    );
  });

  it('convierte de UTC a la hora del hospital', () => {
    // 12:20 UTC son las 07:20 en Bogotá — la hora que el paciente vio por
    // WhatsApp. Escribir la UTC dejaría la cita cinco horas corrida.
    expect(formatFeHoraCit('2026-09-03T12:20:00.000Z', BOGOTA)).toBe(
      '2026/09/03 07:20',
    );
  });

  it('rellena con ceros a la izquierda', () => {
    expect(formatFeHoraCit('2026-01-05T14:05:00.000Z', BOGOTA)).toBe(
      '2026/01/05 09:05',
    );
  });

  it('usa 24 horas, no am/pm', () => {
    expect(formatFeHoraCit('2026-09-03T20:30:00.000Z', BOGOTA)).toBe(
      '2026/09/03 15:30',
    );
  });

  it('la medianoche local es 00, no 24', () => {
    // 05:00 UTC son las 00:00 en Bogotá. `en-CA` con hour12:false devuelve
    // '24' en algunos entornos: eso rompería el formato y la PK.
    expect(formatFeHoraCit('2026-09-04T05:00:00.000Z', BOGOTA)).toBe(
      '2026/09/04 00:00',
    );
  });

  it('cruza bien el cambio de día hacia atrás', () => {
    // 02:00 UTC del día 4 son las 21:00 del día 3 en Bogotá.
    expect(formatFeHoraCit('2026-09-04T02:00:00.000Z', BOGOTA)).toBe(
      '2026/09/03 21:00',
    );
  });
});

describe('fechaCitaLocal', () => {
  it('devuelve el día del hospital, no el UTC', () => {
    expect(fechaCitaLocal('2026-09-04T02:00:00.000Z', 'America/Bogota')).toBe(
      '2026-09-03',
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════
// El convenio decide a quién se le factura la cita. Fijarlo constante habría
// facturado TODA cita de WhatsApp al contrato contributivo de Sura.
// ══════════════════════════════════════════════════════════════════════════
describe('resolveConvenio', () => {
  it('sin EPS es pago directo', () => {
    expect(resolveConvenio(MAPPING, {})).toBe(26);
  });

  it('la MISMA EPS da convenios distintos según el régimen', () => {
    const sura = '800088702';
    expect(
      resolveConvenio(MAPPING, { epsNit: sura, patientRegime: 'SUBSIDIADO' }),
    ).toBe(467);
    expect(
      resolveConvenio(MAPPING, { epsNit: sura, patientRegime: 'CONTRIBUTIVO' }),
    ).toBe(473);
  });

  it('un servicio de PyP usa el convenio propio de PyP de SU régimen', () => {
    expect(
      resolveConvenio(MAPPING, {
        epsNit: '900156264', // Nueva EPS
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: 'I890301AG',
      }),
    ).toBe(489);
  });

  it('🚨 el PyP NO se lleva al otro régimen de la misma EPS', () => {
    // El defecto que tenía la clave vieja `${nit}|PYP`: un contributivo de
    // Nueva EPS con un servicio de PyP se facturaba al 489 PYPSUBS, que es un
    // contrato SUBSIDIADO.
    //
    // Desde el 2026-09-04 este caso además NO tiene convenio: el hospital
    // confirmó que el 473 es de Sura y no dio ninguno para Nueva EPS
    // contributivo. Así que la invariante se comprueba en su forma fuerte —
    // no es que devuelva "otro" valor, es que se niega a devolver ninguno.
    // Lo que importa sigue siendo lo mismo: el 489 NO puede salir de aquí.
    let devuelto: number | undefined;
    try {
      devuelto = resolveConvenio(MAPPING, {
        epsNit: '900156264', // Nueva EPS
        patientRegime: 'CONTRIBUTIVO',
        serviceExternalKey: 'I890301AG',
      });
    } catch (e) {
      expect(e).toBeInstanceOf(MappingIncompletoError);
    }
    expect(devuelto).not.toBe(489);
  });

  it('si esa combinación no tiene convenio de PyP, cae al del régimen', () => {
    // Es lo que hace el hospital con Sura: su PyP va al convenio normal
    // (467, 94,3% de 2.566 citas), no a uno propio.
    expect(
      resolveConvenio(MAPPING, {
        epsNit: '800088702', // Sura
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: 'I890301AG',
      }),
    ).toBe(467);
  });

  it('con EPS pero sin régimen NO adivina: falla explícito', () => {
    expect(() => resolveConvenio(MAPPING, { epsNit: '800088702' })).toThrow(
      MappingIncompletoError,
    );
  });

  it('tampoco adivina cuando falta el régimen y el servicio es de PyP', () => {
    // Antes la rama de PyP resolvía ANTES de exigir el régimen, así que este
    // caso devolvía un convenio en vez de fallar.
    expect(() =>
      resolveConvenio(MAPPING, {
        epsNit: '900156264',
        serviceExternalKey: 'I890301AG',
      }),
    ).toThrow(MappingIncompletoError);
  });

  it('una EPS sin homologar falla nombrándola', () => {
    expect(() =>
      resolveConvenio(MAPPING, {
        epsNit: '999999999',
        patientRegime: 'CONTRIBUTIVO',
      }),
    ).toThrow(/999999999/);
  });

  it('el mensaje del fallo dice dónde arreglarlo', () => {
    expect(() =>
      resolveConvenio(MAPPING, {
        epsNit: '999999999',
        patientRegime: 'CONTRIBUTIVO',
      }),
    ).toThrow(/mappingJson/);
  });
});

describe('mapSexo', () => {
  it('traduce las dos letras que guarda AgenIA', () => {
    // Confirmado contra ESEHSVP (mapping.ts): 1=Masculino, 0=Femenino.
    expect(mapSexo(MAPPING, 'M')).toBe(1);
    expect(mapSexo(MAPPING, 'F')).toBe(0);
  });

  it('acepta minúsculas', () => {
    expect(mapSexo(MAPPING, 'f')).toBe(0);
  });

  it('sin sexo NO inventa un valor: PACIENTES lo exige NOT NULL', () => {
    expect(() => mapSexo(MAPPING, undefined)).toThrow(MappingIncompletoError);
    expect(() => mapSexo(MAPPING, 'Other')).toThrow(MappingIncompletoError);
  });
});

// 🪪 Iba cédula fija para todos (2026-12-27): un niño quedaba con CC en el HIS,
// y ese dato va a los RIPS y a la factura.
describe('tipoDocumentoPorEdad', () => {
  const HOY = '2026-12-27';
  const RC = TIPO_DOCUMENTO_HIS.RC;
  const TI = TIPO_DOCUMENTO_HIS.TI;
  const CC = TIPO_DOCUMENTO_HIS.CC;

  it('usa los códigos del catálogo TIPO_DOCUMENTO del HIS', () => {
    expect(TIPO_DOCUMENTO_HIS).toEqual({ CC: 0, TI: 1, RC: 2 });
  });

  it('registro civil hasta los 6 años, tarjeta de 7 a 17, cédula desde 18', () => {
    expect(tipoDocumentoPorEdad('2026-11-01T00:00:00.000Z', HOY)).toBe(RC);
    expect(tipoDocumentoPorEdad('2020-06-15T00:00:00.000Z', HOY)).toBe(RC);
    expect(tipoDocumentoPorEdad('2015-03-01T00:00:00.000Z', HOY)).toBe(TI);
    expect(tipoDocumentoPorEdad('1985-03-15T00:00:00.000Z', HOY)).toBe(CC);
  });

  it('el cambio de documento es el día del cumpleaños, no antes', () => {
    // 7 años: el 27-dic los cumple, el 28 todavía no.
    expect(tipoDocumentoPorEdad('2019-12-27T00:00:00.000Z', HOY)).toBe(TI);
    expect(tipoDocumentoPorEdad('2019-12-28T00:00:00.000Z', HOY)).toBe(RC);
    // 18 años, lo mismo.
    expect(tipoDocumentoPorEdad('2008-12-27T00:00:00.000Z', HOY)).toBe(CC);
    expect(tipoDocumentoPorEdad('2008-12-28T00:00:00.000Z', HOY)).toBe(TI);
  });

  it('quien nació un 29 de febrero cumple el 1 de marzo en año no bisiesto', () => {
    expect(tipoDocumentoPorEdad('2008-02-29', '2026-02-28')).toBe(TI);
    expect(tipoDocumentoPorEdad('2008-02-29', '2026-03-01')).toBe(CC);
  });

  it('mira solo el día: la hora del nacimiento no cambia el resultado', () => {
    // Medianoche en Bogotá son las 05:00 UTC del mismo día.
    expect(tipoDocumentoPorEdad('2008-12-28T05:00:00.000Z', HOY)).toBe(TI);
    expect(tipoDocumentoPorEdad('2008-12-28', HOY)).toBe(TI);
  });

  it('con un nacimiento ilegible no adivina el documento', () => {
    expect(tipoDocumentoPorEdad('', HOY)).toBeNull();
    expect(tipoDocumentoPorEdad('15/03/1985', HOY)).toBeNull();
  });
});

describe('resolveEspecialidad', () => {
  it('sale del servicio, no del médico', () => {
    expect(resolveEspecialidad(MAPPING, 'S39141-1')).toBe('000');
    expect(resolveEspecialidad(MAPPING, 'SCITOD')).toBe('461');
  });

  it('con default declarado, un servicio sin mapear cae en él', () => {
    expect(resolveEspecialidad(MAPPING, 'DESCONOCIDO')).toBe('000');
    expect(resolveEspecialidad(MAPPING, undefined)).toBe('000');
  });

  // ── El caso que de verdad importa ────────────────────────────────────────
  // Sin default, un servicio sin homologar LANZA. Antes devolvía '000'
  // (MEDICINA GENERAL) y la cita entraba al HIS mal etiquetada sin ruido: una
  // consulta de dermatología facturada como medicina general no falla, no deja
  // rastro y se descubre cuando la EPS glosa. Es la misma política que ya
  // tenían `mapConvenio` y `mapSexo` — el hueco se grita, no se rellena.
  describe('sin especialidadPorDefecto (lo que usa Anserma)', () => {
    const SIN_DEFAULT: AnsermaMapping = {
      ...MAPPING,
      especialidadPorDefecto: undefined,
    };

    it('los servicios homologados siguen resolviendo igual', () => {
      expect(resolveEspecialidad(SIN_DEFAULT, 'S39141-1')).toBe('000');
      expect(resolveEspecialidad(SIN_DEFAULT, 'SCITOD')).toBe('461');
    });

    it('🚨 un servicio sin homologar LANZA en vez de adivinar', () => {
      expect(() => resolveEspecialidad(SIN_DEFAULT, '890350SUR')).toThrow(
        MappingIncompletoError,
      );
    });

    it('el error dice QUÉ servicio falta y DÓNDE se arregla', () => {
      expect(() => resolveEspecialidad(SIN_DEFAULT, '890350SUR')).toThrow(
        /890350SUR.*especialidadPorServicio/s,
      );
    });

    it('sin servicio tampoco se inventa nada', () => {
      expect(() => resolveEspecialidad(SIN_DEFAULT, undefined)).toThrow(
        MappingIncompletoError,
      );
    });
  });
});

// La ida y la vuelta tienen que ser exactas: un desfase de una hora aquí
// mueve la cita del paciente sin que nadie se entere.
describe('feHoraCitAIso — de la hora del hospital a UTC', () => {
  const BOGOTA = 'America/Bogota';

  it('convierte la hora local a UTC', () => {
    expect(feHoraCitAIso('2026/09/03 07:00', BOGOTA)).toBe(
      '2026-09-03T12:00:00.000Z',
    );
  });

  it('es el inverso exacto de formatFeHoraCit', () => {
    for (const iso of [
      '2026-09-03T12:20:00.000Z',
      '2026-01-05T14:05:00.000Z',
      '2026-09-04T02:00:00.000Z', // cruza el día hacia atrás
      '2026-09-04T05:00:00.000Z', // medianoche local
    ]) {
      const ida = formatFeHoraCit(iso, BOGOTA);
      expect(feHoraCitAIso(ida, BOGOTA)).toBe(iso);
    }
  });

  it('rechaza un formato que no es el del HIS', () => {
    // Data legada sucia: el mapeo documenta longitudes 12/13 e incluso '31'.
    // El LECTOR tiene que ser tolerante, pero no puede inventarse una hora.
    expect(() => feHoraCitAIso('2026-09-03 07:00', BOGOTA)).toThrow(
      MappingIncompletoError,
    );
    expect(() => feHoraCitAIso('31', BOGOTA)).toThrow(MappingIncompletoError);
  });
});

describe('🕐 FE_HORA_CIT escrita distinto (2026-10-22)', () => {
  const BOGOTA = 'America/Bogota';
  const base = feHoraCitAIso('2026/10/22 07:10', BOGOTA);

  it.each([
    '2026/10/22 7:10',
    '2026/10/22 07:10:00',
    '2026/10/22 07:10:00.000',
    '2026/10/22  07:10',
    ' 2026/10/22 7:10 ',
  ])('«%s» es la misma hora que «2026/10/22 07:10»', (texto) => {
    expect(feHoraCitAIso(texto, BOGOTA)).toBe(base);
  });

  it('mes y día sin cero también', () => {
    expect(feHoraCitAIso('2026/1/5 7:05', BOGOTA)).toBe(
      feHoraCitAIso('2026/01/05 07:05', BOGOTA),
    );
  });

  it.each(['2026/10/22 1', '2026/10/22 10', '2026/10/23 14'])(
    '«%s» es una ficha por orden de llegada: NO es la hora %s',
    (texto) => {
      expect(esFichaSinHora(texto)).toBe(true);
      expect(feHoraCitAIsoOrNull(texto, BOGOTA)).toBeNull();
      expect(() => feHoraCitAIso(texto, BOGOTA)).toThrow(/ficha/);
    },
  );

  it.each([
    '2026-10-22 07:10', // guiones: la aplicación del hospital no la encuentra
    '2026/10/22T07:10',
    '2026/10/22 25:10',
    '2026/10/22 07:10:75',
    '2026/10/22 7',
  ])('«%s» no se lee', (texto) => {
    expect(feHoraCitAIsoOrNull(texto, BOGOTA)).toBeNull();
  });

  it('una hora normal no es una ficha', () => {
    expect(esFichaSinHora('2026/10/22 07:10')).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Fase 2. El hospital no guarda cupos: guarda BLOQUES de turno y su aplicación
// los divide. Si esta división no coincide con la suya, AgenIA ofrece horas
// que en el hospital no existen — que es exactamente lo que pasaba con la
// agenda hecha a mano.
// ══════════════════════════════════════════════════════════════════════════
describe('cuposDelTurno', () => {
  const TZ = 'America/Bogota';
  const turno = {
    fechaLocal: '2026-09-03',
    horaInicio: '07:00',
    horaFin: '12:00',
  };

  it('divide el bloque en cupos de la duración pedida', () => {
    const cupos = cuposDelTurno(turno, 20, TZ);

    expect(cupos).toHaveLength(15); // 5 horas / 20 min
    expect(cupos[0].feHoraCit).toBe('2026/09/03 07:00');
    expect(cupos[14].feHoraCit).toBe('2026/09/03 11:40');
  });

  it('cada cupo sale en UTC, que es como viaja el protocolo', () => {
    const [primero] = cuposDelTurno(turno, 20, TZ);

    // 07:00 en Bogotá son las 12:00 UTC.
    expect(primero.startTimeIso).toBe('2026-09-03T12:00:00.000Z');
    expect(primero.endTimeIso).toBe('2026-09-03T12:20:00.000Z');
  });

  it('un resto que no alcanza para una cita completa se descarta', () => {
    // 07:00–08:10 con citas de 30 min: caben dos, y sobran 10 minutos que no
    // son un cupo. Ofrecerlos haría llegar al paciente cuando el médico ya se
    // fue.
    const cupos = cuposDelTurno({ ...turno, horaFin: '08:10' }, 30, TZ);

    expect(cupos.map((c) => c.feHoraCit)).toEqual([
      '2026/09/03 07:00',
      '2026/09/03 07:30',
    ]);
  });

  it('un bloque más corto que la duración no produce ningún cupo', () => {
    expect(cuposDelTurno({ ...turno, horaFin: '07:15' }, 20, TZ)).toEqual([]);
  });

  it('el turno de la tarde también se parte bien', () => {
    const cupos = cuposDelTurno(
      { fechaLocal: '2026-09-04', horaInicio: '14:00', horaFin: '18:00' },
      20,
      TZ,
    );

    expect(cupos).toHaveLength(12);
    expect(cupos[11].feHoraCit).toBe('2026/09/04 17:40');
    // 17:40 en Bogotá son las 22:40 UTC del mismo día.
    expect(cupos[11].startTimeIso).toBe('2026-09-04T22:40:00.000Z');
  });

  it('una hora con formato raro falla en vez de inventar cupos', () => {
    expect(() =>
      cuposDelTurno({ ...turno, horaInicio: '7 am' }, 20, TZ),
    ).toThrow(/formato inesperado/);
  });

  it('una fecha con formato raro también', () => {
    expect(() =>
      cuposDelTurno({ ...turno, fechaLocal: '03/09/2026' }, 20, TZ),
    ).toThrow(/formato inesperado/);
  });

  it('una duración de cero no genera un bucle infinito: falla', () => {
    expect(() => cuposDelTurno(turno, 0, TZ)).toThrow(/Duración/);
  });
});

describe('duracionDeServicio', () => {
  const base = { duracionMinutos: 20 } as never;

  it('sin override, todo dura lo mismo', () => {
    expect(duracionDeServicio(base, 'SCITOD')).toBe(20);
  });

  it('un servicio puede durar distinto sin tocar código', () => {
    const conOverride = {
      duracionMinutos: 20,
      duracionPorServicio: { SCITOD: 30 },
    } as never;

    expect(duracionDeServicio(conOverride, 'SCITOD')).toBe(30);
    expect(duracionDeServicio(conOverride, 'S39141-1')).toBe(20);
  });

  it('sin servicio, la duración general', () => {
    expect(duracionDeServicio(base)).toBe(20);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 🚨 Esto rompía producción y no se veía. El driver escribía el nombre
// COMPLETO en `NO_NOMB_PAC`, que en el hospital es varchar(20) y solo guarda
// el PRIMER NOMBRE: cualquier nombre de más de 20 caracteres —o sea, casi
// todos— habría reventado el INSERT con el error 8152 de SQL Server, y el
// paciente no se habría podido dar de alta. No falló localmente porque el mock
// declaraba varchar(60). El mapeo de Fase 0 ya decía "(primer nombre)".
// ══════════════════════════════════════════════════════════════════════════
describe('partirNombre', () => {
  it('cuatro palabras: dos nombres y dos apellidos', () => {
    expect(partirNombre('JORGE ANDRES TABORDA RUIZ')).toEqual({
      primerNombre: 'JORGE',
      segundoNombre: 'ANDRES',
      primerApellido: 'TABORDA',
      segundoApellido: 'RUIZ',
    });
  });

  it('tres palabras: un nombre y los DOS apellidos', () => {
    // Ambiguo de verdad ("JUAN CARLOS PEREZ" también existe), pero en Colombia
    // los dos apellidos son el identificador legal: quien acorta suelta el
    // segundo nombre, no un apellido.
    expect(partirNombre('CARLOS ROMERO RENDON')).toEqual({
      primerNombre: 'CARLOS',
      segundoNombre: null,
      primerApellido: 'ROMERO',
      segundoApellido: 'RENDON',
    });
  });

  it('dos palabras: nombre y primer apellido', () => {
    expect(partirNombre('CARLOS ROMERO')).toEqual({
      primerNombre: 'CARLOS',
      segundoNombre: null,
      primerApellido: 'ROMERO',
      segundoApellido: null,
    });
  });

  it('una sola palabra: es el 98% de las historias viejas del hospital', () => {
    expect(partirNombre('CARLOS')).toEqual({
      primerNombre: 'CARLOS',
      segundoNombre: null,
      primerApellido: null,
      segundoApellido: null,
    });
  });

  it('lo que sobra se pega al segundo apellido', () => {
    // Los apellidos compuestos ("DE LA CRUZ") son más frecuentes que los
    // nombres de tres palabras.
    expect(partirNombre('ANA MARIA DE LA CRUZ')).toEqual({
      primerNombre: 'ANA',
      segundoNombre: 'MARIA',
      primerApellido: 'DE',
      segundoApellido: 'LA CRUZ',
    });
  });

  it('cada parte se recorta al ancho REAL de su columna', () => {
    // Es lo que evita el error 8152: la base rechaza, no trunca.
    const r = partirNombre(`${'N'.repeat(40)} ${'A'.repeat(40)}`);

    expect(r.primerNombre).toHaveLength(20); // NO_NOMB_PAC varchar(20)
    expect(r.primerApellido).toHaveLength(30); // DE_PRAP_PAC varchar(30)
  });

  it('tolera espacios de más, que es como llega de WhatsApp', () => {
    expect(partirNombre('  JORGE   ANDRES  TABORDA RUIZ ').segundoNombre).toBe(
      'ANDRES',
    );
  });

  it('sin nombre NO inventa uno: NO_NOMB_PAC es NOT NULL', () => {
    expect(() => partirNombre(undefined)).toThrow(MappingIncompletoError);
    expect(() => partirNombre('   ')).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// El camino bueno: el chatbot pregunta nombres y apellidos en dos pasos, así
// que la frontera —lo único imposible de deducir— la pone el paciente.
// `partirNombre` (la heurística) queda solo para los pacientes anteriores al
// cambio y para los que no entran por WhatsApp.
// ══════════════════════════════════════════════════════════════════════════
describe('partirNombreDado', () => {
  it('reparte sin adivinar lo que el paciente ya separó', () => {
    expect(partirNombreDado('JUAN CARLOS', 'PEREZ GOMEZ')).toEqual({
      primerNombre: 'JUAN',
      segundoNombre: 'CARLOS',
      primerApellido: 'PEREZ',
      segundoApellido: 'GOMEZ',
    });
  });

  it('resuelve el caso que la heurística no podía', () => {
    // "JUAN CARLOS PEREZ" en una sola cadena es ambiguo. Partido, no lo es.
    expect(partirNombreDado('JUAN CARLOS', 'PEREZ')).toEqual({
      primerNombre: 'JUAN',
      segundoNombre: 'CARLOS',
      primerApellido: 'PEREZ',
      segundoApellido: null,
    });
    expect(partirNombreDado('JUAN', 'PEREZ GOMEZ')).toEqual({
      primerNombre: 'JUAN',
      segundoNombre: null,
      primerApellido: 'PEREZ',
      segundoApellido: 'GOMEZ',
    });
  });

  it('un solo nombre y un solo apellido', () => {
    expect(partirNombreDado('ANA', 'RIOS')).toEqual({
      primerNombre: 'ANA',
      segundoNombre: null,
      primerApellido: 'RIOS',
      segundoApellido: null,
    });
  });

  it('un apellido compuesto no se pierde', () => {
    expect(partirNombreDado('ANA', 'DE LA CRUZ').segundoApellido).toBe(
      'LA CRUZ',
    );
  });

  it('un tercer nombre tampoco se tira', () => {
    expect(partirNombreDado('MARIA DEL CARMEN', 'GOMEZ').segundoNombre).toBe(
      'DEL CARMEN',
    );
  });

  it('sin apellidos sigue siendo válido: hay pacientes así', () => {
    expect(partirNombreDado('CARLOS', undefined)).toEqual({
      primerNombre: 'CARLOS',
      segundoNombre: null,
      primerApellido: null,
      segundoApellido: null,
    });
  });

  it('recorta a los anchos reales de cada columna', () => {
    const r = partirNombreDado('N'.repeat(40), 'A'.repeat(40));

    expect(r.primerNombre).toHaveLength(20);
    expect(r.primerApellido).toHaveLength(30);
  });

  it('sin nombres NO inventa: NO_NOMB_PAC es NOT NULL', () => {
    expect(() => partirNombreDado('', 'PEREZ')).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// `FE_FECH_CIT` es una fecha SIN ZONA. Un `Date` de JS es un instante, y
// `mssql` lo serializa en UTC: mandar uno le pegaba cinco horas a la fecha
// del hospital, y el resultado dependía de la zona del PROCESO — el mismo
// código escribía distinto en la VM que en un contenedor sin TZ.
// ══════════════════════════════════════════════════════════════════════════
describe('fechaLiteralSql', () => {
  it('devuelve el literal YYYYMMDD que SQL Server lee igual siempre', () => {
    expect(fechaLiteralSql('2026-09-02')).toBe('20260902');
  });

  it('el resultado NO depende de la zona del proceso', () => {
    // La prueba de que el defecto quedó cerrado: es una transformación de
    // texto, así que no hay reloj ni zona de por medio.
    const tz = process.env.TZ;
    try {
      process.env.TZ = 'Asia/Tokyo';
      const enTokio = fechaLiteralSql('2026-09-02');
      process.env.TZ = 'UTC';
      const enUtc = fechaLiteralSql('2026-09-02');
      expect(enTokio).toBe('20260902');
      expect(enUtc).toBe('20260902');
    } finally {
      process.env.TZ = tz;
    }
  });

  it('una fecha con formato inesperado falla en vez de escribir basura', () => {
    expect(() => fechaLiteralSql('02/09/2026')).toThrow(MappingIncompletoError);
    expect(() => fechaLiteralSql('')).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// `FE_SOLI_CIT` llevaba `GETDATE()` —la fecha de creación— donde el hospital
// escribe la fecha y hora SOLICITADA de la cita. Se descubrió leyendo el
// INSERT literal que `AUDITOR.AudDesc` guarda de la app nativa (2026-09-10):
// coincide con `FE_HORA_CIT` en 29 de 30 citas, y en la que difiere el
// paciente pidió las 13:20 y le dieron las 12:30. Falseaba en silencio los
// tres reportes de oportunidad del hospital. Ver MAPEO_HIS.md §2.8.
// ══════════════════════════════════════════════════════════════════════════
describe('fechaHoraLiteralSql', () => {
  const BOGOTA = 'America/Bogota';

  it('convierte el FE_HORA_CIT del hospital en un literal ISO 8601', () => {
    expect(fechaHoraLiteralSql('2026/09/12 09:20')).toBe('2026-09-12T09:20:00');
  });

  it('usa la T de ISO 8601 y no un espacio', () => {
    // Con espacio, `YYYY-MM-DD HH:MM` SÍ depende del DATEFORMAT de la sesión
    // para una columna `datetime`; con la T es invariante. Un espacio aquí
    // convertiría el 12 de septiembre en el 9 de diciembre bajo `SET
    // DATEFORMAT mdy`, sin dar error.
    const out = fechaHoraLiteralSql('2026/09/12 09:20');
    expect(out).toContain('T');
    expect(out).not.toContain(' ');
  });

  it('acepta exactamente lo que produce formatFeHoraCit', () => {
    // El acoplamiento es a propósito: si `formatFeHoraCit` cambia de formato,
    // esta prueba se cae en vez de escribirle basura al hospital.
    const feHora = formatFeHoraCit('2026-09-03T12:20:00.000Z', BOGOTA);
    expect(() => fechaHoraLiteralSql(feHora)).not.toThrow();
    expect(fechaHoraLiteralSql(feHora)).toBe('2026-09-03T07:20:00');
  });

  it('el resultado NO depende de la zona del proceso', () => {
    const tz = process.env.TZ;
    try {
      process.env.TZ = 'Asia/Tokyo';
      const enTokio = fechaHoraLiteralSql('2026/09/12 09:20');
      process.env.TZ = 'UTC';
      const enUtc = fechaHoraLiteralSql('2026/09/12 09:20');
      expect(enTokio).toBe('2026-09-12T09:20:00');
      expect(enUtc).toBe('2026-09-12T09:20:00');
    } finally {
      process.env.TZ = tz;
    }
  });

  it('un formato inesperado falla en vez de escribir basura', () => {
    // Con guiones (el formato que el hospital NUNCA usa en FE_HORA_CIT):
    expect(() => fechaHoraLiteralSql('2026-09-12 09:20')).toThrow(
      MappingIncompletoError,
    );
    // Sin hora:
    expect(() => fechaHoraLiteralSql('2026/09/12')).toThrow(
      MappingIncompletoError,
    );
    // Con segundos (la app escribe 16 caracteres exactos):
    expect(() => fechaHoraLiteralSql('2026/09/12 09:20:00')).toThrow(
      MappingIncompletoError,
    );
    expect(() => fechaHoraLiteralSql('')).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// El protocolo canónico viaja en el vocabulario de AgenIA, igual que las horas
// viajan en UTC. El driver mandaba `String(fila.e)` — el código crudo del
// hospital — contra un enum de Prisma que solo entiende PENDING/ATTENDED/
// NO_SHOW. Ni siquiera llegaba a escribirse: el evento moría antes.
// ══════════════════════════════════════════════════════════════════════════
describe('desenlaceDeAtencion', () => {
  it('el estado 1 es una cita atendida', () => {
    expect(desenlaceDeAtencion(1)).toBe('ATTENDED');
  });

  it('el estado 0 no es un desenlace: la cita sigue vigente', () => {
    expect(desenlaceDeAtencion(0)).toBeNull();
  });

  // ⚠️ Estas dos afirmaban lo CONTRARIO hasta el 2026-09-07, y la creencia que
  // codificaban («el 2 no se sabe qué es» y «el no-show es una cancelación con
  // motivo NA») resultó falsa al medirla contra ESEHSVP. Se dejan invertidas y
  // con su motivo, para que nadie las vuelva a dar la vuelta sin datos nuevos.
  it('el estado 2 es una inasistencia', () => {
    expect(desenlaceDeAtencion(2)).toBe('NO_SHOW');
  });

  it('el no-show NO es una cancelación con motivo NA: ese motivo casi no se usa', () => {
    // Lo que sostenía la lectura vieja era que el no-show pasaba por
    // CITAS_ANULADAS con motivo 'NA'. Medido: `NA` se usa CUATRO veces al año,
    // mientras el estado 2 recibe ~16.800 filas anuales. Si el no-show viviera
    // allí, el hospital tendría cuatro inasistencias al año.
    expect(desenlaceDeAtencion(2)).toBe('NO_SHOW');
  });

  it('un estado que el fabricante añada NO se adivina', () => {
    // El catálogo del producto es 0/1/2/3 (el informe PA_PLANO_0256 filtra
    // `<> 3`). El 3 no existe en esta base, y cualquier valor nuevo tiene que
    // callar en vez de inventar: escribirle mal la asistencia a un paciente
    // sigue siendo peor que no escribirla.
    for (const estado of [3, 4, 9, 255]) {
      expect(desenlaceDeAtencion(estado)).toBeNull();
    }
  });
});

// ══════════════════════════════════════════════════════════════════════════
// El borde superior exclusivo. Existe para poder filtrar SIN envolver la
// columna en CONVERT — envolverla impedía usar el índice que el hospital tiene
// sobre FE_FECH_CIT, sobre una tabla de 1.084.093 filas / 855 MB.
// ══════════════════════════════════════════════════════════════════════════
describe('diaSiguienteLiteralSql', () => {
  it('devuelve el día siguiente como literal YYYYMMDD', () => {
    expect(diaSiguienteLiteralSql('2026-09-02')).toBe('20260903');
  });

  it('cruza el fin de mes', () => {
    expect(diaSiguienteLiteralSql('2026-09-30')).toBe('20261001');
  });

  it('cruza el fin de año', () => {
    expect(diaSiguienteLiteralSql('2026-12-31')).toBe('20270101');
  });

  it('respeta los años bisiestos', () => {
    expect(diaSiguienteLiteralSql('2028-02-28')).toBe('20280229');
    expect(diaSiguienteLiteralSql('2028-02-29')).toBe('20280301');
    expect(diaSiguienteLiteralSql('2027-02-28')).toBe('20270301');
  });

  it('no depende de la zona del proceso', () => {
    // La suma se hace en UTC a propósito: aquí una fecha es un día del
    // calendario, no un instante.
    const tz = process.env.TZ;
    try {
      process.env.TZ = 'Asia/Tokyo';
      expect(diaSiguienteLiteralSql('2026-09-30')).toBe('20261001');
      process.env.TZ = 'Pacific/Honolulu';
      expect(diaSiguienteLiteralSql('2026-09-30')).toBe('20261001');
    } finally {
      process.env.TZ = tz;
    }
  });

  it('una fecha mal formada falla en vez de producir un borde silencioso', () => {
    expect(() => diaSiguienteLiteralSql('30/09/2026')).toThrow(
      MappingIncompletoError,
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════
// LA TABLA DE FACTURACIÓN REAL, no una copia de laboratorio.
//
// Este bloque no usa el `MAPPING` de arriba: carga el `mapping.json` que se
// aplica de verdad a `HospitalMirrorConfig.mappingJson`. Si alguien lo edita
// mal, falla aquí y no en la factura del hospital.
//
// Y fija el resultado por NOMBRE DE EPS, no por NIT, a propósito. El NIT es
// una representación y ya estuvo mal una vez: hasta el 2026-09-02, AgenIA
// tenía Nueva EPS con el NIT de Sura y viceversa, y este archivo repetía el
// mismo cruce — los dos errores se cancelaban y el convenio salía correcto
// por accidente. Un test escrito sobre NITs no habría notado nada, ni al
// estar mal ni al arreglarse. Uno escrito sobre "qué se le factura a un
// paciente de Nueva EPS subsidiado" sí.
//
// Cuotas medidas en 90 días de citas reales del hospital (sección D de
// sql/PENDIENTE_CORRER_EN_HOSPITAL.sql, 2026-09-02).
// ══════════════════════════════════════════════════════════════════════════
describe('convenios — la tabla que se aplica en producción', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping;

  /** NIT reales: los del hospital, que son los públicos. */
  const NIT = {
    'Nueva EPS': '900156264',
    Sura: '800088702',
    'Salud Total': '800130907',
  } as const;
  const SERVICIO_PYP = 'I890301AG';
  const SERVICIO_NORMAL = 'S39141-1';

  // ── Las combinaciones que el HOSPITAL confirmó por escrito (2026-09-04) ──
  //
  // Hasta esa fecha esta tabla fijaba lo MEDIDO por nosotros en la sección D.
  // Seis de las siete salieron exactas. La séptima —Nueva EPS contributivo—
  // estaba mal y tiene su propio test abajo: ya no es un valor, es un hueco.
  it.each([
    [
      'Nueva EPS',
      'SUBSIDIADO',
      SERVICIO_NORMAL,
      283,
      'NUEVASUBSID',
      'morbilidad',
    ],
    [
      'Nueva EPS',
      'SUBSIDIADO',
      SERVICIO_PYP,
      489,
      'PYPSUBS',
      'promoción y prevención',
    ],
    ['Sura', 'SUBSIDIADO', SERVICIO_NORMAL, 467, 'SUBS', 'confirmado'],
    ['Sura', 'SUBSIDIADO', SERVICIO_PYP, 467, 'SUBS', 'sin PyP propio'],
    [
      'Sura',
      'CONTRIBUTIVO',
      SERVICIO_NORMAL,
      473,
      'CONTRIBUTIVO',
      'confirmado',
    ],
    [
      'Sura',
      'CONTRIBUTIVO',
      SERVICIO_PYP,
      473,
      'CONTRIBUTIVO',
      'sin PyP propio',
    ],
    [
      'Salud Total',
      'SUBSIDIADO',
      SERVICIO_NORMAL,
      475,
      'STOTALSUBS',
      'confirmado',
    ],
    [
      'Salud Total',
      'CONTRIBUTIVO',
      SERVICIO_NORMAL,
      476,
      'STCONTRIB',
      'confirmado',
    ],
  ])(
    '%s · %s · %s → convenio %i (%s — %s)',
    (eps, regimen, servicio, esperado) => {
      expect(
        resolveConvenio(REAL, {
          epsNit: NIT[eps as keyof typeof NIT],
          patientRegime: regimen,
          serviceExternalKey: servicio,
        }),
      ).toBe(esperado);
    },
  );

  it('sin EPS se factura como particular (26 PARTICULARES)', () => {
    expect(resolveConvenio(REAL, {})).toBe(26);
  });

  // ── El error que la medición no pudo ver, y el hospital sí ────────────────
  //
  // Durante dos días el mapa dijo `900156264|CONTRIBUTIVO = 473` porque la
  // sección D lo midió así sobre 2.406 citas. El hospital lo desmintió el
  // 2026-09-04: «el convenio 473 no pertenece a Nueva Eps, pertenece a Eps
  // Suramericana Contributivo». La medición estaba contaminada por el fan-out
  // de R_PAC_EPS — un paciente con varias afiliaciones cuenta su cita bajo
  // todas —, la misma tabla que ya había invalidado la consulta G.1.
  //
  // Este test fija el hueco. Sin él, cualquiera que "complete" la tabla por
  // simetría volvería a meter el 473 y facturaría pacientes de Nueva EPS a un
  // contrato de Sura, en silencio y sin un solo error en el log.
  it.each([[SERVICIO_NORMAL], [SERVICIO_PYP]])(
    '🚨 Nueva EPS contributivo (%s) NO tiene convenio: se niega en vez de facturar al de Sura',
    (servicio) => {
      expect(() =>
        resolveConvenio(REAL, {
          epsNit: NIT['Nueva EPS'],
          patientRegime: 'CONTRIBUTIVO',
          serviceExternalKey: servicio,
        }),
      ).toThrow(MappingIncompletoError);
    },
  );

  it('🔒 el 473 es de Sura y de nadie más', () => {
    const deSura = Object.entries(REAL.convenios)
      .filter(([, v]) => v === 473)
      .map(([k]) => k.split('|')[0]);
    expect([...new Set(deSura)]).toEqual([NIT.Sura]);
  });

  it('🔒 la clave de PyP lleva el régimen: la vieja se lo saltaba', () => {
    const claves = Object.keys(REAL.convenios);
    expect(claves).toContain('900156264|SUBSIDIADO|PYP');
    expect(
      claves.some((k) => k.endsWith('|PYP') && k.split('|').length === 2),
    ).toBe(false);
  });

  it('🚨 ninguna EPS se factura al contrato de otra, en ninguna combinación', () => {
    // Los contratos, ya con la corrección del hospital (2026-09-04): el 473
    // NO es un genérico compartido, es de Sura. Esta prueba recorre TODAS las
    // combinaciones vivas y comprueba que ningún convenio se cruza de dueño.
    const DUEÑO: Record<number, string> = {
      283: NIT['Nueva EPS'],
      489: NIT['Nueva EPS'],
      467: NIT.Sura,
      473: NIT.Sura,
      535: NIT.Sura,
      97: NIT.Sura,
      475: NIT['Salud Total'],
      476: NIT['Salud Total'],
      538: NIT['Salud Total'],
      96: NIT['Salud Total'],
    };

    for (const nit of Object.values(NIT)) {
      for (const regimen of ['SUBSIDIADO', 'CONTRIBUTIVO']) {
        for (const servicio of [SERVICIO_NORMAL, SERVICIO_PYP, '890266ESP']) {
          let convenio: number;
          try {
            convenio = resolveConvenio(REAL, {
              epsNit: nit,
              patientRegime: regimen,
              serviceExternalKey: servicio,
            });
          } catch {
            continue; // Sin convenio homologado no hay dueño que cruzar.
          }
          expect(DUEÑO[convenio]).toBe(nit);
        }
      }
    }
  });

  it('una EPS que no esté en la tabla falla cerrado, nunca factura al azar', () => {
    expect(() =>
      resolveConvenio(REAL, {
        epsNit: '999999999',
        patientRegime: 'SUBSIDIADO',
      }),
    ).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// LAS ESPECIALIDADES DEL mapping.json REAL — invariantes, no valores sueltos.
//
// Fijar servicio por servicio no habría servido de nada: el hueco que apareció
// el 2026-09-03 eran cinco servicios que NADIE había escrito, y un test que
// enumera lo que hay no puede echar en falta lo que no está. Lo que sí lo
// detecta es una invariante sobre la FORMA del mapa.
//
// La invariante sale de la codificación CUPS nacional: `8902xx` es la consulta
// de primera vez y `8903xx` la de control DEL MISMO procedimiento. Cambia el
// momento, no la especialidad. Igual el sufijo local ESP/SUR. Así que si un
// código está mapeado, su pareja tiene que estarlo y con el mismo valor.
// ══════════════════════════════════════════════════════════════════════════
describe('especialidades — el mapa que se aplica en producción', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping & { _especialidades: Record<string, string> };

  const ESP = REAL.especialidadPorServicio;

  /** `890266ESP` → `{ raiz: '89066', momento: '2', resto: 'ESP' }`. */
  const partirCups = (codigo: string) => {
    const m = /^(890)([23])(\d{2})(.*)$/.exec(codigo);
    return m ? { raiz: `${m[1]}${m[3]}`, momento: m[2], resto: m[4] } : null;
  };

  it('🚨 no se declara especialidadPorDefecto: un hueco tiene que gritar', () => {
    // Con default, un servicio sin homologar entra al HIS como '000' MEDICINA
    // GENERAL y nadie se entera. Ver la nota en AnsermaMapping.
    expect(REAL.especialidadPorDefecto).toBeUndefined();
    expect(() => resolveEspecialidad(REAL, '890350SUR-QUE-NO-EXISTE')).toThrow(
      MappingIncompletoError,
    );
  });

  it('🔒 primera vez y control comparten especialidad (par CUPS 8902xx/8903xx)', () => {
    const desparejados: string[] = [];

    for (const [codigo, especialidad] of Object.entries(ESP)) {
      const p = partirCups(codigo);
      if (!p) continue;

      const otro = p.momento === '2' ? '3' : '2';
      const pareja = `890${otro}${p.raiz.slice(3)}${p.resto}`;
      if (!(pareja in ESP)) continue; // la mitad que no existe no es un fallo

      if (ESP[pareja] !== especialidad) {
        desparejados.push(
          `${codigo}=${especialidad} vs ${pareja}=${ESP[pareja]}`,
        );
      }
    }

    expect(desparejados).toEqual([]);
  });

  it('🔒 el sufijo ESP/SUR tampoco cambia la especialidad', () => {
    const desparejados: string[] = [];

    for (const [codigo, especialidad] of Object.entries(ESP)) {
      if (!/(ESP|SUR)$/.test(codigo)) continue;
      const hermano = codigo.endsWith('ESP')
        ? `${codigo.slice(0, -3)}SUR`
        : `${codigo.slice(0, -3)}ESP`;
      if (!(hermano in ESP)) continue;

      if (ESP[hermano] !== especialidad) {
        desparejados.push(
          `${codigo}=${especialidad} vs ${hermano}=${ESP[hermano]}`,
        );
      }
    }

    expect(desparejados).toEqual([]);
  });

  // Las dos invariantes de arriba comparan valores, así que solo ven un par
  // MAL emparejado — no un par al que le falta una mitad, que es exactamente
  // lo que pasó con 890350SUR. Esta lo cubre: si un código CUPS está mapeado y
  // su pareja no, hay que decirlo aquí y explicar por qué. Un hueco nuevo
  // rompe el test en vez de esperar a la primera cita.
  it('🔒 un CUPS sin su pareja tiene que estar declarado, no ser un olvido', () => {
    // Los de PyDT no tienen mitad de control con el MISMO sufijo: el hospital
    // la codifica con prefijo `I` (I890301AG, I890301G, I890301RN, I890305PL,
    // I890305AG). Confirmado con datos: la sección G.4 listó los 54 servicios
    // con citas en 90 días y ninguno es `890301AA`, `890305PI` ni similar.
    const SINGLETONES_CONOCIDOS = new Set([
      '890201-CI', // PyDT crecimiento infantil
      '890201AD', // PyDT adulto
      '890201AV', // PyDT adulto y vejez
      '890201PI', // PyDT primera infancia
      '890208Ges', // PyDT gestante (psicología)
      '890201AA', // PyDT adolescente
      '890201AJ', // PyDT joven
      '890201CP', // PyDT preconcepcional
      '890201INF', // PyDT infancia
      '890205AA', // PyDT adolescente, enfermería
      '890205PI', // PyDT primera infancia, enfermería
      '890205-LM', // PyDT lactancia materna, enfermería
      '890205CAM', // PyDT tamizaje de mama, enfermería
    ]);

    const huerfanos: string[] = [];
    for (const codigo of Object.keys(ESP)) {
      const p = partirCups(codigo);
      if (!p || SINGLETONES_CONOCIDOS.has(codigo)) continue;

      const otro = p.momento === '2' ? '3' : '2';
      const pareja = `890${otro}${p.raiz.slice(3)}${p.resto}`;
      if (!(pareja in ESP)) huerfanos.push(`${codigo} → falta ${pareja}`);
    }

    expect(huerfanos).toEqual([]);
  });

  it('los cinco que faltaban están, y con la especialidad de su pareja', () => {
    // Los destapó la sección G: tienen citas reales pero quedaron fuera de la
    // generación del bloque 31d, que filtraba a médicos con turnos futuros.
    expect(resolveEspecialidad(REAL, '890242ESP')).toBe('200'); // dermatología
    expect(resolveEspecialidad(REAL, '890342ESP')).toBe('200'); // …su control
    expect(resolveEspecialidad(REAL, '890342SUR')).toBe('200');
    expect(resolveEspecialidad(REAL, '890350ESP')).toBe('341'); // ginecología
    expect(resolveEspecialidad(REAL, '890350SUR')).toBe('341');
  });

  it('🔒 todo servicio de PyP tiene especialidad: es el que decide el convenio', () => {
    // Un servicio de PyP sin especialidad es doblemente malo — factura al
    // convenio de PyP y se etiqueta con la especialidad equivocada.
    const sinEspecialidad = REAL.serviciosPyp.filter((s) => !(s in ESP));
    expect(sinEspecialidad).toEqual([]);
  });

  it('🔒 ninguna especialidad apunta a un código que no existe en el catálogo', () => {
    const desconocidas = [...new Set(Object.values(ESP))].filter(
      (codigo) => !(codigo in REAL._especialidades),
    );
    expect(desconocidas).toEqual([]);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// EL CUARTO EJE DEL CONVENIO: facturación por EVENTO (sección G.2, 2026-09-03)
//
// La regla era EPS + régimen + PyP, y acertaba en atención primaria porque así
// se midió en la sección D. Pero un especialista de la MISMA EPS y el MISMO
// régimen factura a otro contrato:
//
//     Sura subsidiado + primaria      → 467 SUBS          (cápita)
//     Sura subsidiado + especialista  → 535 EVENSURASUB   (evento)
//
// 605 citas contra 4, en 90 días. Sin este eje, encender un especialista
// factura mal en el 99 % de los casos — y en silencio, porque el 467 es un
// convenio perfectamente válido de la EPS correcta.
// ══════════════════════════════════════════════════════════════════════════
// 💳 2026-11-17: el 3-nov una cita del hospital (sin EPS en AgenIA) cambiada de
// fecha por el chat quedó en el 26 (PARTICULARES).
describe('convenioAlReagendar', () => {
  const sura = '800088702';

  it('sin EPS en AgenIA conserva el convenio de la cita que se mueve', () => {
    expect(convenioAlReagendar(MAPPING, {}, 467)).toBe(467);
  });

  it('con EPS en AgenIA lo calcula como cualquier alta, aunque la anterior tuviera otro', () => {
    expect(
      convenioAlReagendar(
        MAPPING,
        { epsNit: sura, patientRegime: 'CONTRIBUTIVO' },
        467,
      ),
    ).toBe(473);
  });

  it.each([null, undefined, 0])(
    'sin EPS y sin convenio anterior útil (%p): particular, como siempre',
    (anterior) => {
      expect(convenioAlReagendar(MAPPING, {}, anterior)).toBe(26);
    },
  );

  it('con EPS sin régimen sigue negándose: no adivina el convenio', () => {
    expect(() => convenioAlReagendar(MAPPING, { epsNit: sura }, 467)).toThrow(
      MappingIncompletoError,
    );
  });
});

describe('resolveConvenio — facturación por evento', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping;

  const SURA = '800088702';
  const NUEVA = '900156264';

  it.each([
    ['SUBSIDIADO', '890266ESP', 535, 'EVENSURASUB', 605],
    ['CONTRIBUTIVO', '890266ESP', 97, 'EVENSURACON', 318],
    ['SUBSIDIADO', '890350SUR', 535, 'EVENSURASUB', 605],
    ['CONTRIBUTIVO', '890384ESP', 97, 'EVENSURACON', 318],
  ])(
    'Sura %s con el especialista %s → convenio %i (%s, %i citas reales)',
    (regimen, servicio, esperado) => {
      expect(
        resolveConvenio(REAL, {
          epsNit: SURA,
          patientRegime: regimen,
          serviceExternalKey: servicio,
        }),
      ).toBe(esperado);
    },
  );

  it('🚨 el especialista NO se repliega al convenio de cápita de su régimen', () => {
    const capita = resolveConvenio(REAL, {
      epsNit: SURA,
      patientRegime: 'SUBSIDIADO',
      serviceExternalKey: 'S39141-1', // primaria
    });
    const evento = resolveConvenio(REAL, {
      epsNit: SURA,
      patientRegime: 'SUBSIDIADO',
      serviceExternalKey: '890266ESP', // especialista
    });

    expect(capita).toBe(467);
    expect(evento).toBe(535);
    expect(evento).not.toBe(capita);
  });

  it('🚨 una EPS sin convenio de evento LANZA en vez de facturar a cápita', () => {
    // Nueva EPS no tiene clave |EVENTO todavía: falta medirla (G.5). Antes de
    // este eje habría devuelto 283 NUEVASUBSID tan tranquila.
    expect(() =>
      resolveConvenio(REAL, {
        epsNit: NUEVA,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890266ESP',
      }),
    ).toThrow(MappingIncompletoError);
  });

  it('el error dice qué clave falta, para poder añadirla sin adivinar', () => {
    expect(() =>
      resolveConvenio(REAL, {
        epsNit: NUEVA,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890266ESP',
      }),
    ).toThrow(/900156264\|SUBSIDIADO\|EVENTO/);
  });

  it('sin EPS sigue mandando el pago directo, aunque sea un especialista', () => {
    expect(resolveConvenio(REAL, { serviceExternalKey: '890266ESP' })).toBe(
      REAL.convenioParticular,
    );
  });

  it('🔒 ningún servicio es a la vez de PyP y de evento (las reglas chocarían)', () => {
    const ambos = (REAL.serviciosEvento ?? []).filter((s) =>
      REAL.serviciosPyp.includes(s),
    );
    expect(ambos).toEqual([]);
  });

  it('🔒 todo servicio de evento tiene especialidad homologada', () => {
    const sinEsp = (REAL.serviciosEvento ?? []).filter(
      (s) => !(s in REAL.especialidadPorServicio),
    );
    expect(sinEsp).toEqual([]);
  });

  it('🔒 las claves |EVENTO son de EPS que existen en la tabla de convenios', () => {
    // Una clave |EVENTO de una EPS sin convenio de cápita sería un mapeo a
    // medias: el especialista funcionaría y la primaria no.
    const huerfanas = Object.keys(REAL.convenios)
      .filter((k) => k.endsWith('|EVENTO'))
      .filter((k) => !(k.replace('|EVENTO', '') in REAL.convenios));
    expect(huerfanas).toEqual([]);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// SALUD TOTAL — la EPS que era un tercio del hospital y no estaba (G.5)
//
// No apareció en la sección D porque D midió sobre `R_PAC_EPS` y se centró en
// las dos EPS que AgenIA ya conocía. G.5, leyendo el convenio de cada cita,
// la puso en 10.137 citas en 90 días: más que Nueva EPS (5.457) y del orden de
// Sura (11.933).
// ══════════════════════════════════════════════════════════════════════════
describe('convenios — Salud Total (NIT 800130907)', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping;

  const ST = '800130907';

  it.each([
    ['SUBSIDIADO', 'S39141-1', 475, 'STOTALSUBS', 5267],
    ['CONTRIBUTIVO', 'S39141-1', 476, 'STCONTRIB', 929],
    ['SUBSIDIADO', '890266ESP', 538, 'EVENTOSTOTALSU', 703],
    ['CONTRIBUTIVO', '890266ESP', 96, 'EVENTOSTOTALCO', 171],
  ])(
    'Salud Total %s · %s → convenio %i (%s, %i citas reales)',
    (regimen, servicio, esperado) => {
      expect(
        resolveConvenio(REAL, {
          epsNit: ST,
          patientRegime: regimen,
          serviceExternalKey: servicio,
        }),
      ).toBe(esperado);
    },
  );

  it('su PyP se repliega al convenio del régimen, como el de Sura', () => {
    // G.5: Salud Total no tiene convenio propio de PyP — 475 cubre primaria y
    // PyP (5.267 y 2.690 citas), igual que hace Sura con el 467.
    expect(
      resolveConvenio(REAL, {
        epsNit: ST,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890201-CI', // PyP
      }),
    ).toBe(475);
  });

  it('🚦 Nueva EPS NO tiene convenio de evento: su especialista LANZA', () => {
    // G.5 midió 90 días: las 34 citas de especialista de Nueva EPS se reparten
    // entre 489 PYPSUBS (27) y 283 (7). Un convenio de PyP para una consulta
    // de especialista es raro y 34 citas no deciden nada — así que no se
    // homologa y la cita falla a la vista de todos.
    expect(() =>
      resolveConvenio(REAL, {
        epsNit: '900156264',
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890266ESP',
      }),
    ).toThrow(MappingIncompletoError);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// LOS NUEVE SERVICIOS DE CURSO DE VIDA (G.4)
//
// Tenían el defecto por partida DOBLE: ni especialidad ni marca de PyP. Sin
// especialidad habrían entrado como MEDICINA GENERAL; sin la marca de PyP,
// facturados al convenio general en vez de al de promoción y prevención.
// ══════════════════════════════════════════════════════════════════════════
describe('servicios de curso de vida — los nueve que faltaban', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping;

  const NUEVE: [string, string][] = [
    ['890201AA', '328'],
    ['890201AJ', '328'],
    ['890201CP', '328'],
    ['890201INF', '328'],
    ['890205AA', '060'],
    ['890205PI', '060'],
    ['890205-LM', '060'],
    ['890205CAM', '060'],
    ['I890305AG', '060'],
  ];

  it.each(NUEVE)('%s tiene especialidad %s', (servicio, esperada) => {
    expect(resolveEspecialidad(REAL, servicio)).toBe(esperada);
  });

  it.each(NUEVE)('%s está marcado como PyP', (servicio) => {
    expect(REAL.serviciosPyp).toContain(servicio);
  });

  it('🚨 y por tanto facturan al convenio de PyP, no al general', () => {
    // Nueva EPS subsidiado: PyP va al 489 PYPSUBS y lo normal al 283.
    // Sin la marca, estos nueve se habrían ido al 283.
    for (const [servicio] of NUEVE) {
      expect(
        resolveConvenio(REAL, {
          epsNit: '900156264',
          patientRegime: 'SUBSIDIADO',
          serviceExternalKey: servicio,
        }),
      ).toBe(489);
    }
  });

  it('🔒 TODA especialidad de la familia PyDT está marcada como PyP', () => {
    // La invariante que habría cazado los nueve. `_especialidades` nombra la
    // familia: 060 ENFERMERIA PYDT, 328 MEDICINA GENERAL PYDT, 572
    // ODONTOLOGIA PYDT, 591 PSICOLOGIA PYDT.
    const nombres = (
      REAL as unknown as { _especialidades: Record<string, string> }
    )._especialidades;
    const familiaPyp = new Set(
      Object.entries(nombres)
        .filter(([, n]) => /PYDT|PYP/i.test(n))
        .map(([codigo]) => codigo),
    );

    const sinMarcar = Object.entries(REAL.especialidadPorServicio)
      .filter(
        ([s, cod]) => familiaPyp.has(cod) && !REAL.serviciosPyp.includes(s),
      )
      .map(([s]) => s);

    expect(sinMarcar).toEqual([]);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// G.6 — la modalidad medida servicio por servicio, sin patrones.
//
// G.5 agrupó con `8902%`/`8903%` y ese patrón no distingue a un especialista
// de nutrición. G.6 midió, para cada servicio, qué proporción de sus citas fue
// a un convenio `EVEN*`. El resultado no tiene zona gris: 32 servicios por
// debajo del 0,6 % y 16 por encima del 90 %.
// ══════════════════════════════════════════════════════════════════════════
describe('modalidad de facturación — medida servicio por servicio (G.6)', () => {
  const REAL = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../../../docs/drivers/cnt-sanvicente-anserma/mapping.json',
      ),
      'utf8',
    ),
  ) as AnsermaMapping;

  const SURA = '800088702';
  const evento = new Set(REAL.serviciosEvento ?? []);

  // Los 32 que G.6 midió por debajo del 0,6 % de evento. Incluye TODO lo que
  // toca el piloto de los cuatro verdes.
  it.each([
    ['S39141-1', 7014, 'control hipertensos — médicos 76 y 077'],
    ['S39141', 5637, 'medicina general'],
    ['890201-CI', 2531, 'PyDT — enfermera 91-1'],
    ['I890305PL', 1114, 'planificación familiar — enfermera 91-2'],
    ['990203', 992, 'educación individual por odontología'],
    ['997301-1', 974, 'salud oral doble'],
    ['S35104', 769, 'psicoterapia'],
    ['I890301AG', 552, 'control a la gestante'],
  ])('%s (%i citas, %s) va por CÁPITA', (servicio) => {
    expect(evento.has(servicio)).toBe(false);
    expect(
      resolveConvenio(REAL, {
        epsNit: SURA,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: servicio,
      }),
    ).toBe(467); // el de cápita de Sura subsidiado
  });

  // 🚨 La corrección que trajo G.6: nutrición NO es cápita.
  it.each([
    ['890206', 370, 97.0],
    ['890306', 57, 98.2],
  ])('🚨 %s NUTRICIÓN (%i citas) va por EVENTO — %s %% medido', (servicio) => {
    expect(evento.has(servicio)).toBe(true);
    expect(
      resolveConvenio(REAL, {
        epsNit: SURA,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: servicio,
      }),
    ).toBe(535); // EVENSURASUB, no el 467 de cápita
  });

  it('🚨 890284ESP sale MIXTO en el agregado pero NO es ambiguo', () => {
    // Su 27 % de cápita son exactamente los pagadores SIN contrato de evento:
    // Nueva EPS (283, 7 citas) y el personal del propio hospital (232
    // PERSOCIAL, 6). La modalidad no es propiedad del SERVICIO sino del par
    // (servicio, EPS) — y la clave del mapeo ya es `nit|REGIMEN|EVENTO`, así
    // que el modelo lo refleja sin necesitar nada más.
    expect(
      resolveConvenio(REAL, {
        epsNit: SURA,
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890284ESP',
      }),
    ).toBe(535); // Sura tiene contrato de evento → lo usa

    expect(() =>
      resolveConvenio(REAL, {
        epsNit: '900156264', // Nueva EPS no lo tiene
        patientRegime: 'SUBSIDIADO',
        serviceExternalKey: '890284ESP',
      }),
    ).toThrow(MappingIncompletoError); // y falla a la vista de todos
  });

  it('🔒 los cuatro médicos del piloto solo usan servicios de cápita', () => {
    // 76 y 077 → S39141-1 · 91-1 → 890201-CI · 91-2 → I890305PL.
    // Si alguno pasara a evento, su convenio cambiaría y habría que medirlo
    // antes de encenderlo.
    for (const s of ['S39141-1', '890201-CI', 'I890305PL']) {
      expect(evento.has(s)).toBe(false);
    }
  });
});
