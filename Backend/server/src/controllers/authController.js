import path from "node:path";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { signUserToken, revokeToken } from "../middleware/auth.js";
import { formatSqlDateTime } from "../utils/date.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const VALID_ROLES = ["user", "cajero", "admin", "superAdmin"];
const VALID_THEME_PRESETS = ["dracula", "slate", "graphite", "ocean", "emerald", "warm", "indigo"];
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(255),
    email: z.string().trim().email("El correo no tiene un formato válido.").max(255),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    password_confirmation: z.string().optional(),
    imagen: z.string().trim().min(1).max(255).optional().default("user-icon-1.png"),
  })
  .refine(
    (data) =>
      data.password_confirmation === undefined || data.password === data.password_confirmation,
    {
      path: ["password"],
      message: "La confirmación de contraseña no coincide.",
    }
  );

const initialSetupSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(255),
    email: z.string().trim().email("El correo no tiene un formato válido.").max(255),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    password_confirmation: z.string().optional(),
    imagen: z.string().trim().min(1).max(255).optional().default("user-icon-1.png"),
    store_name: z.string().trim().min(1).max(150).optional(),
    short_name: z.string().trim().min(1).max(60).optional(),
    server_name: z.string().trim().min(1).max(100).optional(),
    theme_mode: z.enum(["dark", "light"]).optional(),
    theme_preset: z.enum(VALID_THEME_PRESETS).optional(),
    accent_color: z.string().trim().regex(HEX_COLOR_REGEX).optional(),
    secondary_color: z.string().trim().regex(HEX_COLOR_REGEX).optional(),
    currency_code: z.string().trim().min(3).max(5).optional(),
    currency_symbol: z.string().trim().min(1).max(6).optional(),
    currency_locale: z.string().trim().min(2).max(15).optional(),
    currency_decimals: z.coerce.number().int().min(0).max(4).optional(),
  })
  .refine(
    (data) =>
      data.password_confirmation === undefined || data.password === data.password_confirmation,
    {
      path: ["password"],
      message: "La confirmación de contraseña no coincide.",
    }
  );

const loginSchema = z.object({
  email: z.string().trim().email("El correo no tiene un formato válido."),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
});

const createAdminSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(255),
    email: z.string().trim().email("El correo no tiene un formato válido.").max(255),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
    password_confirmation: z.string().min(1, "Debe confirmar la contraseña."),
    imagen: z.string().trim().min(1, "La imagen es obligatoria.").max(255),
    rol: z.enum(VALID_ROLES),
  })
  .refine((data) => data.password === data.password_confirmation, {
    path: ["password"],
    message: "La confirmación de contraseña no coincide.",
  });

const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    email: z.string().trim().email("El correo no tiene un formato válido.").max(255).optional(),
    password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").optional(),
    password_confirmation: z.string().optional(),
    rol: z.enum(VALID_ROLES).optional(),
    imagen: z.string().trim().min(1).max(255).optional(),
  })
  .refine(
    (data) =>
      !data.password || data.password === data.password_confirmation,
    {
      path: ["password"],
      message: "La confirmación de contraseña no coincide.",
    }
  );

/**
 * Compara una contraseña en texto plano contra un hash bcrypt (compatible con $2y$ de Laravel y $2a$/$2b$).
 *
 * @param {string} plain - Contraseña ingresada.
 * @param {string} hashed - Hash almacenado en SQLite.
 * @returns {boolean}
 */
function verifyPassword(plain, hashed) {
  if (!hashed || typeof hashed !== "string") return false;
  const normalizedHash = hashed.startsWith("$2y$") ? `$2a$${hashed.slice(4)}` : hashed;
  return bcrypt.compareSync(plain, normalizedHash);
}

/**
 * Elimina el campo sensible de contraseña antes de serializar un usuario en la respuesta JSON.
 *
 * @param {object} row - Registro de usuario obtenido de SQLite.
 * @returns {object}
 */
function sanitizeUser(row) {
  if (!row) return null;
  const { password: _password, remember_token: _rememberToken, ...safe } = row;
  return safe;
}

