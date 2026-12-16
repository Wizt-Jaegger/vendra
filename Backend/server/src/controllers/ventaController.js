import { z } from "zod";
import { decrementarStockPaquetes, incrementarStockPaquetes } from "./paqueteController.js";
import { formatFolioDate, formatSqlDateTime } from "../utils/date.js";
import { safeJsonParse } from "../utils/formParser.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const VALID_STATUSES = ["pagada", "cancelada", "reembolsada", "pendiente"];
const VALID_PAYMENT_TYPES = ["efectivo", "debito", "credito", "transferencia"];

const ventaStoreSchema = z
  .object({
    timeOfStart: z.union([z.string().min(1), z.number()]),
    timeOfFinish: z.union([z.string(), z.number()]).nullable().optional(),
    statusVenta: z.enum(VALID_STATUSES),
    tipoVenta: z.enum(VALID_PAYMENT_TYPES).optional().default("efectivo"),
    Folio: z.string().nullable().optional(),
    Productos: z
      .array(
        z.object({
          id: z.coerce.number().int(),
          cantidad: z.coerce.number().int().min(1),
          precio: z.coerce.number().min(0),
        }).passthrough()
      )
      .nullable()
      .optional(),
    Paquetes: z
      .array(
        z.object({
          id: z.coerce.number().int(),
          cantidad: z.coerce.number().int().min(1),
        }).passthrough()
      )
      .nullable()
      .optional(),
  })
  .refine(
    (data) =>
      (Array.isArray(data.Productos) && data.Productos.length > 0) ||
      (Array.isArray(data.Paquetes) && data.Paquetes.length > 0),
    {
      path: ["Productos"],
      message: "La venta debe contener al menos un producto o paquete.",
    }
  );

/**
 * Serializa una fila de venta parseando sus columnas JSON Productos y Paquetes.
 *
 * @param {object} row - Registro obtenido de SQLite.
 * @returns {object}
 */
function serializeVenta(row) {
  if (!row) return null;
  return {
    ...row,
    Productos: safeJsonParse(row.Productos, []),
    Paquetes: safeJsonParse(row.Paquetes, []),
  };
}

/**
 * Construye el folio estándar YYMMDD-Cajero(2)-Venta(5).
 *
 * @param {string} fecha - Fecha de creación de la venta.
 * @param {number} idCajero - ID del cajero.
 * @param {number} idVenta - ID autoincremental de la venta.
 * @returns {string}
 */
function generarFolio(fecha, idCajero, idVenta) {
  const dateSegment = formatFolioDate(fecha);
  const cashierSegment = String(idCajero).padStart(2, "0");
  const saleSegment = String(idVenta).padStart(5, "0");
  return `${dateSegment}-${cashierSegment}-${saleSegment}`;
}

/**
 * Descuenta el stock de productos sueltos y paquetes dentro de una transacción activa.
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<object>} productos - Productos individuales vendidos.
 * @param {Array<object>} paquetes - Paquetes vendidos.
 */
function decrementarStockVenta(db, productos, paquetes) {
  const stmt = db.prepare("UPDATE productos SET cantidad = cantidad - ? WHERE id = ?");
  for (const item of productos || []) {
    stmt.run(Number(item.cantidad), Number(item.id));
  }
  decrementarStockPaquetes(db, paquetes || []);
}

/**
 * Restaura el stock de productos sueltos y paquetes al cancelar o eliminar una venta pagada.
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<object>} productos - Productos individuales a restaurar.
 * @param {Array<object>} paquetes - Paquetes a restaurar.
 */
function incrementarStockVenta(db, productos, paquetes) {
  const stmt = db.prepare("UPDATE productos SET cantidad = cantidad + ? WHERE id = ?");
  for (const item of productos || []) {
    stmt.run(Number(item.cantidad), Number(item.id));
  }
  incrementarStockPaquetes(db, paquetes || []);
}

