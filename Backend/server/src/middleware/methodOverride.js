/**
 * Permite sobrescribir el método HTTP cuando el cliente envía POST con _method=PUT o DELETE
 * (compatibilidad con peticiones JSON heredadas de Laravel).
 *
 * @param {import("express").Request} req - Petición HTTP.
 * @param {import("express").Response} _res - Respuesta HTTP.
 * @param {import("express").NextFunction} next - Siguiente middleware.
 */
export function methodOverrideMiddleware(req, _res, next) {
  if (req.method === "POST" && req.body && typeof req.body._method === "string") {
    const target = req.body._method.trim().toUpperCase();
    if (["PUT", "PATCH", "DELETE"].includes(target)) {
      req.method = target;
    }
  }
  next();
}
