import crypto from "node:crypto";
import jwt from "jsonwebtoken";

/**
 * Extrae el token Bearer del encabezado Authorization.
 *
 * @param {import("express").Request} req - Petición HTTP.
 * @returns {string|null}
 */
export function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    return token || null;
  }
  return null;
}

/**
 * Firma un token JWT con identificador único (jti) para soportar invalidación en logout.
 *
 * @param {{ id: number, email: string, rol: string }} user - Usuario autenticado.
 * @param {object} config - Configuración del servidor.
 * @returns {string}
 */
export function signUserToken(user, config) {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      sub: String(user.id),
      rol: user.rol,
      jti,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

/**
 * Crea el middleware de autenticación JWT verificando firma, expiración, revocación y existencia del usuario.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {import("express").RequestHandler}
 */
export function createAuthMiddleware({ config, dbManager }) {
  return function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: "Token no proporcionado" });
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const db = dbManager.connection;

      if (payload.jti) {
        const revoked = db
          .prepare("SELECT jti FROM revoked_tokens WHERE jti = ?")
          .get(payload.jti);
        if (revoked) {
          return res.status(401).json({ error: "Token inválido" });
        }
      }

      const userId = Number(payload.sub);
      const user = db
        .prepare("SELECT id, name, email, imagen, rol, created_at, updated_at FROM users WHERE id = ?")
        .get(userId);

      if (!user) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      req.user = user;
      req.authPayload = payload;
      req.authToken = token;
      return next();
    } catch (err) {
      if (err?.name === "TokenExpiredError") {
        return res.status(401).json({ error: "Token expirado" });
      }
      return res.status(401).json({ error: "Token inválido" });
    }
  };
}

/**
 * Crea un middleware que exige que el usuario autenticado posea alguno de los roles permitidos.
 *
 * @param  {...string} allowedRoles - Lista de roles permitidos.
 * @returns {import("express").RequestHandler}
 */
export function requireRole(...allowedRoles) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: "Token no proporcionado" });
    }
    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({
        error: `No autorizado. Se requiere rol: ${allowedRoles.join(", ")}.`,
      });
    }
    return next();
  };
}

/**
 * Invalida un token JWT registrando su jti en la tabla de revocados y depurando entradas vencidas.
 *
 * @param {string} token - Token JWT sin prefijo Bearer.
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {boolean}
 */
export function revokeToken(token, { config, dbManager }) {
  const payload = jwt.verify(token, config.jwtSecret);
  if (!payload?.jti) {
    return false;
  }
  const db = dbManager.connection;
  const nowSec = Math.floor(Date.now() / 1000);
  db.prepare("DELETE FROM revoked_tokens WHERE expires_at < ?").run(nowSec);
  db.prepare("INSERT OR REPLACE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)").run(
    payload.jti,
    Number(payload.exp || nowSec + 86400)
  );
  return true;
}
