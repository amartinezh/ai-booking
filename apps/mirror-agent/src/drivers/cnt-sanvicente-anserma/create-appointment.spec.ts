import { CntSanVicenteAnsermaDriver } from './index';
import type { AnsermaMapping } from './mapping';
import { feHoraCitAIso, feHoraCitAIsoOrNull } from './mapping';
import type { CanonicalChangeEvent } from '@agenia/shared';

// ══════════════════════════════════════════════════════════════════════════
// El SQL que este driver le escribe a un hospital merece verificarse valor a
// valor. Aquí se inyecta una conexión falsa que captura los parámetros del
// INSERT, en vez de montar un SQL Server para cada aserción.
//
// La prueba contra el motor real vive aparte y corre contra el contenedor
// `mirror-his-mock`; esto cubre las decisiones, aquella cubre el dialecto.
// ══════════════════════════════════════════════════════════════════════════

const MAPPING: AnsermaMapping = {
  lugarAtencion: '01',
  centroCostos: '007',
  marcaOrigen: 'ASIGNADA POR WHATSAPP',
  motivoAnulacion: 'WB',
  sexo: { M: 1, F: 0 }, // confirmado contra ESEHSVP (mapping.ts, 2026-09-01)
  convenios: {
    '800088702|SUBSIDIADO': 283,
    '900156264|CONTRIBUTIVO': 473,
  },
  convenioParticular: 26,
  serviciosPyp: [],
  especialidadPorServicio: { 'S39141-1': '000' },
  especialidadPorDefecto: '000',
  duracionMinutos: 20,
};

/** Conexión falsa: registra cada request con sus parámetros y su SQL. */
function fakePool(
  opts: {
    pacienteExiste?: boolean;
    turno?: any;
    /** La hora de la cita no cae en ningún turno del día (el hospital la quitó). */
    horaFueraDelTurno?: boolean;
    error?: any;
    /** Filas que afecta la copia a CITAS_ANULADAS: 0 = la cita no existía. */
    filasAnuladas?: number;
    /** Simula el permiso EXECUTE sobre PA_Ins_AUDITOR aún no concedido. */
    auditError?: any;
    /** Citas del médico ese día que ve la revisión de cruces (H11). */
    citasDelDia?: {
      hora: string;
      dura?: number | null;
      hist?: string | null;
      conv?: number | null;
    }[];
    /**
     * La cita viva del médico a esa hora que lee la cancelación antes de borrar:
     * `null` = no hay. Por defecto, la del paciente de `evento()`.
     */
    citaViva?: { hist: string | null; conv?: number | null } | null;
  } = {},
) {
  const requests: { params: Record<string, unknown>; sql: string }[] = [];
  const tx = {
    begun: false,
    committed: false,
    rolledBack: false,
    /** Cuántas escrituras se habían hecho ya cuando se confirmó. */
    escriturasAlConfirmar: -1,
  };

  const makeRequest = () => {
    const params: Record<string, unknown> = {};
    const req: any = {
      input(nombre: string, _tipo: unknown, valor: unknown) {
        params[nombre] = valor;
        return req;
      },
      async query(sqlText: string) {
        requests.push({ params, sql: sqlText });
        if (/INSERT INTO dbo\.CITAS_ANULADAS/.test(sqlText)) {
          return { rowsAffected: [opts.filasAnuladas ?? 1], recordset: [] };
        }
        if (
          /SELECT NU_HIST_PAC_CIT hist, NU_NUME_CONV_CIT conv\s+FROM dbo\.CITAS_MEDICAS WITH \(UPDLOCK, ROWLOCK, HOLDLOCK\)/.test(
            sqlText,
          )
        ) {
          const viva =
            opts.citaViva === undefined
              ? { hist: '1122334455' }
              : opts.citaViva;
          return { recordset: viva ? [viva] : [] };
        }
        if (opts.error && /INSERT INTO dbo\.CITAS_MEDICAS/.test(sqlText)) {
          throw opts.error;
        }
        if (opts.auditError && /EXEC dbo\.PA_Ins_AUDITOR/.test(sqlText)) {
          throw opts.auditError;
        }
        if (
          /FROM dbo\.CITAS_MEDICAS WITH \(UPDLOCK, HOLDLOCK\)/.test(sqlText)
        ) {
          return { recordset: opts.citasDelDia ?? [] };
        }
        if (/FROM dbo\.PACIENTES/.test(sqlText)) {
          return { recordset: opts.pacienteExiste === false ? [] : [{ x: 1 }] };
        }
        // La revisión de la HORA dentro del turno (2026-10-29).
        if (/FROM dbo\.TURNOS_MEDICOS[\s\S]*FE_HOIN_TUME/.test(sqlText)) {
          return { recordset: opts.horaFueraDelTurno ? [] : [{ x: 1 }] };
        }
        if (/FROM dbo\.TURNOS_MEDICOS/.test(sqlText)) {
          return {
            recordset:
              opts.turno === null ? [] : [opts.turno ?? { consultorio: '40' }],
          };
        }
        return { recordset: [] };
      },
    };
    return req;
  };

  // El driver usa `pool.transaction()` y `tx.request()` — la API idiomática
  // de mssql — precisamente para que este doble pueda sustituirlos sin tocar
  // el módulo global (los constructores de `mssql` no son redefinibles).
  const pool: any = {
    request: makeRequest,
    transaction: () => ({
      request: makeRequest,
      async begin() {
        tx.begun = true;
      },
      async commit() {
        tx.committed = true;
        tx.escriturasAlConfirmar = requests.length;
      },
      async rollback() {
        tx.rolledBack = true;
      },
    }),
  };

  return { pool, requests, tx };
}

const evento = (
  over: Partial<CanonicalChangeEvent['payload']> = {},
): CanonicalChangeEvent => ({
  eventId: 'evt-1',
  entityType: 'APPOINTMENT',
  op: 'INSERT',
  occurredAtIso: '2026-08-31T00:00:00.000Z',
  payload: {
    agenIAAppointmentId: 'apt-1',
    doctorExternalKey: '91-1',
    serviceExternalKey: 'S39141-1',
    patientDocument: '1122334455',
    patientFullName: 'CARLOS RAMIREZ LOPEZ',
    patientBirthDateIso: '1985-03-15T00:00:00.000Z',
    patientGender: 'M',
    startTimeIso: '2026-09-03T12:00:00.000Z',
    endTimeIso: '2026-09-03T12:20:00.000Z',
    ...over,
  },
});

const conDriver = (opts: Parameters<typeof fakePool>[0] = {}) => {
  const driver = new CntSanVicenteAnsermaDriver();
  const { pool, requests, tx } = fakePool(opts);
  driver.useConnection(pool, MAPPING);
  return { driver, requests, tx };
};

const insertDeCita = (requests: { params: any; sql: string }[]) =>
  requests.find((r) => /INSERT INTO dbo\.CITAS_MEDICAS/.test(r.sql))?.params;

describe('createAppointment — valores que se le escriben al HIS', () => {
  it('la hora va en formato del HIS y en hora de Bogotá', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    // 12:00 UTC son las 07:00 en Bogotá — la hora que el paciente vio.
    expect(insertDeCita(requests)!.hora).toBe('2026/09/03 07:00');
  });

  it('FE_SOLI_CIT lleva la hora que pidió el paciente, no la de creación', async () => {
    // Defecto real, encontrado leyendo el INSERT literal que AUDITOR.AudDesc
    // guarda de la app nativa (MAPEO_HIS.md §2.8, 2026-09-10): el hospital
    // escribe ahí la fecha/hora SOLICITADA, no GETDATE(). En el flujo del bot
    // el cupo agendado ES el que pidió el paciente, así que debe coincidir
    // exactamente con FE_HORA_CIT — igual que hace el hospital en 29 de 30
    // citas de la muestra medida.
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    const p = insertDeCita(requests)!;
    expect(p.hora).toBe('2026/09/03 07:00');
    expect(p.soli).toBe('2026-09-03T07:00:00');
  });

  it('FE_SOLI_CIT se mueve con la hora de la cita, no queda fijo', async () => {
    // Prueba de que `soli` deriva de `hora` y no de un valor fijo o de
    // `Date.now()`: con otra hora de inicio, otro `soli` — mismo minuto.
    const { driver, requests } = conDriver();
    await driver.createAppointment(
      evento({
        startTimeIso: '2026-09-04T14:35:00.000Z',
        endTimeIso: '2026-09-04T14:55:00.000Z',
      }),
    );

    const p = insertDeCita(requests)!;
    expect(p.hora).toBe('2026/09/04 09:35');
    expect(p.soli).toBe('2026-09-04T09:35:00');
  });

  it('escribe médico, servicio e historia tal como los homologó el servidor', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    const p = insertDeCita(requests)!;
    expect(p.med).toBe('91-1');
    expect(p.ser).toBe('S39141-1');
    expect(p.hist).toBe('1122334455');
  });

  it('marca el origen en DE_DESC_CIT, como pidió el hospital', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    expect(insertDeCita(requests)!.desc).toBe('ASIGNADA POR WHATSAPP');
  });

  it('una cita agendada por Telegram lleva la marca de Telegram', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento({ origin: 'TELEGRAM' }));

    expect(insertDeCita(requests)!.desc).toBe('ASIGNADA POR TELEGRAM');
  });

  it('una cita de WhatsApp, o sin canal conocido, conserva la marca de WhatsApp', async () => {
    for (const origin of ['WHATSAPP', undefined]) {
      const { driver, requests } = conDriver();
      await driver.createAppointment(evento({ origin }));
      expect(insertDeCita(requests)!.desc).toBe('ASIGNADA POR WHATSAPP');
    }
  });

  it('fija la sede en la principal y el centro de costos del mapeo', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    const p = insertDeCita(requests)!;
    expect(p.luat).toBe('01');
    expect(p.ceco).toBe('007');
  });

  it('el consultorio sale del turno del médico ese día, no de una constante', async () => {
    const { driver, requests } = conDriver({ turno: { consultorio: '51' } });
    await driver.createAppointment(evento());

    expect(insertDeCita(requests)!.cons).toBe('51');
  });

  it('la duración sale del cupo, no del valor por defecto', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(
      evento({
        startTimeIso: '2026-09-03T12:00:00.000Z',
        endTimeIso: '2026-09-03T12:30:00.000Z',
      }),
    );

    expect(insertDeCita(requests)!.dura).toBe(30);
  });

  it('la fecha va como literal YYYYMMDD, no como Date', async () => {
    // `FE_FECH_CIT` es una fecha SIN ZONA y el hospital la guarda a
    // medianoche. Un `Date` de JS es un instante y `mssql` lo serializa en
    // UTC: desde la VM (America/Bogota) llegaba `2026-09-03 05:00:00`, la
    // fecha correcta con cinco horas que ninguna fila suya tiene. Cualquier
    // consulta de su aplicación que compare la fecha por igualdad exacta
    // dejaba de encontrar nuestras citas.
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    const fecha = insertDeCita(requests)!.fecha;
    expect(fecha).toBe('20260903');
    expect(fecha).not.toBeInstanceOf(Date);
  });

  it('la fecha escrita no depende de la zona horaria del proceso', async () => {
    // El defecto de fondo: el MISMO código escribía `05:00` en la VM y
    // `00:00` en un contenedor sin TZ. Un dato del hospital no puede depender
    // de dónde corra el agente.
    const tz = process.env.TZ;
    const fechaCon = async (zona: string) => {
      process.env.TZ = zona;
      const { driver, requests } = conDriver();
      await driver.createAppointment(evento());
      return insertDeCita(requests)!.fecha;
    };

    try {
      expect(await fechaCon('America/Bogota')).toBe('20260903');
      expect(await fechaCon('UTC')).toBe('20260903');
      expect(await fechaCon('Asia/Tokyo')).toBe('20260903');
    } finally {
      process.env.TZ = tz;
    }
  });

  it('sin EPS factura como particular', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    expect(insertDeCita(requests)!.conv).toBe(26);
  });

  it('con EPS y régimen factura al convenio correcto', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(
      evento({ epsNit: '900156264', patientRegime: 'CONTRIBUTIVO' }),
    );

    expect(insertDeCita(requests)!.conv).toBe(473);
  });
});

