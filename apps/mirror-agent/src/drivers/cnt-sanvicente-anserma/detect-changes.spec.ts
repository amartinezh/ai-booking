import { CntSanVicenteAnsermaDriver } from './index';
import type { AnsermaMapping } from './mapping';

// ══════════════════════════════════════════════════════════════════════════
// `detectChanges` no tenía spec propio — el bug de colisión de `eventId` que
// arregla este archivo vivió sin cobertura directa hasta ahora (se descubrió
// analizando el código, no con un test rojo). Ver la nota grande sobre
// `eventId` en `eventoDeCita` (index.ts) para el porqué completo.
// ══════════════════════════════════════════════════════════════════════════

const MAPPING = {
  lugarAtencion: '01',
  centroCostos: '007',
  marcaOrigen: 'ASIGNADA POR WHATSAPP',
  motivoAnulacion: 'WB',
  sexo: { M: 1, F: 0 },
  convenios: {},
  convenioParticular: 26,
  serviciosPyp: [],
  especialidadPorServicio: {},
  especialidadPorDefecto: '000',
  duracionMinutos: 20,
  ventanaVigilanciaDias: 90,
} as AnsermaMapping;

/** Fila cruda tal como la devuelve la consulta SQL de `detectChanges`. */
function filaCita(over: Partial<Record<string, unknown>> = {}) {
  return {
    med: 'MDD2',
    hora: '2026/10/10 07:00',
    estado: 0,
    servicio: 'S39141',
    hist: '900010244',
    dura: 20,
    descripcion: null,
    fecha: '2026-10-10',
    elaborada: '2026-09-18 06:00:00.000',
    ...over,
  };
}

function conDriver(recordset: unknown[]) {
  const req: any = {
    input() {
      return req;
    },
    async query() {
      return { recordset };
    },
  };
  const driver = new CntSanVicenteAnsermaDriver();
  driver.useConnection({ request: () => req } as never, MAPPING);
  return driver;
}

// ⏰ Las citas de ejemplo son del 2026-10-10 y `detectChanges` solo mira las
// FUTURAS: con el reloj real, desde ese día estas pruebas dejaban de ver sus
// propias citas y fallaban solas. Se fija solo la FECHA (antes de las citas);
// los temporizadores siguen siendo los reales.
beforeEach(() => {
  jest.useFakeTimers({
    now: new Date('2026-10-01T12:00:00.000Z'),
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
      'queueMicrotask',
      'hrtime',
      'performance',
    ],
  });
});
afterEach(() => jest.useRealTimers());