/**
 * Crea el controlador de autenticación y gestión de usuarios preservando el contrato HTTP heredado.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createAuthController({ config, dbManager }) {
  return {
    /**
     * Consulta si la instalación está vacía y requiere crear el primer superAdmin.
     */
    setupStatus(_req, res) {
      const db = dbManager.connection;
      const total = db.prepare("SELECT COUNT(*) AS total FROM users").get()?.total ?? 0;
      const settings = db
        .prepare("SELECT store_name, server_name FROM store_settings WHERE id = 1")
        .get();
      return res.status(200).json({
        needs_initial_setup: total === 0,
        store_name: settings?.store_name || "Vendra",
        server_name: settings?.server_name || "Vendra Server",
        db_filename: path.basename(config.dbPath),
      });
    },

    /**
     * Crea el primer usuario superAdmin y aplica la configuración inicial de tienda/servidor en una transacción atómica.
     */
    setupInitialAdmin(req, res) {
      const db = dbManager.connection;
      const total = db.prepare("SELECT COUNT(*) AS total FROM users").get()?.total ?? 0;
      if (total > 0) {
        return res.status(409).json({
          error: "La instalación ya cuenta con usuarios registrados.",
        });
      }

      const parsed = initialSetupSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const d = parsed.data;
      const now = formatSqlDateTime();
      const passwordHash = bcrypt.hashSync(d.password, 10);

      const { user, branding } = dbManager.transaction(() => {
        const info = db
          .prepare(`
            INSERT INTO users (name, email, imagen, password, rol, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'superAdmin', ?, ?)
          `)
          .run(d.name, d.email.toLowerCase(), d.imagen || "user-icon-1.png", passwordHash, now, now);

        const currentSettings = db.prepare("SELECT * FROM store_settings WHERE id = 1").get();
        if (currentSettings) {
          const nextStoreName = d.store_name || currentSettings.store_name;
          const nextShortName = d.short_name || d.store_name || currentSettings.short_name;
          const nextServerName = d.server_name || d.store_name || currentSettings.server_name;

          const nextAccent = d.accent_color || currentSettings.accent_color;
          const nextSecondary = d.secondary_color || d.accent_color || currentSettings.secondary_color;

          db.prepare(`
            UPDATE store_settings
            SET store_name = ?,
                short_name = ?,
                server_name = ?,
                theme_mode = ?,
                theme_preset = ?,
                accent_color = ?,
                secondary_color = ?,
                currency_code = ?,
                currency_symbol = ?,
                currency_locale = ?,
                currency_decimals = ?,
                updated_at = ?
            WHERE id = 1
          `).run(
            nextStoreName,
            nextShortName,
            nextServerName,
            d.theme_mode || currentSettings.theme_mode,
            d.theme_preset || currentSettings.theme_preset,
            nextAccent,
            nextSecondary,
            (d.currency_code || currentSettings.currency_code).toUpperCase(),
            d.currency_symbol || currentSettings.currency_symbol,
            d.currency_locale || currentSettings.currency_locale,
            d.currency_decimals ?? currentSettings.currency_decimals,
            now
          );
        }

        const createdUser = sanitizeUser(
          db.prepare("SELECT * FROM users WHERE id = ?").get(Number(info.lastInsertRowid))
        );
        const updatedBranding = db.prepare("SELECT * FROM store_settings WHERE id = 1").get();
        return { user: createdUser, branding: updatedBranding };
      });

      const token = signUserToken(user, config);

      return res.status(201).json({
        message: "Administrador inicial creado exitosamente.",
        user,
        token,
        branding,
      });
    },

    /**
     * Registra un usuario básico con rol fijo 'user'.
     */
    registrar(req, res) {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const email = parsed.data.email.toLowerCase();
      const exists = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(email);
      if (exists) {
        return sendValidationError(res, { email: ["El correo ya está registrado."] });
      }

      const now = formatSqlDateTime();
      const passwordHash = bcrypt.hashSync(parsed.data.password, 10);
      const info = db
        .prepare(`
          INSERT INTO users (name, email, imagen, password, rol, created_at, updated_at)
          VALUES (?, ?, ?, ?, 'user', ?, ?)
        `)
        .run(parsed.data.name, email, parsed.data.imagen, passwordHash, now, now);

      const user = sanitizeUser(
        db.prepare("SELECT * FROM users WHERE id = ?").get(Number(info.lastInsertRowid))
      );
      const token = signUserToken(user, config);

      return res.status(201).json({
        message: "Usuario Registrado",
        user,
        token,
      });
    },

    /**
     * Autentica al usuario por correo y contraseña devolviendo JWT y datos de perfil.
     */
    login(req, res) {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const email = parsed.data.email.toLowerCase();
      const user = db.prepare("SELECT * FROM users WHERE LOWER(email) = ?").get(email);

      if (!user) {
        return res.status(401).json({ error: "Correo Invalido" });
      }

      if (!verifyPassword(parsed.data.password, user.password)) {
        return res.status(401).json({ error: "Contraseña Invalida" });
      }

      const safeUser = sanitizeUser(user);
      const token = signUserToken(safeUser, config);

      return res.status(201).json({
        message: "Inicio de sesion exitoso",
        user: safeUser,
        token,
      });
    },

    /**
     * Devuelve el usuario autenticado para verificar vigencia de sesión.
     */
    dashboard(req, res) {
      return res.status(200).json({
        message: "Bienvenido al panel de control",
        user: req.user,
      });
    },

    /**
     * Invalida el token JWT actual para cerrar la sesión de forma inmediata.
     */
    logout(req, res) {
      try {
        revokeToken(req.authToken, { config, dbManager });
        return res.status(200).json({ message: "Cierre de sesion exitoso" });
      } catch {
        return res.status(401).json({ error: "Fallo el logout" });
      }
    },

    /**
     * Lista todos los usuarios con sus datos administrativos (admin y superAdmin).
     */
    consultar(_req, res) {
      const db = dbManager.connection;
      const users = db
        .prepare("SELECT id, name, email, rol, imagen FROM users ORDER BY id ASC")
        .all();

      return res.status(200).json({
        message: "Usuarios obtenidos exitosamente",
        users,
      });
    },

    /**
     * Lista únicamente id y nombre de los usuarios para reportes y ventas.
     */
    consultarNombres(_req, res) {
      const db = dbManager.connection;
      const users = db.prepare("SELECT id, name FROM users ORDER BY id ASC").all();
      return res.status(200).json({ users });
    },

    /**
     * Crea un usuario con cualquier rol permitido (exclusivo para superAdmin).
     */
    crearUsuarioAdmin(req, res) {
      const parsed = createAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const email = parsed.data.email.toLowerCase();
      const exists = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(email);
      if (exists) {
        return sendValidationError(res, { email: ["El correo ya está registrado."] });
      }

      const now = formatSqlDateTime();
      const passwordHash = bcrypt.hashSync(parsed.data.password, 10);
      const info = db
        .prepare(`
          INSERT INTO users (name, email, imagen, password, rol, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          parsed.data.name,
          email,
          parsed.data.imagen,
          passwordHash,
          parsed.data.rol,
          now,
          now
        );

      const user = sanitizeUser(
        db.prepare("SELECT * FROM users WHERE id = ?").get(Number(info.lastInsertRowid))
      );

      return res.status(201).json({
        message: "Usuario creado exitosamente.",
        user,
      });
    },

    /**
     * Actualiza el avatar propio del usuario autenticado o cualquier perfil cuando lo ejecuta un superAdmin.
     */
    actualizar(req, res) {
      const targetId = Number(req.query.id);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        return res.status(400).json({ error: "Identificador de usuario inválido." });
      }

      const isSelf = req.user.id === targetId;

      if (isSelf) {
        if (!req.body || req.body.imagen === undefined) {
          return res.status(403).json({
            error: "Debes enviar una imagen para actualizar tu perfil",
          });
        }
        if (req.body.rol !== undefined && req.body.rol !== req.user.rol) {
          return res.status(403).json({
            error: "No puedes modificar tu propio rol.",
          });
        }
      } else if (req.user.rol !== "superAdmin") {
        return res.status(403).json({
          error: "No autorizado. Se requiere rol superAdmin.",
        });
      }

      const parsed = updateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(targetId);
      if (!existing) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      const nextEmail = parsed.data.email ? parsed.data.email.toLowerCase() : existing.email;
      if (parsed.data.email) {
        const duplicate = db
          .prepare("SELECT id FROM users WHERE LOWER(email) = ? AND id != ?")
          .get(nextEmail, targetId);
        if (duplicate) {
          return sendValidationError(res, { email: ["El correo ya está registrado."] });
        }
      }

      const updates = {
        name: isSelf ? existing.name : (parsed.data.name ?? existing.name),
        email: isSelf ? existing.email : nextEmail,
        password:
          !isSelf && parsed.data.password
            ? bcrypt.hashSync(parsed.data.password, 10)
            : existing.password,
        rol: isSelf ? existing.rol : (parsed.data.rol ?? existing.rol),
        imagen: parsed.data.imagen ?? existing.imagen,
        updated_at: formatSqlDateTime(),
      };

      db.prepare(`
        UPDATE users
        SET name = ?, email = ?, password = ?, rol = ?, imagen = ?, updated_at = ?
        WHERE id = ?
      `).run(
        updates.name,
        updates.email,
        updates.password,
        updates.rol,
        updates.imagen,
        updates.updated_at,
        targetId
      );

      const updated = sanitizeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(targetId));
      return res.status(200).json({
        message: "Usuario actualizado exitosamente",
        user: updated,
      });
    },

    /**
     * Elimina un usuario distinto al autenticado (exclusivo para superAdmin).
     */
    eliminar(req, res) {
      const targetId = Number(req.query.id);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        return res.status(400).json({ error: "Identificador de usuario inválido." });
      }

      if (req.user.id === targetId) {
        return res.status(403).json({ error: "No puedes eliminar tu propio usuario" });
      }

      const db = dbManager.connection;
      const existing = db.prepare("SELECT id FROM users WHERE id = ?").get(targetId);
      if (!existing) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      db.prepare("DELETE FROM users WHERE id = ?").run(targetId);
      return res.status(200).json({ message: "Usuario eliminado exitosamente" });
    },
  };
}