/**
 * Crea el controlador del módulo de ventas POS y gestión histórica.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createVentaController({ dbManager }) {
  return {
    /**
     * Lista el historial completo de ventas en formato { data: [...] }.
     */
    index(_req, res) {
      const rows = dbManager.connection.prepare("SELECT * FROM ventas ORDER BY idVenta ASC").all();
      return res.status(200).json({ data: rows.map(serializeVenta) });
    },

    /**
     * Lista únicamente las ventas registradas por el usuario autenticado actual.
     */
    misVentas(req, res) {
      const rows = dbManager.connection
        .prepare("SELECT * FROM ventas WHERE idCajero = ? ORDER BY created_at DESC")
        .all(req.user.id);
      return res.status(200).json({ data: rows.map(serializeVenta) });
    },

    /**
     * Registra una nueva venta, genera su folio único y descuenta stock si el estado es pagada.
     */
    store(req, res) {
      const parsed = ventaStoreSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const data = parsed.data;
      const productos = data.Productos ?? [];
      const paquetes = data.Paquetes ?? [];
      const db = dbManager.connection;

      if (paquetes.length > 0) {
        const ids = Array.from(new Set(paquetes.map((p) => p.id)));
        const placeholders = ids.map(() => "?").join(", ");
        const found = db
          .prepare(`SELECT id FROM paquetes WHERE id IN (${placeholders})`)
          .all(...ids);
        if (found.length !== ids.length) {
          return sendValidationError(res, {
            Paquetes: ["Uno o más paquetes seleccionados no existen."],
          });
        }
      }

      try {
        const venta = dbManager.transaction(() => {
          const now = formatSqlDateTime();
          const idAdmin = req.user.rol === "admin" || req.user.rol === "superAdmin" ? req.user.id : null;
          const info = db
            .prepare(`
              INSERT INTO ventas (
                idCajero, idAdmin, timeOfStart, timeOfFinish,
                statusVenta, tipoVenta, Folio, Productos, Paquetes,
                created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
            `)
            .run(
              req.user.id,
              idAdmin,
              String(data.timeOfStart),
              data.timeOfFinish ? String(data.timeOfFinish) : null,
              data.statusVenta,
              data.tipoVenta,
              JSON.stringify(productos),
              JSON.stringify(paquetes),
              now,
              now
            );

          const idVenta = Number(info.lastInsertRowid);
          const folio = generarFolio(now, req.user.id, idVenta);
          db.prepare("UPDATE ventas SET Folio = ?, updated_at = ? WHERE idVenta = ?").run(
            folio,
            now,
            idVenta
          );

          if (data.statusVenta === "pagada") {
            decrementarStockVenta(db, productos, paquetes);
          }

          return db.prepare("SELECT * FROM ventas WHERE idVenta = ?").get(idVenta);
        });

        return res.status(201).json({
          success: true,
          folio: venta.Folio,
          venta: serializeVenta(venta),
        });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    },

    /**
     * Devuelve el detalle de una venta por su idVenta.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const row = dbManager.connection.prepare("SELECT * FROM ventas WHERE idVenta = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Venta no encontrada." });
      }
      return res.status(200).json(serializeVenta(row));
    },

    /**
     * Actualiza una venta soportando action='cancelar' y action='continuar'.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM ventas WHERE idVenta = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Venta no encontrada." });
      }

      const action = req.body?.action;

      try {
        const updated = dbManager.transaction(() => {
          const now = formatSqlDateTime();
          const currentProductos = safeJsonParse(existing.Productos, []);
          const currentPaquetes = safeJsonParse(existing.Paquetes, []);

          if (action === "cancelar") {
            if (existing.statusVenta === "pagada") {
              incrementarStockVenta(db, currentProductos, currentPaquetes);
            }
            db.prepare(
              "UPDATE ventas SET statusVenta = 'cancelada', idAdmin = ?, updated_at = ? WHERE idVenta = ?"
            ).run(req.user.id, now, id);
          } else if (action === "continuar") {
            const nextProductos = Array.isArray(req.body.Productos) ? req.body.Productos : [];
            const nextPaquetes = Array.isArray(req.body.Paquetes) ? req.body.Paquetes : [];
            const nextStatus = VALID_STATUSES.includes(req.body.statusVenta)
              ? req.body.statusVenta
              : existing.statusVenta;
            const nextTipo = VALID_PAYMENT_TYPES.includes(req.body.tipoVenta)
              ? req.body.tipoVenta
              : existing.tipoVenta;
            const nextFinish = nextStatus === "pagada" ? now : existing.timeOfFinish;

            db.prepare(`
              UPDATE ventas
              SET Productos = ?, Paquetes = ?, statusVenta = ?, tipoVenta = ?,
                  timeOfFinish = ?, idAdmin = ?, updated_at = ?
              WHERE idVenta = ?
            `).run(
              JSON.stringify(nextProductos),
              JSON.stringify(nextPaquetes),
              nextStatus,
              nextTipo,
              nextFinish,
              req.user.id,
              now,
              id
            );

            if (nextStatus === "pagada" && existing.statusVenta !== "pagada") {
              decrementarStockVenta(db, nextProductos, nextPaquetes);
            }
          }

          return db.prepare("SELECT * FROM ventas WHERE idVenta = ?").get(id);
        });

        return res.status(200).json({
          success: true,
          folio: updated.Folio,
          venta: serializeVenta(updated),
        });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    },

    /**
     * Elimina una venta permanentemente restaurando inventario si estaba pagada (superAdmin).
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM ventas WHERE idVenta = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Venta no encontrada." });
      }

      try {
        dbManager.transaction(() => {
          if (existing.statusVenta === "pagada") {
            incrementarStockVenta(
              db,
              safeJsonParse(existing.Productos, []),
              safeJsonParse(existing.Paquetes, [])
            );
          }
          db.prepare("DELETE FROM ventas WHERE idVenta = ?").run(id);
        });
        return res.status(200).json({ message: "Venta eliminada exitosamente" });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    },
  };
}