describe('detectChanges — eventId no colisiona entre instancias distintas', () => {
  it('agendar dos veces el mismo cupo (con la cancelación detectada en medio) produce dos INSERT con eventId distinto', async () => {
    const driver = conDriver([]);

    // Primera lectura: no hay foto previa, no se emite nada, solo se
    // establece la línea base (comportamiento documentado en detectChanges).
    const base = await driver.detectChanges(null);
    expect(base.events).toHaveLength(0);

    // El cupo aparece ocupado por primera vez (instancia A, elaborada a las
    // 06:00).
    const conA = conDriver([
      filaCita({ elaborada: '2026-09-18 06:00:00.000' }),
    ]);
    const rondaA = await conA.detectChanges(base.nextCursor);
    expect(rondaA.events).toHaveLength(1);
    expect(rondaA.events[0].op).toBe('INSERT');
    const idA = rondaA.events[0].eventId;

    // Se cancela y la vuelta siguiente la DETECTA (queda fuera de esta
    // aserción: es justo lo que cubre el test de abajo).
    const rondaCancelA = await conDriver([]).detectChanges(rondaA.nextCursor);
    expect(rondaCancelA.events[0].op).toBe('CANCEL');

    // El cupo se reagenda con OTRO paciente: misma clave médico|hora, mismo
    // estado 0, pero es una fila NUEVA — el HIS le puso una FE_ELAB_CIT
    // distinta (instancia B, elaborada a las 09:00).
    const conB = conDriver([
      filaCita({ hist: '900010999', elaborada: '2026-09-18 09:00:00.000' }),
    ]);
    const rondaB = await conB.detectChanges(rondaCancelA.nextCursor);
    expect(rondaB.events).toHaveLength(1);
    expect(rondaB.events[0].op).toBe('INSERT');
    const idB = rondaB.events[0].eventId;

    // 🎯 La aserción que antes de este fix habría fallado: dos observaciones
    // reales y distintas no pueden compartir eventId, porque el servidor las
    // trataría como la misma entrega reintentada y descartaría la segunda.
    expect(idA).not.toBe(idB);
  });

  it('cancelar el mismo cupo dos veces (con un reagendamiento en medio) produce dos CANCEL con eventId distinto', async () => {
    const driver = conDriver([]);
    const base = await driver.detectChanges(null);

    // Instancia A viva.
    const conA = conDriver([
      filaCita({ elaborada: '2026-09-18 06:00:00.000' }),
    ]);
    const rondaA = await conA.detectChanges(base.nextCursor);

    // Instancia A desaparece: primera cancelación.
    const cancelA = conDriver([]);
    const rondaCancelA = await cancelA.detectChanges(rondaA.nextCursor);
    expect(rondaCancelA.events).toHaveLength(1);
    expect(rondaCancelA.events[0].op).toBe('CANCEL');
    const idCancelA = rondaCancelA.events[0].eventId;

    // El cupo se reagenda: instancia B, con OTRA FE_ELAB_CIT.
    const conB = conDriver([
      filaCita({ elaborada: '2026-09-18 09:00:00.000' }),
    ]);
    const rondaB = await conB.detectChanges(rondaCancelA.nextCursor);
    expect(rondaB.events).toHaveLength(1);
    expect(rondaB.events[0].op).toBe('INSERT');

    // Instancia B también se cancela: segunda cancelación de la MISMA clave
    // médico|hora con el MISMO estado (0) que la primera cancelación.
    const cancelB = conDriver([]);
    const rondaCancelB = await cancelB.detectChanges(rondaB.nextCursor);
    expect(rondaCancelB.events).toHaveLength(1);
    expect(rondaCancelB.events[0].op).toBe('CANCEL');
    const idCancelB = rondaCancelB.events[0].eventId;

    // Antes de este fix: idCancelA === idCancelB === "cnt:CANCEL:MDD2|2026/10/10 07:00:0"
    // — la segunda cancelación real se habría descartado como si fuera un
    // reintento de la primera.
    expect(idCancelA).not.toBe(idCancelB);
  });

  it('reintentar la ENTREGA de la misma observación sí conserva el eventId', async () => {
    // No es solo "que nunca colisione" — el reintento legítimo (la respuesta
    // del servidor se perdió por un corte de red, el cursor no avanzó) tiene
    // que seguir produciendo el mismo eventId, o se rompe la protección
    // contra doble aplicación que ya existía.
    const driver = conDriver([]);
    const base = await driver.detectChanges(null);

    const fila = filaCita({ elaborada: '2026-09-18 06:00:00.000' });
    const primerIntento = await conDriver([fila]).detectChanges(
      base.nextCursor,
    );
    // Cursor NO avanzó (simulando que la entrega falló): se repite la MISMA
    // consulta contra el MISMO cursor anterior.
    const reintento = await conDriver([fila]).detectChanges(base.nextCursor);

    expect(reintento.events[0].eventId).toBe(primerIntento.events[0].eventId);
  });

  it('cancelar y reagendar el mismo cupo con OTRO paciente DENTRO de una sola vuelta: cancelación de la vieja y alta de la nueva (2026-12-27)', async () => {
    // Antes no emitía nada: la clave médico|hora seguía en las dos fotos con el
    // mismo estado (0). En producción el hospital le dio así a otros pacientes
    // dos horas de citas del asistente (23-dic): AgenIA siguió con ellas vivas.
    const driver = conDriver([]);
    const base = await driver.detectChanges(null);
    const rondaA = await conDriver([
      filaCita({ elaborada: '2026-09-18 06:00:00.000' }),
    ]).detectChanges(base.nextCursor);

    const rondaB = await conDriver([
      filaCita({ hist: '900010999', elaborada: '2026-09-18 09:00:00.000' }),
    ]).detectChanges(rondaA.nextCursor);

    expect(rondaB.events.map((e) => [e.op, e.payload.patientDocument])).toEqual(
      [
        ['CANCEL', '900010244'],
        ['INSERT', '900010999'],
      ],
    );
  });

  it('un cursor persistido por una versión anterior (sin `el`) no revienta', async () => {
    const cursorViejo = {
      ventana: { desde: '2026-09-18', hasta: '2026-12-16' },
      filas: {
        'MDD2|2026/10/10 07:00': {
          e: 0,
          s: 'S39141',
          h: '900010244',
          d: 20,
          f: '2026-10-10',
          propia: false,
          // sin `el`: así quedó guardado por el agente antes de este cambio
        },
      },
    };

    const driver = conDriver([]); // el cupo ya no está: cancelación

    const r = await driver.detectChanges(cursorViejo as never);

    expect(r.events).toHaveLength(1);
    expect(r.events[0].op).toBe('CANCEL');
    expect(r.events[0].eventId).toContain(':na');
  });
});

