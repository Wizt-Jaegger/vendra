/**
 * Reconstruye arreglos anidados enviados por FormData con notación de corchetes
 * como productos[0][id] y productos[0][cantidad], manteniendo compatibilidad con JSON.
 *
 * @param {Record<string, unknown>} body - Cuerpo de la petición procesado por Express/Multer.
 * @param {string} fieldName - Nombre base del arreglo esperado.
 * @returns {Array<Record<string, unknown>>}
 */
export function extractNestedArray(body, fieldName) {
  if (!body || typeof body !== "object") {
    return [];
  }

  const direct = body[fieldName];
  if (Array.isArray(direct)) {
    return direct;
  }

  if (typeof direct === "string") {
    try {
      const parsed = JSON.parse(direct);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return [];
    }
  }

  const regex = new RegExp(`^${fieldName}\\[(\\d+)\\]\\[([^\\]]+)\\]$`);
  const buckets = new Map();

  for (const [key, value] of Object.entries(body)) {
    const match = key.match(regex);
    if (!match) continue;
    const idx = Number(match[1]);
    const prop = match[2];
    if (!buckets.has(idx)) {
      buckets.set(idx, {});
    }
    buckets.get(idx)[prop] = value;
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);
}

/**
 * Parsea de manera segura una columna JSON almacenada en SQLite.
 *
 * @param {unknown} raw - Cadena JSON o arreglo ya parseado.
 * @param {unknown} [fallback=[]] - Valor de respaldo si el contenido está vacío o corrupto.
 * @returns {unknown}
 */
export function safeJsonParse(raw, fallback = []) {
  if (raw === null || raw === undefined || raw === "") {
    return fallback;
  }
  if (typeof raw !== "string") {
    return raw;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
