import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { contenidoNuevo, plantillaAtencion } from '@agenia/shared';
import { ClinicalAssistantService } from './clinical-assistant.service';

// El asistente de IA del médico (docs/PLAN_ATENCION_MEDICA.md §7.4). Se fija:
//   · apagado, o sin permiso sobre la cita, no sale nada hacia la IA;
//   · el nombre, el documento y el teléfono no salen en el texto;
//   · los códigos los pone el catálogo del hospital, no la IA;
//   · que la IA falle no es un error: se dice y se sigue a mano;
//   · la bitácora no lleva contenido.

const CATALOGO = [
  {
    kind: 'DIAGNOSTICO',
    code: 'I10X',
    name: 'HIPERTENSION ESENCIAL (PRIMARIA)',
  },
  { kind: 'DIAGNOSTICO', code: 'E119', name: 'DIABETES MELLITUS NO INSULINO' },
  {
    kind: 'MEDICAMENTO',
    code: 'M1',
    name: 'LOSARTAN 50 MG TABLETA',
  },
  { kind: 'MEDICAMENTO', code: 'M2', name: 'ACETAMINOFEN 500 MG TABLETA' },
  { kind: 'MEDICAMENTO', code: 'M3', name: 'ACETAMINOFEN 150 MG JARABE' },
];

function armar(
  o: {
    encendido?: boolean;
    respuesta?: unknown;
    falla?: Error;
    sinIa?: boolean;
    sinHistoria?: boolean;
    contexto?: Error;
  } = {},
) {
  const ia = {
    name: 'GEMINI',
    transcribir: jest.fn(async () => ' Paciente con cefalea. '),
    conversar: jest.fn(async (p: any) => {
      void p;
      if (o.falla) throw o.falla;
      return {
        texto:
          typeof o.respuesta === 'string'
            ? o.respuesta
            : JSON.stringify(o.respuesta ?? {}),
      };
    }),
  };
  const prisma: any = {
    hospitalMirrorConfig: {
      findUnique: jest.fn(async () => ({
        atencionMedica: { asistenteIa: o.encendido ?? true },
      })),
    },
    clinicalCatalogItem: {
      findMany: jest.fn(async ({ where, take }: any) =>
        CATALOGO.filter(
          (c) =>
            c.kind === where.kind &&
            (where.code
              ? where.code.in.includes(c.code)
              : where.AND.every((x: any) =>
                  c.name.toLowerCase().includes(x.search.contains),
                )),
        ).slice(0, take ?? 99),
      ),
    },
  };
  const contenido = {
    ...contenidoNuevo({ sexo: 'F', fechaNacimiento: '1980-01-01' }),
    valores: { 16: 'ANA RUIZ consulta por cefalea' },
  };
  const atenciones: any = {
    contextoDelAsistente: jest.fn(async () => {
      if (o.contexto) throw o.contexto;
      return {
        hoy: '2026-12-23',
        plantilla: plantillaAtencion(870),
        contenido,
        paciente: {
          nombre: 'ANA RUIZ',
          documento: '1053812345',
          telefono: '573105551234',
        },
      };
    }),
  };
  const historias: any = {
    antecedentesDeLaCita: jest.fn(async () => {
      if (o.sinHistoria) throw new ForbiddenException('apagada');
      return {
        alergias: [
          {
            texto: 'PENICILINA',
            niega: false,
            fechaIso: '2026-01-01T00:00:00Z',
            medico: 'DRA. X',
            veces: 1,
          },
        ],
        examenes: [],
        revisadas: 3,
      };
    }),
  };
  const bitacora: any = { event: jest.fn(async () => undefined) };
  const llm: any = { forOrgOrNull: jest.fn(async () => (o.sinIa ? null : ia)) };
  return {
    ia,
    llm,
    bitacora,
    s: new ClinicalAssistantService(
      prisma,
      llm,
      atenciones,
      historias,
      bitacora,
    ),
  };
}

const pregunta = (texto = '¿Qué opina?') => ({
  mensajes: [{ rol: 'medico', texto }],
});