describe('createAppointment — se niega antes que escribir a medias', () => {
  it.each([
    ['médico', { doctorExternalKey: undefined }],
    ['servicio', { serviceExternalKey: undefined }],
    ['documento del paciente', { patientDocument: undefined }],
    ['hora de la cita', { startTimeIso: undefined }],
  ])('sin %s no toca la base', async (falta, over) => {
    const { driver, requests } = conDriver();

    const r = await driver.createAppointment(evento(over as any));

    expect(r.success).toBe(false);
    expect(r.message).toContain(falta);
    expect(requests).toHaveLength(0); // ni una consulta
  });

  it('sin turno del médico ese día NO inventa el consultorio', async () => {
    const { driver, requests } = conDriver({ turno: null });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/no tiene turno/);
    expect(insertDeCita(requests)).toBeUndefined();
  });

  // 2026-10-29: el hospital quitó el turno del viernes de un médico después de
  // que AgenIA ofreció el cupo. Reintentar no lo crea: es un rechazo definitivo.
  it('sin turno del médico ese día es un RECHAZO DEL HIS (no se reintenta)', async () => {
    const { driver } = conDriver({ turno: null });

    const r = await driver.createAppointment(evento());

    expect(r.rechazoDelHis).toBe(true);
  });

  // 2026-10-29: la Dra. Osorio dejó de atender de 12:00 a 13:30 el 30-oct y el
  // turno del día siguió existiendo: el HIS aceptaba igual una cita a las 12:10.
  describe('🕒 la hora tiene que caer dentro de un turno del día', () => {
    it('fuera del turno: rechazo DEFINITIVO, sin escribir la cita', async () => {
      const { driver, requests } = conDriver({ horaFueraDelTurno: true });

      const r = await driver.createAppointment(evento());

      expect(r.success).toBe(false);
      expect(r.rechazoDelHis).toBe(true);
      expect(r.message).toBe(
        'El médico 91-1 no atiende a las 07:00 el 2026-09-03: esa hora no está en su turno.',
      );
      expect(insertDeCita(requests)).toBeUndefined();
    });

    it('pregunta por ese médico, ese día y esa hora (local), en turnos disponibles', async () => {
      const { driver, requests } = conDriver();

      await driver.createAppointment(evento());

      const q = requests.find((r) => /FE_HOIN_TUME/.test(r.sql))!;
      expect(q.params).toEqual({
        med: '91-1',
        fecha: '20260903',
        hora: '07:00',
      });
      expect(q.sql).toMatch(/ID_DISP_TUME = '1'/);
      expect(q.sql).toMatch(
        /CONVERT\(varchar\(5\), FE_HOIN_TUME, 108\) <= @hora/,
      );
      expect(q.sql).toMatch(
        /@hora < CONVERT\(varchar\(5\), FE_HOFI_TUME, 108\)/,
      );
    });

    it('dentro del turno: la cita se escribe como siempre', async () => {
      const { driver, requests } = conDriver();

      const r = await driver.createAppointment(evento());

      expect(r.success).toBe(true);
      expect(insertDeCita(requests)).toBeDefined();
    });
  });

  it('con EPS pero sin régimen se niega: no adivina el convenio', async () => {
    const { driver, requests } = conDriver();

    const r = await driver.createAppointment(evento({ epsNit: '800088702' }));

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/régimen/);
    expect(insertDeCita(requests)).toBeUndefined();
  });

  it('un paciente nuevo sin nacimiento ni sexo no se da de alta a medias', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: false });

    const r = await driver.createAppointment(
      evento({ patientBirthDateIso: undefined, patientGender: undefined }),
    );

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/NOT NULL/);
    expect(insertDeCita(requests)).toBeUndefined();
  });

  it('sin mappingJson no escribe nada', async () => {
    const driver = new CntSanVicenteAnsermaDriver();
    const { pool } = fakePool();
    driver.useConnection(pool, undefined);

    await expect(driver.createAppointment(evento())).rejects.toThrow(
      /mappingJson/,
    );
  });
});

