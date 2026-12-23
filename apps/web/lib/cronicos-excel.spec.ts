/**
 * @jest-environment node
 */
import * as XLSX from 'xlsx';
import type { FilaCronico } from '@agenia/shared';
import { filasParaExcel, leerArchivoDeCronicos } from './cronicos-excel';

// Seguimiento de crónicos (docs/PLAN_CRONICOS.md). Datos inventados.

const archivo = (partes: BlobPart[], nombre: string) => new File(partes, nombre);

describe('leerArchivoDeCronicos', () => {
    it.each(['m/d/yy', 'mm/dd/yyyy', 'dd/mm/yyyy', 'yyyy-mm-dd'])('Excel con las fechas en %s: salta la portada y lee cédula, celular y fecha', async (formato) => {
        const libro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Instrucciones']]), 'Portada');
        const datos = XLSX.utils.aoa_to_sheet([
            ['Número de identificación', 'Primer nombre', 'Primer apellido', 'Celular', 'Fecha último control'],
            [900000001, 'ANA', 'PEÑA', 573101112233, 46350],
        ]);
        datos.E2.z = formato;
        XLSX.utils.book_append_sheet(libro, datos, 'Datos');
        const r = await leerArchivoDeCronicos(archivo([XLSX.write(libro, { type: 'array', bookType: 'xlsx' })], 'a.xlsx'));
        expect(r.error).toBeFalsy();
        expect(r.pacientes[0]).toMatchObject({ documento: '900000001', nombre: 'ANA PEÑA', celular: '3101112233', ultimoControl: '2026-11-24' });
    });

    it('CSV de Excel (Windows-1252): la Ñ y las tildes se conservan', async () => {
        const texto = 'Número de identificación;Primer nombre;Primer apellido\n0900000001;ANA;PEÑA\n';
        const r = await leerArchivoDeCronicos(archivo([Buffer.from(texto, 'latin1')], 'a.csv'));
        expect(r.pacientes[0]).toMatchObject({ documento: '0900000001', nombre: 'ANA PEÑA' });
    });

    it('un PDF o un archivo sin documentos se explica', async () => {
        expect((await leerArchivoDeCronicos(archivo(['%PDF-1.7 ...'], 'a.pdf'))).error).toContain('Excel');
        expect((await leerArchivoDeCronicos(archivo(['hola;mundo\n1;2\n'], 'a.csv'))).error).toBeTruthy();
    });
});

it('filasParaExcel: una fila por persona, y una fórmula en el nombre queda como texto', () => {
    const f: FilaCronico = {
        id: 'p', documento: '0900000001', nombre: '=1+1', celular: null,
        hipertension: true, diabetes: true, enfermedadRenal: false,
        control: { estado: 'VENCIDO', fecha: '2026-05-01', fuente: 'LISTADO' },
        examenes: [{ clave: 'HDL', estado: 'ORDENADO', ordenado: '2026-12-01', realizado: null },
            { clave: 'LDL', estado: 'RECIBIDO', ordenado: null, realizado: '2025-01-02', recibido: '2026-08-10' }],
        examenesPendientes: 1, avisos: ['Presión 190/110'],
        proximoControl: null, proximaCita: null, consultadoEn: null, laboratorioLeido: false,
    } as FilaCronico;
    const filas = filasParaExcel([f]);
    expect(filas).toHaveLength(2);
    expect(filas[1]).toHaveLength(filas[0]!.length);
    expect(filas[1]).toEqual(expect.arrayContaining(['0900000001', 'Hipertensión, Diabetes', 'Vencido', 'Ordenado, sin hacer']));
    expect(filas[1]![filas[1]!.indexOf('Recibido, sin validar') + 1]).toBe('2026-08-10');
    const celda = XLSX.utils.aoa_to_sheet(filas).B2;
    expect(celda).toMatchObject({ t: 's', v: '=1+1' });
    expect(celda.f).toBeUndefined();
});
