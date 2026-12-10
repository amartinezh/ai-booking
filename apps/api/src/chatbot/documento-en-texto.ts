/**
 * 🪪 El número de documento que el paciente escribe en un paso de cédula
 * (2026-12-09). Antes se tomaban TODOS los dígitos del mensaje, en orden:
 *
 *  - «1O54918061» (una O en vez de un cero) quedó «154918061» y el padrón de Sura
 *    lo rechazó, aunque 1054918061 sí estaba.
 *  - «24 398 316  y 1085723323» (la mamá y la niña) quedó «243983161085723323»:
 *    18 dígitos que no son de nadie.
 *
 * Puro: sin base de datos ni Redis.
 */

/** «1O54918061» → «1054918061»: una O (u «oo») ENTRE dígitos es un cero. */
export function conCeroEnVezDeO(texto: string): string {
  return texto.replace(/(?<=\d)[oO]+(?=\d)/g, (o) => '0'.repeat(o.length));
}

/** Un documento no tiene más dígitos que estos: dos trozos que suman más son dos. */
const MAX_DIGITOS_DE_UN_DOCUMENTO = 11;

/**
 * Los números de documento (6 o más dígitos) que trae el texto, en orden. Los
 * puntos, comas, guiones y espacios entre grupos son parte del mismo número
 * («1.113. 592 .640», «24 398 316»); una palabra en medio («y», «TI») los separa,
 * y también dos trozos largos que juntos no caben en un documento
 * («1088123456 1089765432»).
 */
export function documentosEnTexto(texto: string | null | undefined): string[] {
  if (!texto) return [];
  const documentos: string[] = [];
  for (const tramo of conCeroEnVezDeO(texto).match(/\d(?:[.,\- ]{0,3}\d)*/g) ??
    []) {
    const todo = tramo.replace(/\D/g, '');
    const largos = tramo
      .split(/\s+/)
      .map((t) => t.replace(/\D/g, ''))
      .filter((t) => t.length >= 6);
    if (largos.length >= 2 && todo.length > MAX_DIGITOS_DE_UN_DOCUMENTO) {
      documentos.push(...largos);
    } else if (todo.length >= 6) {
      documentos.push(todo);
    }
  }
  return documentos;
}

/** Los documentos distintos del texto, si son dos o más; si no, null. */
export function variosDocumentos(
  texto: string | null | undefined,
): string[] | null {
  const distintos = [...new Set(documentosEnTexto(texto))];
  return distintos.length >= 2 ? distintos : null;
}