describe('detectChanges — anti-eco con las marcas de cada canal', () => {
  // Una cita que escribió el propio agente no puede volver a AgenIA como un
  // alta del hospital. Con Telegram hay DOS marcas propias: si solo se
  // reconociera la de WhatsApp, cada cita de Telegram regresaría duplicada.
  it.each([
    ['WhatsApp', 'ASIGNADA POR WHATSAPP'],
    ['Telegram', 'ASIGNADA POR TELEGRAM'],
  ])(
    'una cita con la marca de %s no se reporta como alta',
    async (_c, marca) => {
      const base = await conDriver([]).detectChanges(null);
      const ronda = await conDriver([
        filaCita({ descripcion: marca }),
      ]).detectChanges(base.nextCursor);
      expect(ronda.events).toHaveLength(0);
    },
  );

  // 🔁 2026-10-22: el hospital cambió de hora una cita que agendó el asistente.
  // La nueva conserva la elaboración y la marca: antes se tomaba por eco y AgenIA
  // solo veía la cancelación.
  it('🔁 una cita NUESTRA que el hospital cambió de hora: alta en la hora nueva y cancelación de la vieja', async () => {
    const nuestra = {
      descripcion: 'ASIGNADA POR WHATSAPP',
      elaborada: '2026-10-01 10:04:45.257',
      hist: '1054928310',
    };
    const base = await conDriver([
      filaCita({ ...nuestra, hora: '2026/10/10 15:20' }),
    ]).detectChanges(null);
    const ronda = await conDriver([
      filaCita({ ...nuestra, hora: '2026/10/11 09:00', fecha: '2026-10-11' }),
    ]).detectChanges(base.nextCursor);

    const ops = ronda.events.map((e) => [e.op, e.payload.startTimeIso]);
    expect(ops).toEqual(
      expect.arrayContaining([
        ['INSERT', '2026-10-11T14:00:00.000Z'],
        ['CANCEL', '2026-10-10T20:20:00.000Z'],
      ]),
    );
    // El alta va primero: al llegar la cancelación, AgenIA ya tiene la nueva.
    expect(ronda.events[0].op).toBe('INSERT');
  });

  it('una cita nuestra RECIÉN escrita sigue sin devolverse (su elaboración no estaba en otra hora)', async () => {
    const base = await conDriver([
      filaCita({
        hora: '2026/10/10 08:00',
        elaborada: '2026-09-18 06:00:00.000',
      }),
    ]).detectChanges(null);
    const ronda = await conDriver([
      filaCita({
        hora: '2026/10/10 08:00',
        elaborada: '2026-09-18 06:00:00.000',
      }),
      filaCita({
        hora: '2026/10/10 09:00',
        descripcion: 'ASIGNADA POR WHATSAPP',
        elaborada: '2026-10-01 11:00:00.123',
      }),
    ]).detectChanges(base.nextCursor);
    expect(ronda.events).toHaveLength(0);
  });

  it('la misma elaboración de OTRO paciente no cuenta como cambio de hora', async () => {
    const base = await conDriver([
      filaCita({
        hora: '2026/10/10 15:20',
        elaborada: '2026-10-01 10:00:00.000',
        hist: '111',
        descripcion: 'ASIGNADA POR WHATSAPP',
      }),
    ]).detectChanges(null);
    const ronda = await conDriver([
      filaCita({
        hora: '2026/10/10 15:20',
        elaborada: '2026-10-01 10:00:00.000',
        hist: '111',
        descripcion: 'ASIGNADA POR WHATSAPP',
      }),
      filaCita({
        hora: '2026/10/10 16:00',
        elaborada: '2026-10-01 10:00:00.000',
        hist: '222',
        descripcion: 'ASIGNADA POR WHATSAPP',
      }),
    ]).detectChanges(base.nextCursor);
    expect(ronda.events).toHaveLength(0);
  });

  // 🔀 2026-10-29: el «traslado» del hospital es un UPDATE en sitio que cambia
  // médico y hora y REESCRIBE FE_ELAB_CIT. El 28-oct cuatro citas del asistente
  // pasaron del Dr. Cárdenas (RU70) a la Dra. Ríos (RU69) a la misma hora; AgenIA
  // solo vio la cancelación y les dijo a los pacientes que se había cancelado.
  describe('🔀 una cita NUESTRA que el hospital trasladó (elaboración nueva)', () => {
    const nuestra = {
      descripcion: 'ASIGNADA POR WHATSAPP',
      hist: '24387319',
    };

    it('a otro médico, a la misma hora: alta con el médico nuevo y cancelación de la vieja', async () => {
      const base = await conDriver([
        filaCita({
          ...nuestra,
          med: 'RU70',
          hora: '2026/10/10 13:00',
          elaborada: '2026-10-01 00:32:28.210',
        }),
      ]).detectChanges(null);
      const ronda = await conDriver([
        filaCita({
          ...nuestra,
          med: 'RU69',
          hora: '2026/10/10 13:00',
          elaborada: '2026-10-01 11:27:00.000',
        }),
      ]).detectChanges(base.nextCursor);

      const ops = ronda.events.map((e) => [
        e.op,
        e.payload.doctorExternalKey,
        e.payload.startTimeIso,
      ]);
      expect(ops).toEqual([
        ['INSERT', 'RU69', '2026-10-10T18:00:00.000Z'],
        ['CANCEL', 'RU70', '2026-10-10T18:00:00.000Z'],
      ]);
    });

    it('a otra hora del mismo día: alta en la hora nueva y cancelación de la vieja', async () => {
      const base = await conDriver([
        filaCita({
          ...nuestra,
          med: 'RU70',
          hora: '2026/10/10 14:40',
          elaborada: '2026-10-01 05:57:18.083',
        }),
      ]).detectChanges(null);
      const ronda = await conDriver([
        filaCita({
          ...nuestra,
          med: 'RU69',
          hora: '2026/10/10 14:50',
          elaborada: '2026-10-01 11:28:00.000',
        }),
      ]).detectChanges(base.nextCursor);

      expect(ronda.events.map((e) => e.op)).toEqual(['INSERT', 'CANCEL']);
      expect(ronda.events[0].payload.startTimeIso).toBe(
        '2026-10-10T19:50:00.000Z',
      );
    });

    it('una nuestra nueva de OTRO paciente mientras otra nuestra desaparece: sigue siendo eco', async () => {
      const base = await conDriver([
        filaCita({
          ...nuestra,
          hora: '2026/10/10 13:00',
          elaborada: '2026-10-01 00:32:28.210',
        }),
      ]).detectChanges(null);
      const ronda = await conDriver([
        filaCita({
          descripcion: 'ASIGNADA POR WHATSAPP',
          hist: '99999999',
          hora: '2026/10/10 13:20',
          elaborada: '2026-10-01 11:30:00.000',
        }),
      ]).detectChanges(base.nextCursor);

      expect(ronda.events.map((e) => e.op)).toEqual(['CANCEL']);
    });

    it('una segunda cita nuestra del mismo paciente, con la primera todavía viva: sigue siendo eco', async () => {
      const primera = filaCita({
        ...nuestra,
        hora: '2026/10/10 13:00',
        elaborada: '2026-10-01 00:32:28.210',
      });
      const base = await conDriver([primera]).detectChanges(null);
      const ronda = await conDriver([
        primera,
        filaCita({
          ...nuestra,
          hora: '2026/10/12 08:00',
          fecha: '2026-10-12',
          elaborada: '2026-10-01 11:30:00.000',
        }),
      ]).detectChanges(base.nextCursor);

      expect(ronda.events).toHaveLength(0);
    });

    it('la vieja que se borró era del hospital (sin marca): la nuestra nueva sigue siendo eco', async () => {
      const base = await conDriver([
        filaCita({
          descripcion: 'ASIGNADA EN VENTANILLA',
          hist: nuestra.hist,
          hora: '2026/10/10 13:00',
        }),
      ]).detectChanges(null);
      const ronda = await conDriver([
        filaCita({
          ...nuestra,
          hora: '2026/10/10 15:00',
          elaborada: '2026-10-01 11:30:00.000',
        }),
      ]).detectChanges(base.nextCursor);

      expect(ronda.events.map((e) => e.op)).toEqual(['CANCEL']);
    });
  });

  it('una cita del hospital (sin marca) sí se reporta como alta', async () => {
    const base = await conDriver([]).detectChanges(null);
    const ronda = await conDriver([
      filaCita({ descripcion: 'ASIGNADA EN VENTANILLA' }),
    ]).detectChanges(base.nextCursor);
    expect(ronda.events).toHaveLength(1);
    expect(ronda.events[0].op).toBe('INSERT');
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 🏥 La duración la define el HOSPITAL: cada cita viaja con la suya
// (`NU_DURA_CIT`). Con ella el servidor le crea a la cita un cupo a la medida
// cuando no cae en la rejilla de AgenIA.
// ══════════════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════════════
// 🔄 El hospital le dio la hora a OTRO paciente (2026-12-27). El 23-dic dos
// citas del asistente del Dr. Cárdenas pasaron a otras personas entre dos
// vueltas: la clave médico|hora seguía igual, no salía nada, AgenIA les mandó
// el recordatorio y al cancelar el HIS dijo «esa hora es de otro paciente».
// ══════════════════════════════════════════════════════════════════════════
describe('detectChanges — otro paciente en la misma hora', () => {
  /** Como `conDriver`, pero `PACIENTES` responde con los nombres que se le den. */
  function conPacientes(
    citas: unknown[],
    pacientes: unknown[] = [],
    opts: { fallaPacientes?: boolean } = {},
  ) {
    const consultas: string[] = [];
    const makeReq = () => {
      const req: any = {
        input() {
          return req;
        },
        async query(sqlText: string) {
          consultas.push(sqlText);
          if (/FROM dbo\.TURNOS_MEDICOS/.test(sqlText))
            return { recordset: [] };
          if (/FROM dbo\.PACIENTES/.test(sqlText)) {
            if (opts.fallaPacientes) throw new Error('timeout');
            return { recordset: pacientes };
          }
          return { recordset: citas };
        },
      };
      return req;
    };
    const driver = new CntSanVicenteAnsermaDriver();
    driver.useConnection({ request: makeReq } as never, MAPPING);
    return { driver, consultas };
  }
  const paciente = (hist: string, nombre: string, apellido: string) => ({
    hist,
    nombre,
    segNombre: null,
    apellido,
    segApellido: null,
  });

  const DEL_CHAT = {
    hora: '2026/10/10 11:10',
    hist: '1054928310',
    descripcion: 'ASIGNADA POR WHATSAPP',
    elaborada: '2026-10-05 14:19:11.000',
  };
  const DE_VENTANILLA = {
    hora: '2026/10/10 11:10',
    hist: '24387319',
    descripcion: 'ASIGNADA EN VENTANILLA',
    elaborada: '2026-10-09 07:30:00.000',
  };

  async function dosVueltas(
    antes: unknown[],
    despues: unknown[],
    pacientes: unknown[] = [],
    opts = {},
  ) {
    const base = await conPacientes(
      antes,
      pacientes,
      opts,
    ).driver.detectChanges(null);
    return conPacientes(despues, pacientes, opts).driver.detectChanges(
      base.nextCursor,
    );
  }

  it('la cita del asistente pasa a otra persona: se cancela (con la marca) y entra la nueva, en ese orden', async () => {
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita(DE_VENTANILLA)],
      [
        paciente('1054928310', 'DYLAN', 'QUIROZ'),
        paciente('24387319', 'MARIA', 'LOPEZ'),
      ],
    );
    expect(r.events.map((e) => e.op)).toEqual(['CANCEL', 'INSERT']);
    const [cancelacion, alta] = r.events;
    expect(cancelacion.payload).toMatchObject({
      patientDocument: '1054928310',
      otroPacienteEnLaHora: true,
      cancelReason: 'El hospital dio esa hora a otro paciente',
      startTimeIso: '2026-10-10T16:10:00.000Z',
    });
    expect(alta.payload.patientDocument).toBe('24387319');
    expect(alta.payload.otroPacienteEnLaHora).toBeUndefined();
    // El alta va completa, como cualquier otra del hospital.
    expect(alta.payload.patientFullName).toBe('MARIA LOPEZ');
  });

  it('también entre dos citas del hospital (la «temporal» que se cambia por el paciente real)', async () => {
    const r = await dosVueltas(
      [filaCita({ ...DE_VENTANILLA, hist: '71000111' })],
      [filaCita(DE_VENTANILLA)],
    );
    expect(r.events.map((e) => e.op)).toEqual(['CANCEL', 'INSERT']);
  });

  it('si la nueva ya llega atendida (el agente estuvo detenido), también sale su asistencia, con la marca', async () => {
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita({ ...DE_VENTANILLA, estado: 1 })],
    );
    expect(r.events.map((e) => e.op)).toEqual([
      'CANCEL',
      'INSERT',
      'ATTENDANCE',
    ]);
    expect(r.events[2].payload).toMatchObject({
      patientDocument: '24387319',
      attendanceStatus: 'ATTENDED',
      otroPacienteEnLaHora: true,
    });
  });

  it('la nueva la escribió el agente: AgenIA ya sabía que la vieja no estaba, no sale nada', async () => {
    const r = await dosVueltas(
      [filaCita(DE_VENTANILLA)],
      [filaCita({ ...DEL_CHAT, elaborada: '2026-10-09 07:31:00.000' })],
    );
    expect(r.events).toHaveLength(0);
  });

  it('el paciente anterior sigue en la hora ya atendido, con otra cita encima: solo su asistencia, que antes se perdía', async () => {
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita({ ...DEL_CHAT, estado: 1 }), filaCita({ ...DE_VENTANILLA })],
    );
    expect(r.events.map((e) => e.op)).toEqual(['ATTENDANCE']);
    expect(r.events[0].payload).toMatchObject({
      patientDocument: '1054928310',
      attendanceStatus: 'ATTENDED',
      otroPacienteEnLaHora: true,
    });
  });

  it('el mismo documento escrito con ceros a la izquierda no es otro paciente', async () => {
    const r = await dosVueltas(
      [filaCita(DE_VENTANILLA)],
      [filaCita({ ...DE_VENTANILLA, hist: '0024387319' })],
    );
    expect(r.events).toHaveLength(0);
  });

  it.each([['0'], ['0000'], [null]])(
    'con una historia de relleno (%p) no se sabe de quién es: no sale nada, como antes',
    async (hist) => {
      const r = await dosVueltas(
        [filaCita({ ...DE_VENTANILLA, hist })],
        [filaCita(DE_VENTANILLA)],
      );
      expect(r.events).toHaveLength(0);
    },
  );

  it('el hospital le corrigió el documento (mismo nombre): no se cancela nada', async () => {
    const espia = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita({ ...DE_VENTANILLA })],
      [
        paciente('1054928310', 'Dylan', 'Quiroz'),
        {
          hist: '24387319',
          nombre: 'DYLAN',
          segNombre: 'ANDRÉS',
          apellido: 'QUIROZ',
          segApellido: 'SERNA',
        },
      ],
    );
    expect(r.events).toHaveLength(0);
    espia.mockRestore();
  });

  it('dos hermanos (mismos apellidos, otro nombre) sí son otro paciente', async () => {
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita(DE_VENTANILLA)],
      [
        {
          hist: '1054928310',
          nombre: 'DYLAN',
          segNombre: null,
          apellido: 'QUIROZ',
          segApellido: 'SERNA',
        },
        {
          hist: '24387319',
          nombre: 'SARA',
          segNombre: null,
          apellido: 'QUIROZ',
          segApellido: 'SERNA',
        },
      ],
    );
    expect(r.events.map((e) => e.op)).toEqual(['CANCEL', 'INSERT']);
  });

  it('si no se pueden leer los nombres, sale igual (el servidor confirma de quién es la cita)', async () => {
    const espia = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [filaCita(DE_VENTANILLA)],
      [],
      {
        fallaPacientes: true,
      },
    );
    expect(r.events.map((e) => e.op)).toEqual(['CANCEL', 'INSERT']);
    espia.mockRestore();
  });

  it('sin cambios de paciente no pregunta nombres', async () => {
    const base = await conPacientes([filaCita(DEL_CHAT)]).driver.detectChanges(
      null,
    );
    const t = conPacientes([filaCita(DEL_CHAT)]);
    const r = await t.driver.detectChanges(base.nextCursor);
    expect(r.events).toHaveLength(0);
    expect(t.consultas.some((q) => /FROM dbo\.PACIENTES/.test(q))).toBe(false);
  });

  it('la del asistente se trasladó a otra hora y la suya se le dio a otro: alta en la nueva hora primero, luego cancelación y alta de la otra', async () => {
    // Traslado (UPDATE en sitio con elaboración nueva) + la hora vieja, ocupada
    // por otra persona en la misma vuelta: antes el traslado no se reconocía
    // porque la clave vieja seguía en la foto.
    const r = await dosVueltas(
      [filaCita(DEL_CHAT)],
      [
        filaCita(DE_VENTANILLA),
        filaCita({
          ...DEL_CHAT,
          hora: '2026/10/10 14:00',
          elaborada: '2026-10-09 07:29:00.000',
        }),
      ],
    );
    expect(
      r.events.map((e) => [
        e.op,
        e.payload.patientDocument,
        e.payload.startTimeIso,
      ]),
    ).toEqual([
      ['INSERT', '1054928310', '2026-10-10T19:00:00.000Z'],
      ['CANCEL', '1054928310', '2026-10-10T16:10:00.000Z'],
      ['INSERT', '24387319', '2026-10-10T16:10:00.000Z'],
    ]);
  });

  it('una asistencia anotada con otro documento que el de la foto anterior lleva la marca', async () => {
    const r = await dosVueltas(
      [filaCita({ ...DEL_CHAT, estado: 1 })],
      [filaCita({ ...DE_VENTANILLA, estado: 2 })],
    );
    expect(r.events.map((e) => e.op)).toEqual(['ATTENDANCE']);
    expect(r.events[0].payload).toMatchObject({
      patientDocument: '24387319',
      otroPacienteEnLaHora: true,
    });
  });
});

