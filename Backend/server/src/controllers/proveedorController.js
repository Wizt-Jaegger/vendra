import { z } from "zod";
import { formatSqlDateTime } from "../utils/date.js";
import { safeJsonParse } from "../utils/formParser.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const optionalNullableString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v));

const proveedorSchema = z
  .object({
    nombre: z.string().trim().min(1, "El nombre del proveedor es obligatorio.").max(255),
    direccion: z.string().trim().min(1, "La dirección es obligatoria.").max(500),
    mail: optionalNullableString(255).refine(
      (v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      { message: "El correo no tiene un formato válido." }
    ),
    whatsapp: optionalNullableString(20),
    numeroTelefono: optionalNullableString(20),
  })
  .refine((data) => Boolean(data.mail || data.whatsapp || data.numeroTelefono), {
    path: ["contacto"],
    message: "El proveedor debe tener al menos un método de contacto: mail, whatsapp o numeroTelefono.",
  });

/**
 * Crea el controlador CRUD de proveedores con validación de contacto mínimo y pedidos activos.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createProveedorController({ dbManager }) {
  return {
    /**
     * Lista todos los proveedores registrados.
     */
    index(_req, res) {
      const proveedores = dbManager.connection
        .prepare("SELECT * FROM proveedores ORDER BY id ASC")
        .all();
      return res.status(200).json({ proveedores });
    },

    /**
     * Crea un proveedor nuevo verificando unicidad del nombre.
     */
    store(req, res) {
      const parsed = proveedorSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const duplicate = db
        .prepare("SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER(?)")
        .get(parsed.data.nombre);
      if (duplicate) {
        return sendValidationError(res, {
          nombre: ["Ya existe un proveedor con ese nombre."],
        });
      }

      const now = formatSqlDateTime();
      const info = db
        .prepare(`
          INSERT INTO proveedores (nombre, direccion, mail, whatsapp, numeroTelefono, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          parsed.data.nombre,
          parsed.data.direccion,
          parsed.data.mail,
          parsed.data.whatsapp,
          parsed.data.numeroTelefono,
          now,
          now
        );

      const proveedor = db
        .prepare("SELECT * FROM proveedores WHERE id = ?")
        .get(Number(info.lastInsertRowid));

      return res.status(201).json({
        message: "Proveedor creado exitosamente.",
        proveedor,
      });
    },

    /**
     * Devuelve el detalle de un proveedor incluyendo su historial de pedidos.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const proveedor = db.prepare("SELECT * FROM proveedores WHERE id = ?").get(id);
      if (!proveedor) {
        return res.status(404).json({ error: "Proveedor no encontrado." });
      }

      const pedidos = db
        .prepare("SELECT * FROM pedidos WHERE idProveedor = ? ORDER BY created_at DESC")
        .all(id)
        .map((p) => ({ ...p, productos: safeJsonParse(p.productos, []) }));

      return res.status(200).json({
        proveedor: { ...proveedor, pedidos },
      });
    },

    /**
     * Actualiza un proveedor existente verificando unicidad de nombre.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM proveedores WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Proveedor no encontrado." });
      }

      const parsed = proveedorSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const duplicate = db
        .prepare("SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER(?) AND id != ?")
        .get(parsed.data.nombre, id);
      if (duplicate) {
        return sendValidationError(res, {
          nombre: ["Ya existe un proveedor con ese nombre."],
        });
      }

      db.prepare(`
        UPDATE proveedores
        SET nombre = ?, direccion = ?, mail = ?, whatsapp = ?, numeroTelefono = ?, updated_at = ?
        WHERE id = ?
      `).run(
        parsed.data.nombre,
        parsed.data.direccion,
        parsed.data.mail,
        parsed.data.whatsapp,
        parsed.data.numeroTelefono,
        formatSqlDateTime(),
        id
      );

      const proveedor = db.prepare("SELECT * FROM proveedores WHERE id = ?").get(id);
      return res.status(200).json({
        message: "Proveedor actualizado exitosamente.",
        proveedor,
      });
    },

    /**
     * Elimina un proveedor siempre que no tenga pedidos pendientes o enviados.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT id FROM proveedores WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Proveedor no encontrado." });
      }

      const activeCount =
        db
          .prepare(
            "SELECT COUNT(*) AS total FROM pedidos WHERE idProveedor = ? AND statusPedido IN ('pendiente', 'enviado')"
          )
          .get(id)?.total ?? 0;

      if (activeCount > 0) {
        return res.status(409).json({
          error: "No se puede eliminar un proveedor con pedidos pendientes o enviados.",
        });
      }

      const totalCount =
        db.prepare("SELECT COUNT(*) AS total FROM pedidos WHERE idProveedor = ?").get(id)?.total ?? 0;
      if (totalCount > 0) {
        return res.status(409).json({
          error: "No se puede eliminar un proveedor con pedidos históricos asociados.",
        });
      }

      db.prepare("DELETE FROM proveedores WHERE id = ?").run(id);
      return res.status(200).json({ message: "Proveedor eliminado exitosamente." });
    },
  };
}
