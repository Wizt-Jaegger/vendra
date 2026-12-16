/**
 * Formatea una fecha al formato estándar de marcas de tiempo de SQLite/Laravel (YYYY-MM-DD HH:mm:ss).
 *
 * @param {Date} [date=new Date()] - Fecha a formatear.
 * @returns {string}
 */
export function formatSqlDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

/**
 * Formatea una fecha compacta YYYYMMDD para códigos de barras y nombres de archivo.
 *
 * @param {Date} [date=new Date()] - Fecha a formatear.
 * @returns {string}
 */
export function formatCompactDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

/**
 * Formatea una marca de tiempo compacta YYYYMMDD_HHmmss para descargas y respaldos.
 *
 * @param {Date} [date=new Date()] - Fecha a formatear.
 * @returns {string}
 */
export function formatFileTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

/**
 * Genera el segmento de fecha YYMMDD para folios de venta.
 *
 * @param {string|Date} [input] - Fecha base de la venta.
 * @returns {string}
 */
export function formatFolioDate(input) {
  const parsed = input ? new Date(String(input).replace(" ", "T")) : new Date();
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (n) => String(n).padStart(2, "0");
  return `${String(d.getFullYear()).slice(-2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}
