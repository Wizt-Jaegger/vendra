/**
 * Convierte errores de Zod al formato { errors: { campo: [mensajes] } } compatible con Laravel.
 *
 * @param {import("zod").ZodError} zodError - Error arrojado por validación Zod.
 * @returns {{ errors: Record<string, string[]> }}
 */
export function formatZodErrors(zodError) {
  const errors = {};
  for (const issue of zodError.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_general";
    if (!errors[key]) {
      errors[key] = [];
    }
    errors[key].push(issue.message);
  }
  return { errors };
}

/**
 * Devuelve una respuesta HTTP 422 estandarizada con errores por campo.
 *
 * @param {import("express").Response} res - Objeto de respuesta Express.
 * @param {Record<string, string[]>} errors - Mapa de errores de validación.
 * @returns {import("express").Response}
 */
export function sendValidationError(res, errors) {
  return res.status(422).json({ errors });
}

/**
 * Normaliza un booleano enviado desde JSON o FormData (1, "1", "true", true).
 *
 * @param {unknown} value - Valor recibido.
 * @param {boolean} [fallback=false] - Valor por defecto cuando es nulo o indefinido.
 * @returns {boolean}
 */
export function toBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = String(value).trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
}

/**
 * Sanitiza un texto para usarlo como segmento seguro en nombres de archivo.
 *
 * @param {string} value - Texto origen.
 * @returns {string}
 */
export function slugifyFilename(value) {
  return String(value || "archivo")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "archivo";
}