describe('createAppointment — alta de paciente', () => {
  it('si el paciente YA existe en el HIS, no lo vuelve a crear', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: true });
    await driver.createAppointment(evento());

    const altas = requests.filter((r) =>
      /INSERT INTO dbo\.PACIENTES/.test(r.sql),
    );
    expect(altas).toHaveLength(0);
  });

  it('si no existe, lo crea con historia = documento', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: false });
    await driver.createAppointment(evento());

    const alta = requests.find((r) =>
      /INSERT INTO dbo\.PACIENTES/.test(r.sql),
    )!;
    // Confirmado en Fase 0: la historia ES el documento, en el 100% de los
    // 78.654 pacientes del hospital.
    expect(alta.params.hist).toBe('1122334455');
    expect(alta.params.docu).toBe('1122334455');
    expect(alta.params.sexo).toBe(1); // M — confirmado contra ESEHSVP
  });

  // 🚨 Este test afirmaba lo contrario y por eso el defecto pasó: daba por
  // bueno meter el nombre completo recortado a 60 en `NO_NOMB_PAC`, que en el
  // hospital es varchar(20) y solo guarda el PRIMER NOMBRE. En producción ese
  // INSERT habría fallado con el error 8152 para casi todos los pacientes.
  it('parte el nombre en las cuatro columnas del HIS', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: false });
    await driver.createAppointment(
      evento({ patientFullName: 'JORGE ANDRES TABORDA RUIZ' }),
    );

    const alta = requests.find((r) =>
      /INSERT INTO dbo\.PACIENTES/.test(r.sql),
    )!;
    expect(alta.params.nomb).toBe('JORGE');
    expect(alta.params.sgno).toBe('ANDRES');
    expect(alta.params.prap).toBe('TABORDA');
    expect(alta.params.sgap).toBe('RUIZ');
  });

  it('cada columna se recorta a SU ancho real, no a uno inventado', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: false });
    await driver.createAppointment(
      evento({ patientFullName: `${'N'.repeat(40)} ${'A'.repeat(40)}` }),
    );

    const alta = requests.find((r) =>
      /INSERT INTO dbo\.PACIENTES/.test(r.sql),
    )!;
    expect((alta.params.nomb as string).length).toBe(20); // NO_NOMB_PAC
    expect((alta.params.prap as string).length).toBe(30); // DE_PRAP_PAC
  });

  // 🪪 Iba `NU_TIPD_PAC = 0` fijo en el SQL: todo paciente nuevo quedaba con
  // cédula, también los niños (2026-12-27).
  describe('tipo de documento según la edad del día del alta', () => {
    afterEach(() => jest.useRealTimers());

    const tipoDelAlta = async (nacimiento: string) => {
      // 20:00 del 27-dic en Bogotá son las 01:00 UTC del 28: cuenta el día del
      // hospital, no el de UTC.
      jest.useFakeTimers({ now: new Date('2026-12-28T01:00:00.000Z') });
      const { driver, requests } = conDriver({ pacienteExiste: false });
      const r = await driver.createAppointment(
        evento({ patientBirthDateIso: nacimiento }),
      );
      const alta = requests.find((q) =>
        /INSERT INTO dbo\.PACIENTES/.test(q.sql),
      );
      return { r, alta };
    };

    it('el valor va por parámetro, no fijo en el SQL', async () => {
      const { alta } = await tipoDelAlta('1985-03-15T00:00:00.000Z');
      expect(alta!.sql).toMatch(/VALUES \(@hist, @docu, @tipd,/);
      expect(alta!.params.tipd).toBe(0); // CC
    });

    it('un niño de 4 años queda con registro civil', async () => {
      const { alta } = await tipoDelAlta('2022-05-10T00:00:00.000Z');
      expect(alta!.params.tipd).toBe(2); // RC
    });

    it('un joven de 15 años queda con tarjeta de identidad', async () => {
      const { alta } = await tipoDelAlta('2011-08-20T00:00:00.000Z');
      expect(alta!.params.tipd).toBe(1); // TI
    });

    it('cumple 18 el 28-dic: a las 20:00 del 27 en Bogotá todavía es TI', async () => {
      const { alta } = await tipoDelAlta('2008-12-28T00:00:00.000Z');
      expect(alta!.params.tipd).toBe(1);
    });

    it('con un nacimiento ilegible no crea el paciente ni la cita', async () => {
      const { r, alta } = await tipoDelAlta('no-es-fecha');
      expect(r.success).toBe(false);
      // El texto que la API reconoce como rechazo definitivo: el chat le
      // vuelve a pedir el dato (apps/api/src/mirror/rechazo-del-his.ts).
      expect(r.message).toMatch(
        /no existe en el HIS y faltan datos para darlo de alta/,
      );
      expect(alta).toBeUndefined();
    });
  });

  it('escribe las cuatro columnas de nombre, no solo una', async () => {
    const { driver, requests } = conDriver({ pacienteExiste: false });
    await driver.createAppointment(evento());

    const alta = requests.find((r) =>
      /INSERT INTO dbo\.PACIENTES/.test(r.sql),
    )!;
    expect(alta.sql).toMatch(/NO_NOMB_PAC/);
    expect(alta.sql).toMatch(/NO_SGNO_PAC/);
    expect(alta.sql).toMatch(/DE_PRAP_PAC/);
    expect(alta.sql).toMatch(/DE_SGAP_PAC/);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// «Asignada Por» — el hospital pidió el 2026-08-23 marcar visualmente las
// citas de WhatsApp. `AUDITOR.AudUser` es exactamente esa columna en la app
// nativa (MAPEO_HIS.md §2.6): cada alta de CITAS_MEDICAS o PACIENTES queda
// registrada llamando a `PA_Ins_AUDITOR`, el mismo SP que usa el HIS.
//
// Deliberadamente best-effort: el permiso EXECUTE es un GRANT nuevo
// (sql/AGENIA_SYNC_SETUP.sql) que puede tardar en llegar a cada entorno, y
// una auditoría fallida NUNCA debe impedir agendar una cita.
// ══════════════════════════════════════════════════════════════════════════
describe('createAppointment — auditoría en AUDITOR ("Asignada Por")', () => {
  const auditoriaDe = (
    requests: { params: any; sql: string }[],
    tabla: 'CITAS_MEDICAS' | 'PACIENTES',
  ) =>
    requests.find(
      (r) => /EXEC dbo\.PA_Ins_AUDITOR/.test(r.sql) && r.params.tabla === tabla,
    );

  it('audita el alta de la cita con AudUser=AGENIA y la llave natural de la fila', async () => {
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());

    const aud = auditoriaDe(requests, 'CITAS_MEDICAS')!;
    expect(aud).toBeDefined();
    expect(aud.params.user).toBe('AGENIA');
    expect(aud.params.trans).toBe('1'); // 1 = INSERT, igual que la app nativa
    expect(aud.params.desc).toContain('médico=91-1');
    expect(aud.params.desc).toContain('hora=2026/09/03 07:00');
    expect(aud.params.desc).toContain('documento=1122334455');
    // Nunca el payload completo ni nada de la conversación de WhatsApp:
    expect(aud.params.desc).not.toMatch(/whatsapp/i);
  });

  it('la hora de AudFech la pone el reloj del HIS, no un Date del agente', async () => {
    // mssql serializa un Date en UTC: AUDITOR quedaba cinco horas adelante
    // de la cita (16:07:55 contra FE_ELAB_CIT 11:07:55, PRUEBAS 2026-10-03).
    // Con GETDATE() la auditoría y la cita salen del mismo reloj.
    const { driver, requests } = conDriver({ pacienteExiste: false });
    await driver.createAppointment(evento());

    for (const tabla of ['CITAS_MEDICAS', 'PACIENTES'] as const) {
      const aud = auditoriaDe(requests, tabla)!;
      expect(aud.sql).toMatch(/@ahora\s+datetime\s*=\s*GETDATE\(\)/i);
      expect(aud.sql).toMatch(/@AudFech\s*=\s*@ahora/);
      expect(aud.params).not.toHaveProperty('fech');
    }
  });

  it('audita el alta del paciente solo cuando el HIS no lo conocía', async () => {
    const { driver: driverNuevo, requests: reqNuevo } = conDriver({
      pacienteExiste: false,
    });
    await driverNuevo.createAppointment(evento());
    expect(auditoriaDe(reqNuevo, 'PACIENTES')).toBeDefined();

    const { driver: driverExiste, requests: reqExiste } = conDriver({
      pacienteExiste: true,
    });
    await driverExiste.createAppointment(evento());
    expect(auditoriaDe(reqExiste, 'PACIENTES')).toBeUndefined();
  });

  it('si el permiso sobre PA_Ins_AUDITOR falta, la cita se crea igual', async () => {
    // La prueba de que "best-effort" no es solo un comentario: con el GRANT
    // EXECUTE sin conceder (Msg 229 típico), createAppointment debe reportar
    // éxito de todas formas.
    const { driver, requests } = conDriver({
      auditError: {
        message: 'The EXECUTE permission was denied.',
        number: 229,
      },
    });
    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(true);
    expect(insertDeCita(requests)).toBeDefined(); // la cita SÍ quedó escrita
  });

  it('la falta de auditoría del paciente tampoco impide darlo de alta', async () => {
    const { driver, requests } = conDriver({
      pacienteExiste: false,
      auditError: {
        message: 'The EXECUTE permission was denied.',
        number: 229,
      },
    });
    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(true);
    const altaPaciente = requests.find((req) =>
      /INSERT INTO dbo\.PACIENTES/.test(req.sql),
    );
    expect(altaPaciente).toBeDefined();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 🚨 CITAS_ANULADAS NO es CITAS_MEDICAS con el sufijo cambiado. Le faltan
// cuatro columnas que la cita sí tiene, y el driver las nombraba: en el
// hospital ese INSERT fallaba con "Invalid column name" (error 207) y con él
// TODA cancelación — el paciente recibía "cancelada" por WhatsApp y el
// hospital se quedaba con la cita. Localmente pasaba porque el mock se había
// construido creyendo esa equivalencia y las había inventado.
//
// Esquema real confirmado en el bloque 28 (esquema-real.tsv).
// ══════════════════════════════════════════════════════════════════════════
describe('cancelAppointment — solo columnas que CITAS_ANULADAS tiene', () => {
  const INEXISTENTES = [
    'NU_ESTA_CIAN',
    'CD_CODI_CECO_CIAN',
    'CD_CODI_LUAT_CIAN',
    'FE_SOLI_CIAN',
  ];

  const sqlDeAnulacion = async () => {
    const { driver, requests } = conDriver();
    await driver.cancelAppointment({ ...evento(), op: 'CANCEL' });
    return requests.find((r) => /INSERT INTO dbo\.CITAS_ANULADAS/.test(r.sql))!
      .sql;
  };

  it.each(INEXISTENTES)(
    'no nombra %s: no existe en el hospital',
    async (col) => {
      expect(await sqlDeAnulacion()).not.toContain(col);
    },
  );

  // ══════════════════════════════════════════════════════════════════════
  // La asimetría de nulabilidad entre las dos tablas (bloque 29f).
  //
  // `NU_NUME_MOVI_CIT` admite nulos en CITAS_MEDICAS y NO los admite en
  // CITAS_ANULADAS. Es la ÚNICA columna del copiado con esa asimetría —
  // comprobado columna a columna contra `esquema-real.tsv`— y en el catálogo
  // vivo hay exactamente UNA fila así en 1.084.093. Basta esa una: sin el
  // COALESCE, cancelarla revienta con el error 515, la transacción se va
  // atrás entera, y el paciente ya recibió "cancelada" por WhatsApp mientras
  // el hospital conserva la cita. El fallo más caro que puede tener el
  // espejo, escondido en una fila entre un millón.
  // ══════════════════════════════════════════════════════════════════════
  it('🛡️ blinda NU_NUME_MOVI_CIT con COALESCE: el destino no admite nulos', async () => {
    const sql = await sqlDeAnulacion();

    expect(sql).toMatch(/COALESCE\(\s*NU_NUME_MOVI_CIT\s*,\s*0\s*\)/);
    // Y no se cuela la columna cruda por otro lado del SELECT.
    expect(sql).not.toMatch(/,\s*NU_NUME_MOVI_CIT\s*,/);
  });

  it('el 0 es el mismo valor que el driver escribe al crear la cita', async () => {
    // Si el relleno fuese otro número, el archivo diría que hubo un
    // movimiento que nunca existió.
    const { driver, requests } = conDriver();
    await driver.createAppointment(evento());
    const insert = requests.find((r) =>
      /INSERT INTO dbo\.CITAS_MEDICAS/.test(r.sql),
    )!.sql;

    expect(insert).toMatch(/NU_NUME_MOVI_CIT/);
    expect(await sqlDeAnulacion()).toContain('COALESCE(NU_NUME_MOVI_CIT, 0)');
  });

  it('sí archiva las columnas propias de la anulación', async () => {
    const sql = await sqlDeAnulacion();

    expect(sql).toContain('CD_CODI_MOTI_CIAN');
    expect(sql).toContain('TX_OBSE_CIAN');
  });

  it('conserva el resto de la cita en el archivo', async () => {
    // Es una tabla de auditoría: lo que no se copie, se pierde.
    const sql = await sqlDeAnulacion();

    for (const col of [
      'CD_CODI_MED_CIAN',
      'FE_HORA_CIAN',
      'NU_HIST_PAC_CIAN',
      'NU_NUME_CONV_CIAN',
      'DE_DESC_CIAN',
    ]) {
      expect(sql).toContain(col);
    }
  });
});

describe('createAppointment — colisión de cupo en el HIS', () => {
  it('una violación de PK se reporta como cupo ya ocupado, no como error genérico', async () => {
    // La PK es (médico, hora, estado): que reviente es el detector natural de
    // que el hospital ya vendió ese cupo. La política de este hospital es que
    // el HIS gana.
    const { driver } = conDriver({
      error: Object.assign(new Error('PK'), { number: 2627 }),
    });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/ya está ocupado en el HIS/);
    expect(r.message).toContain('2026/09/03 07:00');
  });

  it('un error que NO es de PK se propaga: no se disfraza de conflicto', async () => {
    const { driver } = conDriver({
      error: Object.assign(new Error('se cayó la red'), { number: 10054 }),
    });

    await expect(driver.createAppointment(evento())).rejects.toThrow(
      /se cayó la red/,
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Cancelar = DELETE de CITAS_MEDICAS + INSERT en CITAS_ANULADAS, en UNA
// transacción. No es un cambio de estado en sitio: lo confirmó el hospital
// ejecutando una cancelación real desde su aplicación.
// ══════════════════════════════════════════════════════════════════════════
const eventoCancel = (over: Partial<CanonicalChangeEvent['payload']> = {}) => ({
  ...evento(over),
  op: 'CANCEL' as const,
});

const sqlDe = (requests: { sql: string }[], patron: RegExp) =>
  requests.find((r) => patron.test(r.sql));

describe('cancelAppointment', () => {
  it('copia la cita a CITAS_ANULADAS y la borra de CITAS_MEDICAS', async () => {
    const { driver, requests } = conDriver();

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(true);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeDefined();
    expect(sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)).toBeDefined();
  });

  it('las dos escrituras van en una transacción que se confirma', async () => {
    // Borrar la cita sin dejar el registro de auditoría le rompería los
    // reportes al hospital: las dos cosas, o ninguna.
    const { driver, tx } = conDriver();

    await driver.cancelAppointment(eventoCancel());

    expect(tx.begun).toBe(true);
    expect(tx.committed).toBe(true);
    expect(tx.rolledBack).toBe(false);
  });

  it('el orden importa: primero copia, después borra', async () => {
    const { driver, requests } = conDriver();
    await driver.cancelAppointment(eventoCancel());

    const iCopia = requests.findIndex((r) =>
      /INSERT INTO dbo\.CITAS_ANULADAS/.test(r.sql),
    );
    const iBorra = requests.findIndex((r) =>
      /DELETE FROM dbo\.CITAS_MEDICAS/.test(r.sql),
    );
    expect(iCopia).toBeLessThan(iBorra);
  });

  it('usa el motivo que el hospital pidió (WB) y una observación legible', async () => {
    const { driver, requests } = conDriver();
    await driver.cancelAppointment(eventoCancel());

    const copia = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)!;
    expect((copia as any).params.moti).toBe('WB');
    expect((copia as any).params.obse).toMatch(/WhatsApp/);
  });

  it('la observación nombra el canal donde se agendó la cita', async () => {
    const tg = conDriver();
    await tg.driver.cancelAppointment(eventoCancel({ origin: 'TELEGRAM' }));
    expect(
      (sqlDe(tg.requests, /INSERT INTO dbo\.CITAS_ANULADAS/) as any).params
        .obse,
    ).toBe('Cancelada por el paciente vía Telegram');

    const wa = conDriver();
    await wa.driver.cancelAppointment(eventoCancel({ origin: 'WHATSAPP' }));
    expect(
      (sqlDe(wa.requests, /INSERT INTO dbo\.CITAS_ANULADAS/) as any).params
        .obse,
    ).toBe('Cancelada por el paciente vía WhatsApp');
  });

  it('identifica la cita por médico y hora, que es su clave en el HIS', async () => {
    const { driver, requests } = conDriver();
    await driver.cancelAppointment(eventoCancel());

    const copia = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)! as any;
    expect(copia.params.med).toBe('91-1');
    expect(copia.params.hora).toBe('2026/09/03 07:00');
  });

  it('solo toca la fila VIVA (estado 0): un médico+hora puede tener también una ya atendida', async () => {
    // La PK es (médico, hora, ESTADO): el desenlace de atención libera la
    // tupla (médico, hora, 0) con un UPDATE en sitio, y esa hora se puede
    // volver a agendar — coexisten entonces dos filas reales para el mismo
    // médico+hora. Sin filtrar por estado, cancelar la cita nueva copiaba Y
    // BORRABA también la ya atendida: un paciente atendido desaparecía de la
    // historia del hospital por la cancelación de otro.
    const { driver, requests } = conDriver();
    await driver.cancelAppointment(eventoCancel());

    const copia = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)!;
    const borra = sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)!;
    expect(copia.sql).toMatch(/NU_ESTA_CIT\s*=\s*0/);
    expect(borra.sql).toMatch(/NU_ESTA_CIT\s*=\s*0/);
  });

  // ──────────────────────────────────────────────────────────────────
  // 🕐 La misma hora escrita distinto (2026-10-22): «07:10» o «7:10». Antes, si el
  // hospital la tenía sin el cero, la búsqueda exacta no la encontraba: «no
  // estaba», la cancelación salía como hecha y el hospital conservaba la cita.
  // ──────────────────────────────────────────────────────────────────
  it('🕐 la hora guardada sin el cero («7:00») se encuentra igual, y se copia y borra TAL CUAL está guardada', async () => {
    const { driver, requests } = conDriver({
      citaViva: null, // la búsqueda exacta de «07:00» no la encuentra
      citasDelDia: [{ hora: '2026/09/03 7:00', hist: '1122334455' }],
    });

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(true);
    const copia = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/) as any;
    const borra = sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/) as any;
    expect(copia.params.hora).toBe('2026/09/03 7:00');
    expect(borra.params.hora).toBe('2026/09/03 7:00');
    expect(borra.params.hist).toBe('1122334455');
  });

  it('🕐 con la misma hora pero de OTRO paciente, no se toca nada', async () => {
    const { driver, requests } = conDriver({
      citaViva: null,
      citasDelDia: [{ hora: '2026/09/03 7:00', hist: '999999' }],
    });

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(false);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeUndefined();
    expect(sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)).toBeUndefined();
  });

  it('🕐 una ficha sin hora o de otra hora ese día no se toma por la cita', async () => {
    const { driver, requests } = conDriver({
      citaViva: null,
      citasDelDia: [
        { hora: '2026/09/03 1', hist: '1122334455' },
        { hora: '2026/09/03 7:20', hist: '1122334455' },
      ],
    });

    const r = await driver.cancelAppointment(eventoCancel());

    // Nada con la misma hora: «no estaba», como siempre (éxito sin escribir).
    expect(r.success).toBe(true);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeUndefined();
    expect(sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)).toBeUndefined();
  });

  it('si la cita ya no está, es éxito: reintentar no cambiaría nada', async () => {
    // O el hospital ya la canceló por su lado, o nunca llegó a escribirse. En
    // los dos casos el resultado deseado ya se cumple.
    const { driver, tx } = conDriver({ filasAnuladas: 0 });

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(true);
    expect(r.message).toMatch(/ya no existía/);
    expect(tx.committed).toBe(false);
    expect(tx.rolledBack).toBe(true);
  });

  it('sin médico u hora no toca la base', async () => {
    const { driver, requests } = conDriver();

    const r = await driver.cancelAppointment(
      eventoCancel({ startTimeIso: undefined }),
    );

    expect(r.success).toBe(false);
    expect(requests).toHaveLength(0);
  });

  // ── 🛡️ Solo la cita del MISMO paciente (2026-10-15) ──────────────────────

  it('antes de borrar lee la cita viva CON BLOQUEO, y es lo primero que hace', async () => {
    const { driver, requests } = conDriver();
    await driver.cancelAppointment(eventoCancel());
    expect(requests[0].sql).toMatch(
      /SELECT NU_HIST_PAC_CIT hist, NU_NUME_CONV_CIT conv\s+FROM dbo\.CITAS_MEDICAS WITH \(UPDLOCK, ROWLOCK, HOLDLOCK\)/,
    );
    expect(requests[0].sql).toMatch(/NU_ESTA_CIT\s*=\s*0/);
  });

  it('🛡️ si en el hospital esa hora es de OTRO paciente, no copia ni borra nada: rechazo del HIS', async () => {
    const { driver, requests, tx } = conDriver({
      citaViva: { hist: '99887766' },
    });

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
    expect(r.message).toMatch(/otro paciente/);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeUndefined();
    expect(sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)).toBeUndefined();
    expect(tx.committed).toBe(false);
    expect(tx.rolledBack).toBe(true);
  });

  it('el documento se compara sin relleno ni ceros a la izquierda, y el borrado repite el valor GUARDADO', async () => {
    const guardado = '001122334455  ';
    const { driver, requests } = conDriver({ citaViva: { hist: guardado } });

    const r = await driver.cancelAppointment(eventoCancel());

    expect(r.success).toBe(true);
    const copia = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)! as any;
    const borra = sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)! as any;
    expect(copia.params.hist).toBe(guardado);
    expect(borra.params.hist).toBe(guardado);
    expect(copia.sql).toMatch(/NU_HIST_PAC_CIT = @hist/);
    expect(borra.sql).toMatch(/NU_HIST_PAC_CIT = @hist/);
  });

  it('sin cita viva a esa hora es éxito y no escribe nada', async () => {
    const { driver, requests, tx } = conDriver({ citaViva: null });
    const r = await driver.cancelAppointment(eventoCancel());
    expect(r.success).toBe(true);
    expect(r.message).toMatch(/ya no existía/);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeUndefined();
    expect(tx.committed).toBe(false);
  });

  it('🛡️ una cita del HIS sin documento válido no se toma por del paciente', async () => {
    const { driver, requests } = conDriver({ citaViva: { hist: '0000' } });
    const r = await driver.cancelAppointment(eventoCancel());
    expect(r.rechazoDelHis).toBe(true);
    expect(sqlDe(requests, /DELETE FROM dbo\.CITAS_MEDICAS/)).toBeUndefined();
  });

  it('🛡️ sin documento del paciente no toca la base', async () => {
    const { driver, requests } = conDriver();
    const r = await driver.cancelAppointment(
      eventoCancel({ patientDocument: undefined }),
    );
    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBeUndefined();
    expect(requests).toHaveLength(0);
  });
});