describe('ClinicalAssistantService', () => {
  it('apagado, o sin permiso sobre la cita, no llama a la IA', async () => {
    for (const o of [
      { encendido: false },
      { contexto: new ForbiddenException() },
    ]) {
      const { s, llm } = armar(o);
      await expect(s.analizar('o', 'u', 'c', pregunta())).rejects.toThrow(
        ForbiddenException,
      );
      await expect(s.llenar('o', 'u', 'c', { texto: 'x' })).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        s.transcribir('o', 'u', 'c', {
          audioBase64: 'AAAA',
          mimeType: 'audio/webm',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(llm.forOrgOrNull).not.toHaveBeenCalled();
    }
  });

  it('nada de lo que sale identifica al paciente, y sí van edad, consulta y alergias', async () => {
    const { s, ia } = armar({ respuesta: { respuesta: 'Ok' } });
    await s.analizar(
      'o',
      'u',
      'c',
      pregunta('Ana Ruiz, CC 1.053.812.345, tel 3105551234, ¿qué tiene?'),
    );
    await s.llenar('o', 'u', 'c', { texto: 'Ana Ruiz 1053812345 con fiebre' });
    const enviado = JSON.stringify(ia.conversar.mock.calls);
    expect(enviado).not.toMatch(/ruiz|1\.?053\.?812|3105551234/i);
    for (const x of ['46 años', 'cefalea', 'PENICILINA', 'fiebre'])
      expect(enviado).toContain(x);
  });

  it('los códigos salen del catálogo; si no es claro, los elige el médico', async () => {
    const { s } = armar({
      respuesta: {
        valores: { 15: 'CEFALEA' },
        diagnosticos: [
          { codigo: 'I10', nombre: 'Hipertensión arterial' },
          { codigo: 'E11.9', nombre: 'Migraña' },
        ],
        medicamentos: [
          { nombre: 'Losartán 50 mg tableta', codigo: 'FALSO' },
          { nombre: 'Acetaminofén' },
        ],
      },
    });
    const r = await s.llenar('o', 'u', 'c', { texto: 'dictado' });
    if (!r.disponible) throw new Error(r.motivo);
    expect(r.propuesta.valores).toEqual({ 15: 'CEFALEA' });
    expect(r.propuesta.diagnosticos).toEqual([
      { codigo: 'I10X', nombre: 'HIPERTENSION ESENCIAL (PRIMARIA)' },
      // El código era de diabetes: no se usa.
      { codigo: null, nombre: 'Migraña' },
    ]);
    expect(r.propuesta.medicamentos.map((m) => m.codigo)).toEqual(['M1', null]);
  });

  it('dice si no pudo leer la historia del hospital', async () => {
    const { s, ia } = armar({
      respuesta: { respuesta: 'Ok' },
      sinHistoria: true,
    });
    expect(await s.analizar('o', 'u', 'c', pregunta())).toMatchObject({
      conHistoria: false,
    });
    expect(ia.conversar.mock.calls[0][0].sistema.variable).toContain(
      'no disponible',
    );
  });

  it('si la IA falla, no está o responde mal, se explica y no revienta', async () => {
    for (const o of [
      { sinIa: true },
      { falla: Object.assign(new Error('SECRETO'), { status: 429 }) },
      { falla: new Error('x') },
      { respuesta: 'no soy un JSON' },
    ]) {
      const r = await armar(o).s.analizar('o', 'u', 'c', pregunta());
      expect(r.disponible).toBe(false);
      expect(JSON.stringify(r)).not.toContain('SECRETO');
    }
  });

  it('la bitácora dice que se usó, sin contenido', async () => {
    const { s, bitacora } = armar({ respuesta: { respuesta: 'RESPUESTA' } });
    await s.analizar('o', 'u', 'c', pregunta('PREGUNTA'));
    const anotado = JSON.stringify(bitacora.event.mock.calls);
    expect(anotado).toContain('CLINICAL_ASSISTANT_USED');
    expect(anotado).not.toMatch(/PREGUNTA|RESPUESTA|cefalea/);
  });

  it('rechaza audios raros, textos enormes y conversaciones sin pregunta', async () => {
    const { s, ia } = armar();
    for (const b of [
      { audioBase64: 'AAAA', mimeType: 'text/html' },
      { audioBase64: 'no base64!', mimeType: 'audio/webm' },
      { audioBase64: 'A'.repeat(900_000), mimeType: 'audio/webm' },
      {},
    ])
      await expect(s.transcribir('o', 'u', 'c', b)).rejects.toThrow(
        BadRequestException,
      );
    await expect(
      s.llenar('o', 'u', 'c', { texto: 'a'.repeat(12_001) }),
    ).rejects.toThrow(BadRequestException);
    for (const mensajes of [undefined, [], [{ rol: 'asistente', texto: 'x' }]])
      await expect(s.analizar('o', 'u', 'c', { mensajes })).rejects.toThrow(
        BadRequestException,
      );
    expect(ia.conversar).not.toHaveBeenCalled();
    expect(
      await s.transcribir('o', 'u', 'c', {
        audioBase64: 'AAAA',
        mimeType: 'audio/webm;codecs=opus',
      }),
    ).toMatchObject({ disponible: true, texto: 'Paciente con cefalea.' });
  });
});
