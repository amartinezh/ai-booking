import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@agenia/database';
import { PrismaService } from '../prisma/prisma.service';
import {
  CryptoService,
  PREFIJO_COMPRIMIDO,
} from '../common/crypto/crypto.service';

const POR_LOTE = 100;
const LOTES_POR_VUELTA = 10;

const TABLAS = ['ClinicalHistoryRecord', 'ClinicalHistoryRevision'] as const;
type Tabla = (typeof TABLAS)[number];

/**
 * 🗜️ Comprime las historias del hospital guardadas antes del 2026-12-22, que
 * se cifraron sin comprimir y hacían pesar 8 veces más las copias.
 *
 * Va por `id`, 1.000 por minuto, y al terminar no vuelve a consultar hasta que
 * la API arranque otra vez. Cada una se descifra de nuevo y se compara antes de
 * reemplazarla: la que no dé idéntica se queda como está. No cambia la versión
 * ni `updatedAt`, porque la historia es la misma.
 */
@Injectable()
export class ClinicalHistoryCompactService {
  private readonly logger = new Logger(ClinicalHistoryCompactService.name);
  private readonly desde = new Map<Tabla, string>();
  private readonly pendientes = new Set<Tabla>(TABLAS);
  private enCurso = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  @Cron('50 * * * * *')
  async cadaMinuto(): Promise<void> {
    if (this.enCurso || this.pendientes.size === 0) return;
    this.enCurso = true;
    try {
      for (let i = 0; i < LOTES_POR_VUELTA && this.pendientes.size > 0; i++) {
        const [tabla] = this.pendientes;
        await this.lote(tabla);
      }
    } catch (error: unknown) {
      // Sin el mensaje: un error de la base puede traer los valores.
      this.logger.error(
        `No se pudieron comprimir historias: ${error instanceof Error ? error.name : 'error'}`,
      );
    } finally {
      this.enCurso = false;
    }
  }

  private async lote(tabla: Tabla): Promise<void> {
    const nombre = Prisma.raw(`"${tabla}"`);
    const filas = await this.prisma.$queryRaw<
      { id: string; content: string }[]
    >`
      SELECT "id", "content" FROM ${nombre}
       WHERE "id" > ${this.desde.get(tabla) ?? ''}
         AND left("content", ${PREFIJO_COMPRIMIDO.length}::int) <> ${PREFIJO_COMPRIMIDO}
       ORDER BY "id" LIMIT ${POR_LOTE}`;
    if (filas.length === 0) {
      this.pendientes.delete(tabla);
      this.logger.log(`${tabla}: todas las historias quedaron comprimidas.`);
      return;
    }

    const listas: { id: string; antes: string; content: string }[] = [];
    for (const { id, content: antes } of filas) {
      try {
        const claro = this.crypto.decrypt(antes);
        const content = this.crypto.encryptCompressed(claro);
        if (this.crypto.decryptCompressed(content) !== claro)
          throw new Error('no dio idéntica');
        listas.push({ id, antes, content });
      } catch {
        this.logger.warn(`${tabla} ${id}: no se pudo comprimir; queda igual.`);
      }
    }
    if (listas.length > 0) {
      // Solo si nadie la cambió mientras tanto: manda lo que llegó del hospital.
      await this.prisma.$executeRaw`
        UPDATE ${nombre} AS t SET "content" = x.content
          FROM unnest(${listas.map((l) => l.id)}::text[],
                      ${listas.map((l) => l.antes)}::text[],
                      ${listas.map((l) => l.content)}::text[]) AS x(id, antes, content)
         WHERE t."id" = x.id AND t."content" = x.antes`;
    }
    this.desde.set(tabla, filas[filas.length - 1].id);
  }
}