describe('rescheduleAppointment', () => {
  const eventoResched = () => ({
    ...evento({
      startTimeIso: '2026-09-03T13:00:00.000Z', // nuevo: 08:00 Bogotá
      endTimeIso: '2026-09-03T13:20:00.000Z',
      previousStartTimeIso: '2026-09-03T12:20:00.000Z', // anterior: 07:20
      previousDoctorExternalKey: '76',
    }),
    op: 'UPDATE' as const,
  });

  it('anula el cupo ANTERIOR y crea el nuevo', async () => {
    const { driver, requests } = conDriver();

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(true);
    const anulada = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)! as any;
    expect(anulada.params.med).toBe('76'); // el médico ANTERIOR
    expect(anulada.params.hora).toBe('2026/09/03 07:20'); // la hora ANTERIOR
    expect(insertDeCita(requests)!.hora).toBe('2026/09/03 08:00'); // la nueva
  });

  it('la observación distingue reagendar de cancelar', async () => {
    // Sin esto, cada cambio de hora sumaría una anulación y le inflaría al
    // hospital su tasa de cancelación, que hoy es del 8-9%.
    const { driver, requests } = conDriver();
    await driver.rescheduleAppointment(eventoResched());

    const anulada = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)! as any;
    expect(anulada.params.obse).toMatch(/Reagendada/);
  });

  it('reagendar por Telegram: observación y marca de la cita nueva de Telegram', async () => {
    const { driver, requests } = conDriver();
    await driver.rescheduleAppointment({
      ...eventoResched(),
      payload: { ...eventoResched().payload, origin: 'TELEGRAM' },
    });

    const anulada = sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)! as any;
    expect(anulada.params.obse).toBe('Reagendada por el paciente vía Telegram');
    expect(insertDeCita(requests)!.desc).toBe('ASIGNADA POR TELEGRAM');
  });

  it('sin el cupo anterior NO borra nada: no adivina cuál era', async () => {
    const { driver, requests } = conDriver();

    const r = await driver.rescheduleAppointment({
      ...evento(),
      op: 'UPDATE' as const,
    });

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/cupo anterior/);
    expect(requests).toHaveLength(0);
  });

  // ══════════════════════════════════════════════════════════════════════
  // Reagendar es MOVER, y mover es una sola cosa o ninguna.
  //
  // Antes la anulación hacía `commit` y solo DESPUÉS se intentaba el alta,
  // fuera de la transacción. Si el alta fallaba, el paciente se quedaba sin
  // NINGUNA cita —la vieja borrada, la nueva nunca escrita— mientras AgenIA
  // creía haberla movido. Ninguna de las pruebas de arriba lo detectaba:
  // todas miran el camino feliz.
  // ══════════════════════════════════════════════════════════════════════
  it('si el médico no tiene turno el día nuevo, la cita anterior NO se borra', async () => {
    const { driver, requests, tx } = conDriver({ turno: null });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/la cita anterior sigue en pie/);
    expect(tx.rolledBack).toBe(true);
    expect(tx.committed).toBe(false);
    // Y no queda ninguna cita nueva a medias.
    expect(insertDeCita(requests)).toBeUndefined();
  });

  it('si el cupo nuevo ya está vendido en el HIS, tampoco se pierde la anterior', async () => {
    // Colisión de PK: el hospital vendió ese cupo entre que AgenIA lo ofreció
    // y el agente llegó a escribirlo. Es el caso más probable de todos.
    const { driver, tx } = conDriver({ error: { number: 2627 } });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.message).toMatch(/ya está ocupado/);
    expect(tx.rolledBack).toBe(true);
    expect(tx.committed).toBe(false);
    // 🏥 H10: es un rechazo DEFINITIVO del HIS, y se dice. La API devuelve la
    // cita a su hora anterior y el bot le ofrece otra al paciente.
    expect(r.rechazoDelHis).toBe(true);
  });

  it('🏥 H10/H11: la hora nueva se cruza con otra cita → rechazo DEFINITIVO, la anterior sigue', async () => {
    // Nueva 08:00 de 20 min; el HIS tiene una de 07:50 de 20 min ese día.
    const { driver, requests, tx } = conDriver({
      citasDelDia: [{ hora: '2026/09/03 07:50', dura: 20 }],
    });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
    expect(r.message).toMatch(/la cita anterior sigue en pie/);
    expect(r.message).toContain(
      'se cruza con otra cita del HIS (07:50, 20 min)',
    );
    expect(insertDeCita(requests)).toBeUndefined();
    expect(tx.rolledBack).toBe(true);
    expect(tx.committed).toBe(false);
  });

  // Hasta el 2026-10-29 «médico sin turno ese día» no contaba como rechazo
  // definitivo y se reintentaba diez veces; reintentar no crea el turno.
  it('médico sin turno el día nuevo: rechazo definitivo, la cita vuelve a su hora anterior', async () => {
    const { driver } = conDriver({ turno: null });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
  });

  it('hora nueva fuera del turno: rechazo definitivo, la cita vuelve a su hora anterior', async () => {
    const { driver, requests } = conDriver({ horaFueraDelTurno: true });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
    expect(insertDeCita(requests)).toBeUndefined();
  });

  it('anulación y alta viajan en la MISMA transacción, y se confirma una sola vez', async () => {
    const { driver, requests, tx } = conDriver();

    await driver.rescheduleAppointment(eventoResched());

    const iAlta = requests.findIndex((r) =>
      /INSERT INTO dbo\.CITAS_MEDICAS/.test(r.sql),
    );
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeDefined();
    expect(iAlta).toBeGreaterThanOrEqual(0);
    expect(tx.begun).toBe(true);
    expect(tx.committed).toBe(true);
    expect(tx.rolledBack).toBe(false);
    // Lo que de verdad distingue el arreglo del defecto: el commit vino
    // DESPUÉS del alta, no antes. Con el código anterior se confirmaba la
    // anulación y solo entonces se intentaba escribir la cita nueva.
    expect(tx.escriturasAlConfirmar).toBeGreaterThan(iAlta);
  });

  it('el alta nueva reusa createAppointment: mismas reglas de convenio', async () => {
    const { driver, requests } = conDriver();
    await driver.rescheduleAppointment({
      ...eventoResched(),
      payload: {
        ...eventoResched().payload,
        epsNit: '900156264',
        patientRegime: 'CONTRIBUTIVO',
      },
    });

    expect(insertDeCita(requests)!.conv).toBe(473);
  });

  // ══════════════════════════════════════════════════════════════════════
  // 💳 Cambiar la fecha no cambia quién paga (2026-11-17).
  //
  // El 3-nov una paciente de Sura subsidiado cambió por el chat la fecha de su
  // cita del hospital. Esa cita no tiene EPS en AgenIA, así que la nueva salió
  // de resolveConvenio como PARTICULARES (26), y no asistió.
  // ══════════════════════════════════════════════════════════════════════
  it('💳 cita del hospital (sin EPS en AgenIA): la nueva conserva el convenio de la que se mueve', async () => {
    const { driver, requests } = conDriver({
      citaViva: { hist: '1122334455', conv: 467 },
    });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(true);
    expect(insertDeCita(requests)!.conv).toBe(467);
  });

  it('💳 la hora guardada de otra forma ("7:20"): también conserva su convenio', async () => {
    const { driver, requests } = conDriver({
      citaViva: null,
      citasDelDia: [{ hora: '2026/09/03 7:20', hist: '1122334455', conv: 467 }],
    });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(true);
    expect(insertDeCita(requests)!.conv).toBe(467);
  });

  it('💳 con EPS en AgenIA el convenio se calcula como siempre, aunque la anterior tuviera otro', async () => {
    const { driver, requests } = conDriver({
      citaViva: { hist: '1122334455', conv: 283 },
    });
    await driver.rescheduleAppointment({
      ...eventoResched(),
      payload: {
        ...eventoResched().payload,
        epsNit: '900156264',
        patientRegime: 'CONTRIBUTIVO',
      },
    });

    expect(insertDeCita(requests)!.conv).toBe(473);
  });

  it('💳 sin EPS y sin cita anterior en el hospital: no hay de dónde sacarlo, queda particular', async () => {
    const { driver, requests } = conDriver({ citaViva: null });

    await driver.rescheduleAppointment(eventoResched());

    expect(insertDeCita(requests)!.conv).toBe(26);
  });

  it('💳 un alta suelta no se entera: sin EPS sigue siendo particular', async () => {
    const { driver, requests } = conDriver({
      citaViva: { hist: '1122334455', conv: 467 },
    });

    await driver.createAppointment(evento());

    expect(insertDeCita(requests)!.conv).toBe(26);
  });

  it('🛡️ si la cita ANTERIOR en el hospital es de otro paciente, no borra ni crea nada: rechazo del HIS', async () => {
    const { driver, requests, tx } = conDriver({
      citaViva: { hist: '99887766' },
    });

    const r = await driver.rescheduleAppointment(eventoResched());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
    expect(sqlDe(requests, /INSERT INTO dbo\.CITAS_ANULADAS/)).toBeUndefined();
    expect(insertDeCita(requests)).toBeUndefined();
    expect(tx.committed).toBe(false);
    expect(tx.rolledBack).toBe(true);
  });

  it('si la cita anterior ya no estaba en el hospital, igual crea la nueva', async () => {
    const { driver, requests } = conDriver({ citaViva: null });
    const r = await driver.rescheduleAppointment(eventoResched());
    expect(r.success).toBe(true);
    expect(insertDeCita(requests)!.hora).toBe('2026/09/03 08:00');
  });

  it('🛡️ sin documento del paciente no toca la base', async () => {
    const { driver, requests } = conDriver();
    const r = await driver.rescheduleAppointment({
      ...eventoResched(),
      payload: { ...eventoResched().payload, patientDocument: undefined },
    });
    expect(r.success).toBe(false);
    expect(requests).toHaveLength(0);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// detectChanges — instantánea diferencial.
//
// Es la pieza que evita la sobreventa: si el hospital vende un cupo por su
// lado y AgenIA no se entera, el chatbot lo sigue ofreciendo. Un fallo aquí
// no da error, solo silencio, así que se prueba caso por caso.
// ══════════════════════════════════════════════════════════════════════════
const filaHis = (over: Record<string, unknown> = {}) => {
  const fila = {
    med: '76',
    hora: '2026/09/03 07:00',
    estado: 0,
    servicio: 'S39141-1',
    hist: '9696544',
    dura: 20,
    descripcion: '',
    ...over,
  };
  // `fecha` es FE_FECH_CIT en fecha local: lo que el driver usa para saber si
  // una fila está dentro de la ventana. Se deriva de la hora salvo que la
  // prueba la fije aparte.
  return { fecha: String(fila.hora).slice(0, 10).replace(/\//g, '-'), ...fila };
};

const conCitasEspiadas = (filas: Record<string, unknown>[]) => {
  const requests: { params: Record<string, unknown>; sql: string }[] = [];
  const driver = new CntSanVicenteAnsermaDriver();
  const pool: any = {
    request: () => {
      const params: Record<string, unknown> = {};
      const req: any = {
        input(nombre: string, _tipo: unknown, valor: unknown) {
          params[nombre] = valor;
          return req;
        },
        async query(sqlText: string) {
          requests.push({ params, sql: sqlText });
          return { recordset: filas };
        },
      };
      return req;
    },
  };
  driver.useConnection(pool, MAPPING);
  return { driver, requests };
};

const conCitas = (filas: Record<string, unknown>[]) =>
  conCitasEspiadas(filas).driver;

// Reloj congelado: la ventana de vigilancia se calcula desde "ahora", así que
// sin esto las pruebas caducarían solas a los 90 días.
const AHORA = '2026-09-01T15:00:00.000Z'; // 10:00 en Bogotá
const VENTANA = { desde: '2026-09-01', hasta: '2026-11-30' }; // +90 días

/** Una foto previa con la forma que persiste el agente. */
const foto = (
  filas: Record<string, Partial<Record<string, unknown>>>,
  ventana: { desde: string; hasta: string } | null = VENTANA,
) => ({
  ...(ventana ? { ventana } : {}),
  filas: Object.fromEntries(
    Object.entries(filas).map(([clave, campos]) => [
      clave,
      {
        e: 0,
        s: null,
        h: null,
        d: null,
        propia: false,
        // Por defecto, la fecha de la propia clave `${médico}|${hora}`.
        f: clave
          .slice(clave.indexOf('|') + 1)
          .slice(0, 10)
          .replace(/\//g, '-'),
        ...campos,
      },
    ]),
  ),
});

describe('detectChanges', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(AHORA) });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('la PRIMERA lectura no emite nada: solo toma la línea base', async () => {
    // Sin instantánea previa no se sabe qué cambió. Reportar todo como nuevo
    // duplicaría la agenda entera del hospital dentro de AgenIA.
    const driver = conCitas([filaHis()]);

    const r = await driver.detectChanges(null);

    expect(r.events).toHaveLength(0);
    expect(Object.keys((r.nextCursor as any).filas)).toEqual([
      '76|2026/09/03 07:00',
    ]);
  });

  it('sin cambios entre dos lecturas, no emite nada', async () => {
    const driver = conCitas([filaHis()]);
    const base = await driver.detectChanges(null);

    const r = await driver.detectChanges(base.nextCursor);

    expect(r.events).toHaveLength(0);
  });

  it('una cita NUEVA del hospital se reporta como alta', async () => {
    const driver = conCitas([filaHis(), filaHis({ hora: '2026/09/03 09:00' })]);

    const r = await driver.detectChanges(
      foto({ '76|2026/09/03 07:00': {} }) as any,
    );

    expect(r.events).toHaveLength(1);
    expect(r.events[0].op).toBe('INSERT');
    expect(r.events[0].payload.startTimeIso).toBe('2026-09-03T14:00:00.000Z');
  });

  it('una cita que DESAPARECE es una cancelación', async () => {
    // Cancelar borra la fila de CITAS_MEDICAS: no hay estado que consultar,
    // solo la ausencia.
    const driver = conCitas([]);

    const r = await driver.detectChanges(
      foto({
        '76|2026/09/03 07:00': { s: 'S39141-1', h: '9696544', d: 20 },
      }) as any,
    );

    expect(r.events).toHaveLength(1);
    expect(r.events[0].op).toBe('CANCEL');
    expect(r.events[0].payload.doctorExternalKey).toBe('76');
  });

  it('un cambio de estado es un desenlace de atención', async () => {
    const driver = conCitas([filaHis({ estado: 1 })]);

    const r = await driver.detectChanges(
      foto({ '76|2026/09/03 07:00': {} }) as any,
    );

    expect(r.events[0].op).toBe('ATTENDANCE');
    // 🌐 Traducido al vocabulario de AgenIA, no el código crudo del HIS.
    // Esta prueba afirmaba `'1'` — el valor que el driver mandaba y que
    // `Appointment.attendanceStatus` (enum de Prisma) nunca podría aceptar.
    expect(r.events[0].payload.attendanceStatus).toBe('ATTENDED');
  });

  it('el estado 2 se reporta como inasistencia', async () => {
    // ⚠️ Esta prueba afirmaba lo contrario —que el 2 NO se reportaba— y por
    // eso el desenlace del 14,6 % de las citas del hospital no llegaba nunca
    // a AgenIA. Se invirtió el 2026-09-07 con la sección I medida contra
    // ESEHSVP: el 2 es una inasistencia (ver `desenlaceDeAtencion`).
    const driver = conCitas([filaHis({ estado: 2 })]);

    const r = await driver.detectChanges(
      foto({ '76|2026/09/03 07:00': {} }) as any,
    );

    expect(r.events).toHaveLength(1);
    expect(r.events[0].op).toBe('ATTENDANCE');
    expect(r.events[0].payload.attendanceStatus).toBe('NO_SHOW');
  });

  it('un estado que nadie conoce sigue sin reportarse, y se avisa', async () => {
    // El catálogo del fabricante es 0/1/2/3 y el 3 no existe en esta base.
    // Ante cualquier valor inesperado la regla vieja sigue en pie: callar y
    // dejar rastro, nunca inventarle una asistencia a un paciente.
    const avisos = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const driver = conCitas([filaHis({ estado: 7 })]);

    const r = await driver.detectChanges(
      foto({ '76|2026/09/03 07:00': {} }) as any,
    );

    expect(r.events).toEqual([]);
    expect(avisos).toHaveBeenCalledWith(
      expect.stringMatching(/sin significado confirmado/),
    );
    avisos.mockRestore();
  });

  // 🔁 ANTI-ECO: sin esto, cada cita que el agente escribe volvería como
  // "alta del hospital" en la siguiente vuelta, y AgenIA la aplicaría sobre
  // sí misma en bucle.
  it('una cita que escribió el propio agente NO se reporta como alta', async () => {
    const driver = conCitas([
      filaHis({ descripcion: 'ASIGNADA POR WHATSAPP' }),
    ]);

    const r = await driver.detectChanges(foto({}) as any);

    expect(r.events).toHaveLength(0);
  });

  it('...pero SÍ entra a la instantánea, para detectar si el hospital la cancela', async () => {
    const driver = conCitas([
      filaHis({ descripcion: 'ASIGNADA POR WHATSAPP' }),
    ]);
    const base = await driver.detectChanges(foto({}) as any);

    // El hospital la cancela: desaparece.
    const vacio = conCitas([]);
    const r = await vacio.detectChanges(base.nextCursor);

    expect(r.events).toHaveLength(1);
    expect(r.events[0].op).toBe('CANCEL');
  });

  it('el eventId es estable para la misma observación (idempotencia)', async () => {
    const driver = conCitas([filaHis({ hora: '2026/09/03 09:00' })]);
    const previo = foto({}) as any;

    const a = await driver.detectChanges(previo);
    const b = await driver.detectChanges(previo);

    expect(a.events[0].eventId).toBe(b.events[0].eventId);
  });

  it('reporta varios cambios de distinto tipo en la misma vuelta', async () => {
    const driver = conCitas([
      filaHis({ hora: '2026/09/03 09:00' }), // nueva
      filaHis({ hora: '2026/09/03 10:00', estado: 1 }), // cambió estado
    ]);

    const r = await driver.detectChanges(
      foto({
        '76|2026/09/03 10:00': {},
        '76|2026/09/03 11:00': {}, // desapareció
      }) as any,
    );

    expect(r.events.map((e) => e.op).sort()).toEqual([
      'ATTENDANCE',
      'CANCEL',
      'INSERT',
    ]);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// La ventana de vigilancia.
//
// Aquí vivía el peor defecto del espejo: una ventana que se mueve hace
// desaparecer filas sin que nadie las toque, y eso se reportaba como
// cancelación. En AgenIA se traducía en citas canceladas a pacientes que las
// tenían, y en cupos revendidos que el HIS después rechazaba por PK.
//
// Ninguna de estas pruebas habría fallado antes por mirar el SQL: fallan por
// mirar el reloj.
// ══════════════════════════════════════════════════════════════════════════
describe('detectChanges — la ventana que se mueve', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(AHORA) });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('la ventana arranca HOY y se pide en fecha local, no como instante', async () => {
    // El filtro era `FE_FECH_CIT >= new Date()`, y mssql serializa el Date en
    // UTC: el día en curso quedaba SIEMPRE fuera, así que una cita que el
    // hospital cancelaba hoy para hoy no se detectaba nunca.
    const { driver, requests } = conCitasEspiadas([]);

    await driver.detectChanges(null);

    expect(requests[0].params.desde).toBe('20260901'); // hoy, incluido
    // Borde superior EXCLUSIVO: el día siguiente al +90, para que `< @hasta`
    // siga incluyendo el día 90 como lo hacía el BETWEEN.
    expect(requests[0].params.hasta).toBe('20261201');
    // 🔎 La consulta caliente: la columna SIN envolver, para que el índice que
    // el hospital tiene sobre FE_FECH_CIT (bloque 29a) se pueda usar sobre una
    // tabla de 1.084.093 filas.
    expect(requests[0].sql).toMatch(
      /FE_FECH_CIT >= @desde AND FE_FECH_CIT < @hasta/,
    );
  });

  it('a las 20:13 de Bogotá NO se cancela la agenda del día siguiente', async () => {
    // El caso real: a partir de las 19:00 locales, el borde de la ventana
    // llegaba al servidor ya en la fecha de mañana (20:13 en Bogotá viajaba
    // como `2026-09-02 01:13`), y toda la agenda del día siguiente salía de la
    // foto de golpe. Eran ~235 pacientes por noche.
    const manana = filaHis({ hora: '2026/09/02 08:00' });
    const base = await conCitas([manana]).detectChanges(null);

    jest.setSystemTime(new Date('2026-09-02T01:13:00.000Z')); // 20:13 en Bogotá
    const r = await conCitas([manana]).detectChanges(base.nextCursor);

    expect(r.events).toEqual([]);
  });

  it('al cambiar el día, la agenda de ayer no se reporta como cancelada', async () => {
    const ayer = filaHis({ hora: '2026/09/01 08:00' });
    const base = await conCitas([ayer]).detectChanges(null);

    // Un día después la cita ya no entra en la ventana: no está cancelada,
    // simplemente ya pasó.
    jest.setSystemTime(new Date('2026-09-02T15:00:00.000Z'));
    const r = await conCitas([]).detectChanges(base.nextCursor);

    expect(r.events).toEqual([]);
  });

  it('una cita que entra por el borde lejano no es un alta del hospital', async () => {
    // Existía desde antes; lo que cambió es hasta dónde miramos. Su cupo lo
    // cierra `fetchAvailability`, que sí barre esas fechas.
    // La ventana de hoy llega al 30/11; la de mañana, al 01/12.
    const lejana = filaHis({ hora: '2026/12/01 08:00' });
    const base = await conCitas([]).detectChanges(null);

    jest.setSystemTime(new Date('2026-09-02T15:00:00.000Z')); // la ventana avanza
    const r = await conCitas([lejana]).detectChanges(base.nextCursor);

    expect(r.events).toEqual([]);
  });

  it('dentro de la franja común, una cancelación de verdad SÍ se reporta', async () => {
    // El contrapunto imprescindible: si silenciar los bordes silenciara
    // también las cancelaciones reales, el arreglo sería peor que el defecto.
    const cita = filaHis({ hora: '2026/09/10 08:00' });
    const base = await conCitas([cita]).detectChanges(null);

    jest.setSystemTime(new Date('2026-09-02T15:00:00.000Z'));
    const r = await conCitas([]).detectChanges(base.nextCursor);

    expect(r.events.map((e) => e.op)).toEqual(['CANCEL']);
  });

  it('un cursor de la versión anterior no cancela nada en su primera vuelta', async () => {
    // Al desplegar esto, el `state.json` de la VM trae la forma vieja: filas
    // sueltas, sin ventana. Sin saber qué fechas cubría no se puede afirmar
    // que algo desapareció, y equivocarse aquí es cancelarle la cita a un
    // paciente. Las altas sí siguen: ocupan cupos, nunca los liberan.
    const cursorViejo = {
      '76|2026/09/10 08:00': { e: 0, s: null, h: null, d: null, propia: false },
    };

    const r = await conCitas([
      filaHis({ hora: '2026/09/11 09:00' }),
    ]).detectChanges(cursorViejo as any);

    expect(r.events.map((e) => e.op)).toEqual(['INSERT']);
    expect((r.nextCursor as any).ventana).toEqual(VENTANA);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// Dos filas para el mismo médico+hora.
//
// La PK de CITAS_MEDICAS es (médico, hora, ESTADO) — el estado integra la
// clave a propósito (MAPEO_HIS.md §1). El desenlace de atención LIBERA la
// tupla (médico, hora, 0) con un UPDATE en sitio, y nada impide que esa hora
// se agende de nuevo después: dos filas reales, vigentes las dos, mismo
// médico+hora, estados distintos.
//
// La clave del cursor sigue siendo `${médico}|${hora}` — y no
// `${médico}|${hora}|${estado}` — porque partir por estado rompería lo
// contrario: el desenlace de atención pasaría de verse como "cambió el
// estado de una fila" a verse como "una fila desapareció y otra apareció",
// es decir CANCEL + INSERT en vez de ATTENDANCE. Cada cita atendida se
// cancelaría sola en AgenIA. Lo que hacía falta no era otra clave: era dejar
// de resolver la colisión al azar, según el orden en que SQL Server
// devolviera las filas.
// ══════════════════════════════════════════════════════════════════════════
describe('detectChanges — dos filas para el mismo médico+hora', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(AHORA) });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('con una atendida y otra nueva en el mismo médico+hora, la nueva (estado 0) manda', async () => {
    const filas = [
      filaHis({ hora: '2026/09/10 08:00', estado: 1, hist: 'ATENDIDO' }),
      filaHis({ hora: '2026/09/10 08:00', estado: 0, hist: 'NUEVO' }),
    ];

    const r = await conCitas(filas).detectChanges(
      foto({ '76|2026/09/10 08:00': { e: 1, h: 'ATENDIDO' } }) as any,
    );

    // La fila elegida es la viva: si el motor tuviera que actuar sobre este
    // médico+hora (cancelarla, reagendarla), solo la de estado 0 es la que
    // puede tocar — la atendida ya es historia cerrada.
    const cursorFila = (r.nextCursor as any).filas['76|2026/09/10 08:00'];
    expect(cursorFila.e).toBe(0);
    expect(cursorFila.h).toBe('NUEVO');
  });

  it('el orden en que SQL Server devuelve las filas no cambia cuál se elige', async () => {
    const enOrden = [
      filaHis({ hora: '2026/09/10 08:00', estado: 0, hist: 'NUEVO' }),
      filaHis({ hora: '2026/09/10 08:00', estado: 1, hist: 'ATENDIDO' }),
    ];
    const invertido = [...enOrden].reverse();

    const previo = foto({}) as any;
    const a = await conCitas(enOrden).detectChanges(previo);
    const b = await conCitas(invertido).detectChanges(previo);

    expect((a.nextCursor as any).filas['76|2026/09/10 08:00'].h).toBe('NUEVO');
    expect((b.nextCursor as any).filas['76|2026/09/10 08:00'].h).toBe('NUEVO');
  });

  it('sin colisión, una única fila no dispara la resolución de empate', async () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await conCitas([filaHis({ hora: '2026/09/10 08:00' })]).detectChanges(null);

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('una atención normal (una sola fila, 0→1) sigue siendo ATTENDANCE y no CANCEL+INSERT', async () => {
    // El contrapunto imprescindible: la clave sigue siendo médico+hora sin el
    // estado exactamente para proteger este caso, el común de los dos.
    const r = await conCitas([
      filaHis({ hora: '2026/09/10 08:00', estado: 1 }),
    ]).detectChanges(foto({ '76|2026/09/10 08:00': {} }) as any);

    expect(r.events.map((e) => e.op)).toEqual(['ATTENDANCE']);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// LECTOR TOLERANTE A LA DATA SUCIA DEL HOSPITAL
//
// `MAPEO_HIS.md` §2.1 lo exige desde el bloque 5: «el lector del agente debe
// ser tolerante; el escritor, estricto». El lector NO lo era.
//
// La medición del 2026-09-03 puso número al riesgo: el 5,7 % de las citas
// elaboradas en 30 días (419 de 7.403) tiene un FE_HORA_CIT que no se puede
// interpretar. Bastaba UNA dentro de la ventana para que `detectChanges` y
// `snapshotAppointments` lanzaran — y con ellos se caían las dos cosas que
// dependen de leer el HIS: la detección de cambios y la reconciliación
// diaria, que es la última red contra la deriva silenciosa.
//
// No se veía porque el mock local tiene datos limpios. Mismo punto ciego que
// escondió el `NO_NOMB_PAC varchar(20)` y las cuatro columnas inexistentes de
// CITAS_ANULADAS.
// ══════════════════════════════════════════════════════════════════════════
describe('data sucia del HIS — el lector no puede caerse', () => {
  /** Las formas reales que documenta MAPEO_HIS.md, más los bordes obvios. */
  const HORAS_SUCIAS = [
    ['truncada a 12', '2026/08/29 1'],
    ['solo dos dígitos', '31'],
    ['vacía', ''],
    ['con guiones', '2026-08-29 10:00'],
    ['sin hora', '2026/08/29'],
    ['texto', 'PENDIENTE'],
    ['hora imposible', '2026/08/29 99:99'],
  ] as const;

  describe('feHoraCitAIsoOrNull', () => {
    it('una hora bien formada se traduce igual que la versión estricta', () => {
      expect(feHoraCitAIsoOrNull('2026/09/05 07:40', 'America/Bogota')).toBe(
        feHoraCitAIso('2026/09/05 07:40', 'America/Bogota'),
      );
    });

    it.each(HORAS_SUCIAS)('%s → null, sin lanzar', (_e, valor) => {
      expect(() => feHoraCitAIsoOrNull(valor, 'America/Bogota')).not.toThrow();
      expect(feHoraCitAIsoOrNull(valor, 'America/Bogota')).toBeNull();
    });

    it.each([
      ['null', null],
      ['undefined', undefined],
    ])('%s → null', (_e, valor) => {
      expect(feHoraCitAIsoOrNull(valor, 'America/Bogota')).toBeNull();
    });

    it('🔒 el ESCRITOR sigue siendo estricto: ahí una hora sucia sí debe fallar', () => {
      // Escribir en la agenda del hospital una hora que su aplicación no sabe
      // leer es peor que no escribirla.
      expect(() => feHoraCitAIso('2026/08/29 1', 'America/Bogota')).toThrow();
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  // 🚨 EL REGEX COMPRUEBA LA FORMA, NO EL RANGO.
  //
  // Lo encontró la prueba de arriba: `'2026/08/29 99:99'` tiene exactamente
  // la forma esperada (cuatro dígitos, dos, dos, dos, dos), así que pasaba el
  // regex — y `Date.UTC` desbordaba en silencio hasta el 2 de septiembre.
  // `'2026/13/45 10:00'` se iba al 14 de FEBRERO DEL AÑO SIGUIENTE.
  //
  // Sobre la fecha de una cita eso no es un error de formato: es reportar un
  // cambio en un día que no es, o mover la cita de un paciente durante la
  // reconciliación. Y sin un solo mensaje de error.
  // ════════════════════════════════════════════════════════════════════════
  describe('componentes fuera de rango', () => {
    it.each([
      ['minutos 99', '2026/08/29 99:99', 'se iba al 2 de septiembre'],
      ['mes 13 y día 45', '2026/13/45 10:00', 'se iba a febrero de 2027'],
      ['30 de febrero', '2026/02/30 10:00', 'se iba al 2 de marzo'],
      ['hora 25', '2026/08/29 25:00', 'se iba al día siguiente'],
      ['día 00', '2026/08/00 10:00', 'se iba al mes anterior'],
    ])('%s se RECHAZA (antes %s)', (_e, valor) => {
      expect(() => feHoraCitAIso(valor, 'America/Bogota')).toThrow(/no existe/);
      expect(feHoraCitAIsoOrNull(valor, 'America/Bogota')).toBeNull();
    });

    it('el 29 de febrero de un año bisiesto SÍ es válido', () => {
      expect(() =>
        feHoraCitAIso('2028/02/29 10:00', 'America/Bogota'),
      ).not.toThrow();
    });

    it('los bordes legítimos siguen pasando', () => {
      for (const v of ['2026/01/01 00:00', '2026/12/31 23:59']) {
        expect(() => feHoraCitAIso(v, 'America/Bogota')).not.toThrow();
      }
    });
  });
});

// ══════════════════════════════════════════════════════════════════════════
// La tolerancia, extremo a extremo: una fila sucia dentro de la ventana no
// puede tumbar la vuelta. Es el escenario real — hay un 5,7 % de ellas.
// ══════════════════════════════════════════════════════════════════════════
describe('detectChanges y snapshotAppointments con data sucia dentro de la ventana', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(AHORA) }));
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('🛡️ una hora ilegible se OMITE; las citas buenas del mismo lote sí se reportan', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const filas = [
      filaHis({ hora: '2026/09/03 07:00', hist: 'BUENA' }),
      // Las dos formas que documenta MAPEO_HIS.md como data legada real.
      filaHis({ hora: '2026/09/03 1', hist: 'TRUNCADA', fecha: '2026-09-03' }),
      filaHis({ hora: '31', hist: 'BASURA', fecha: '2026-09-03' }),
    ];

    const r = await conCitas(filas).detectChanges(foto({}) as never);

    // Antes esto lanzaba y no se reportaba NADA — ni la buena.
    expect(r.events).toHaveLength(1);
    expect(r.events[0].payload.patientDocument).toBe('BUENA');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('omitido(s) por FE_HORA_CIT ilegible'),
    );
  });

  it('sin filas sucias no se avisa de nada', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);

    await conCitas([filaHis({ hora: '2026/09/03 07:00' })]).detectChanges(
      foto({}) as never,
    );

    expect(warn).not.toHaveBeenCalledWith(
      expect.stringContaining('FE_HORA_CIT ilegible'),
    );
  });

  it('🛡️ la foto de la reconciliación omite la fila sucia en vez de fracasar entera', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const driver = conCitas([
      { med: '76', hora: '2026/09/03 07:00', hist: 'BUENA' },
      { med: '76', hora: '2026/09/03 1', hist: 'SUCIA' },
    ]);

    const foto = await driver.snapshotAppointments({
      from: new Date('2026-09-01T00:00:00.000Z'),
      to: new Date('2026-09-30T00:00:00.000Z'),
    });

    // La reconciliación es la última red contra la deriva silenciosa: una
    // foto incompleta que lo dice vale infinitamente más que ninguna foto.
    expect(foto).toHaveLength(1);
    expect(foto[0].patientDocument).toBe('BUENA');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('FE_HORA_CIT ilegible'),
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 🛡️ H11 (docs/PLAN_AGENDA_HUECOS.md): la llave del HIS solo frena la MISMA
// hora. Antes de escribir, el agente revisa que la cita no se CRUCE con otra
// del médico ese día. El evento es de 07:00 a 07:20 (12:00Z-12:20Z).
// ══════════════════════════════════════════════════════════════════════════
describe('createAppointment — revisión de cruces antes de escribir (H11)', () => {
  it('una cita que se cruza (07:10 de 20 min) se rechaza como RECHAZO DEL HIS y no se escribe nada', async () => {
    const { driver, requests, tx } = conDriver({
      citasDelDia: [{ hora: '2026/09/03 07:10', dura: 20 }],
    });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
    expect(r.message).toContain(
      'se cruza con otra cita del HIS (07:10, 20 min)',
    );
    expect(insertDeCita(requests)).toBeUndefined();
    expect(tx.rolledBack).toBe(true);
    expect(tx.committed).toBe(false);
  });

  it('una cita que termina justo cuando empieza la nueva (06:40-07:00) NO se cruza', async () => {
    const { driver, requests, tx } = conDriver({
      citasDelDia: [{ hora: '2026/09/03 06:40', dura: 20 }],
    });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(true);
    expect(insertDeCita(requests)).toBeDefined();
    expect(tx.committed).toBe(true);
  });

  it('una cita SIN duración en el HIS se mide con la del médico (06:45 + 20 = 07:05 → se cruza)', async () => {
    const { driver, requests } = conDriver({
      citasDelDia: [{ hora: '2026/09/03 06:45', dura: null }],
    });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(insertDeCita(requests)).toBeUndefined();
  });

  it("las citas extra SIN hora ('2026/09/03 1') no ocupan tiempo: se ignoran", async () => {
    const { driver, requests } = conDriver({
      citasDelDia: [{ hora: '2026/09/03 1', dura: 20 }],
    });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(true);
    expect(insertDeCita(requests)).toBeDefined();
  });

  it('la revisión toma bloqueo de rango, va acotada al médico y al día, y ocurre ANTES del INSERT', async () => {
    const { driver, requests } = conDriver();

    await driver.createAppointment(evento());

    const iRevision = requests.findIndex((r) =>
      /WITH \(UPDLOCK, HOLDLOCK\)/.test(r.sql),
    );
    const iInsert = requests.findIndex((r) =>
      /INSERT INTO dbo\.CITAS_MEDICAS/.test(r.sql),
    );
    expect(iRevision).toBeGreaterThanOrEqual(0);
    expect(iRevision).toBeLessThan(iInsert);
    expect(requests[iRevision].params).toMatchObject({
      med: '91-1',
      desde: '20260903',
      hasta: '20260904',
    });
  });

  it('el alta va en una transacción: confirma si sale bien', async () => {
    const { driver, tx } = conDriver();

    await driver.createAppointment(evento());

    expect(tx.begun).toBe(true);
    expect(tx.committed).toBe(true);
    expect(tx.rolledBack).toBe(false);
  });

  it('…y revierte si el alta no se puede hacer (sin turno ese día)', async () => {
    const { driver, tx } = conDriver({ turno: null });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(tx.rolledBack).toBe(true);
    expect(tx.committed).toBe(false);
  });

  it('la violación de la llave del HIS (misma hora) también es un RECHAZO DEL HIS', async () => {
    const { driver } = conDriver({ error: { number: 2627 } });

    const r = await driver.createAppointment(evento());

    expect(r.success).toBe(false);
    expect(r.rechazoDelHis).toBe(true);
  });
});