describe('detectChanges — la cita viaja con su duración real', () => {
  const altaCon = async (dura: unknown) => {
    const base = await conDriver([]).detectChanges(null);
    const r = await conDriver([
      filaCita({ hora: '2026/10/10 07:00', dura }),
    ]).detectChanges(base.nextCursor);
    return r.events[0];
  };

  it('una cita de 30 min llega con fin a los 30 min (07:00 en Bogotá = 12:00 UTC)', async () => {
    const e = await altaCon(30);
    expect(e.op).toBe('INSERT');
    expect(e.payload.startTimeIso).toBe('2026-10-10T12:00:00.000Z');
    expect(e.payload.endTimeIso).toBe('2026-10-10T12:30:00.000Z');
  });

  it('sin duración en el HIS no se inventa un fin: el servidor usa la configurada', async () => {
    expect((await altaCon(null)).payload.endTimeIso).toBeUndefined();
  });

  it('una duración de 0 tampoco se usa', async () => {
    expect((await altaCon(0)).payload.endTimeIso).toBeUndefined();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 🗓️ ¿La cita nueva del hospital nació dentro del turno de su médico?
// (2026-10-29). El hospital crea citas «temporales» fuera de los turnos para
// guardar cupos de Nueva EPS que maneja a mano; AgenIA no debe enviarles
// recordatorio. Se mira al detectarlas: más tarde el hospital puede borrar el
// turno de un día ya lleno y sus citas reales quedarían «fuera».
// ══════════════════════════════════════════════════════════════════════════
describe('detectChanges — ¿el alta nació dentro del turno?', () => {
  function conTurnos(
    citas: unknown[],
    turnos: unknown[],
    opts: { fallaTurnos?: boolean } = {},
  ) {
    const consultas: { sql: string; params: Record<string, unknown> }[] = [];
    const makeReq = () => {
      const params: Record<string, unknown> = {};
      const req: any = {
        input(nombre: string, _t: unknown, valor: unknown) {
          params[nombre] = valor;
          return req;
        },
        async query(sqlText: string) {
          consultas.push({ sql: sqlText, params });
          if (/FROM dbo\.TURNOS_MEDICOS/.test(sqlText)) {
            if (opts.fallaTurnos) throw new Error('timeout');
            return { recordset: turnos };
          }
          if (/FROM dbo\.PACIENTES/.test(sqlText)) return { recordset: [] };
          return { recordset: citas };
        },
      };
      return req;
    };
    const driver = new CntSanVicenteAnsermaDriver();
    driver.useConnection({ request: makeReq } as never, MAPPING);
    return { driver, consultas };
  }
  const turno = (
    ini: string,
    fin: string,
    med = 'MDD2',
    fecha = '2026-10-10',
  ) => ({
    med,
    fecha,
    ini,
    fin,
  });

  async function alta(hora: string, turnos: unknown[], opts = {}) {
    const base = await conTurnos([], turnos, opts).driver.detectChanges(null);
    const t = conTurnos([filaCita({ hora })], turnos, opts);
    const r = await t.driver.detectChanges(base.nextCursor);
    return { evento: r.events[0], consultas: t.consultas };
  }

  it('dentro de un turno disponible: `dentroDelTurno` = true', async () => {
    const { evento } = await alta('2026/10/10 08:20', [
      turno('07:00', '12:00'),
    ]);
    expect(evento.op).toBe('INSERT');
    expect(evento.payload.dentroDelTurno).toBe(true);
  });

  it('a una hora fuera de los turnos del día (la reserva de las 5:40 p. m.): false', async () => {
    const { evento } = await alta('2026/10/10 17:40', [
      turno('07:00', '12:00'),
      turno('14:00', '17:00'),
    ]);
    expect(evento.payload.dentroDelTurno).toBe(false);
  });

  it('el fin del turno queda fuera; el inicio, dentro', async () => {
    expect(
      (await alta('2026/10/10 12:00', [turno('07:00', '12:00')])).evento.payload
        .dentroDelTurno,
    ).toBe(false);
    expect(
      (await alta('2026/10/10 07:00', [turno('07:00', '12:00')])).evento.payload
        .dentroDelTurno,
    ).toBe(true);
  });

  it('el médico sin turno ese día: false (un turno de OTRO médico u otro día no cuenta)', async () => {
    const { evento } = await alta('2026/10/10 08:20', [
      turno('07:00', '12:00', 'RU70'),
      turno('07:00', '12:00', 'MDD2', '2026-10-11'),
    ]);
    expect(evento.payload.dentroDelTurno).toBe(false);
  });

  it('pregunta una sola vez, por los médicos y fechas de las altas, solo turnos disponibles', async () => {
    const { consultas } = await alta('2026/10/10 08:20', [
      turno('07:00', '12:00'),
    ]);
    const q = consultas.filter((c) => /TURNOS_MEDICOS/.test(c.sql));
    expect(q).toHaveLength(1);
    expect(q[0].sql).toMatch(/ID_DISP_TUME = '1'/);
    expect(q[0].params).toEqual({
      desde: '20261010',
      hasta: '20261011',
      m0: 'MDD2',
    });
  });

  it('si la consulta de turnos falla, el alta sale igual, sin la marca', async () => {
    const espia = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const { evento } = await alta('2026/10/10 08:20', [], {
      fallaTurnos: true,
    });
    expect(evento.op).toBe('INSERT');
    expect(evento.payload.dentroDelTurno).toBeUndefined();
    espia.mockRestore();
  });

  it('sin altas no consulta los turnos (una cancelación no lleva la marca)', async () => {
    const base = await conTurnos([filaCita()], []).driver.detectChanges(null);
    const t = conTurnos([], []);
    const r = await t.driver.detectChanges(base.nextCursor);
    expect(r.events.map((e) => e.op)).toEqual(['CANCEL']);
    expect(r.events[0].payload.dentroDelTurno).toBeUndefined();
    expect(t.consultas.some((c) => /TURNOS_MEDICOS/.test(c.sql))).toBe(false);
  });
});
