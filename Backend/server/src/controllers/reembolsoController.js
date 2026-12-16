import { z } from "zod";
import { formatSqlDateTime } from "../utils/date.js";
import { safeJsonParse } from "../utils/formParser.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const reembolsoSchema = z.object({
  idVenta: z.coerce.number().int().positive("El identificador de venta es obligatorio."),
  idAdmin: z.coerce.number().int().positive().optional(),
  timeAndDate: z.string().optional(),
  ProductosRembolsados: z.union([z.string().min(1), z.array(z.any()).min(1)]),
});

/**
 * Serializa un registro de reembolso manteniendo compatibilidad con ReembolsoResource.
 *
 * @param {object} row - Fila de SQLite.
 * @returns {object}
 */
function serializeReembolso(row) {
  if (!row) return null;
  return {
    ...row,
    ProductosRembolsados: safeJsonParse(row.ProductosRembolsados, row.ProductosRembolsados),
  };
}

/**
 * Crea el controlador CRUD de reembolsos con paginación configurable.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createReembolsoController({ dbManager }) {
  return {
    /**
     * Lista reembolsos con soporte de ?page y ?per_page.
     */
    index(req, res) {
      const db = dbManager.connection;
      const perPage = Math.min(500, Math.max(1, Number(req.query.per_page) || 15));
      const page = Math.max(1, Number(req.query.page) || 1);
      const offset = (page - 1) * perPage;

      const total = db.prepare("SELECT COUNT(*) AS total FROM reembolsos").get()?.total ?? 0;
      const rows = db
        .prepare("SELECT * FROM reembolsos ORDER BY idRembolso DESC LIMIT ? OFFSET ?")
        .all(perPage, offset);

      return res.status(200).json({
        data: rows.map(serializeReembolso),
        meta: {
          current_page: page,
          per_page: perPage,
          total,
          last_page: Math.max(1, Math.ceil(total / perPage)),
        },
      });
    },

    /**
     * Crea un registro de reembolso asociado a una venta y administrador.
     */
    store(req, res) {
      const parsed = reembolsoSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const now = formatSqlDateTime();
      const productosStr =
        typeof parsed.data.ProductosRembolsados === "string"
          ? parsed.data.ProductosRembolsados
          : JSON.stringify(parsed.data.ProductosRembolsados);

      try {
        const info = db
          .prepare(`
            INSERT INTO reembolsos (idVenta, idAdmin, timeAndDate, ProductosRembolsados, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `)
          .run(
            parsed.data.idVenta,
            parsed.data.idAdmin ?? req.user.id,
            parsed.data.timeAndDate || now,
            productosStr,
            now,
            now
          );

        const created = db
          .prepare("SELECT * FROM reembolsos WHERE idRembolso = ?")
          .get(Number(info.lastInsertRowid));
        return res.status(200).json(serializeReembolso(created));
      } catch (err) {
        return res.status(422).json({ error: `No se pudo registrar el reembolso: ${err.message}` });
      }
    },

    /**
     * Devuelve el detalle de un reembolso por su ID.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const row = dbManager.connection
        .prepare("SELECT * FROM reembolsos WHERE idRembolso = ?")
        .get(id);
      if (!row) {
        return res.status(404).json({ error: "Reembolso no encontrado." });
      }
      return res.status(200).json(serializeReembolso(row));
    },

    /**
     * Actualiza un registro de reembolso existente.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM reembolsos WHERE idRembolso = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Reembolso no encontrado." });
      }

      const parsed = reembolsoSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const productosStr =
        typeof parsed.data.ProductosRembolsados === "string"
          ? parsed.data.ProductosRembolsados
          : JSON.stringify(parsed.data.ProductosRembolsados);

      db.prepare(`
        UPDATE reembolsos
        SET idVenta = ?, idAdmin = ?, timeAndDate = ?, ProductosRembolsados = ?, updated_at = ?
        WHERE idRembolso = ?
      `).run(
        parsed.data.idVenta,
        parsed.data.idAdmin ?? existing.idAdmin,
        parsed.data.timeAndDate || existing.timeAndDate,
        productosStr,
        formatSqlDateTime(),
        id
      );

      const updated = db.prepare("SELECT * FROM reembolsos WHERE idRembolso = ?").get(id);
      return res.status(200).json(serializeReembolso(updated));
    },

    /**
     * Elimina un registro de reembolso.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT idRembolso FROM reembolsos WHERE idRembolso = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Reembolso no encontrado." });
      }
      db.prepare("DELETE FROM reembolsos WHERE idRembolso = ?").run(id);
      return res.status(204).send();
    },
  };
}
