import { z } from "zod";
import { formatSqlDateTime } from "../utils/date.js";
import { safeJsonParse } from "../utils/formParser.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const VALID_CONTACTS = ["apiWhatsapp", "Mail", "none", "both"];

const pedidoItemSchema = z.object({
  idProducto: z.coerce.number().int().positive("ID de producto inválido."),
  cantidad: z.coerce.number().int().min(1, "La cantidad mínima por producto es 1."),
}).passthrough();

const pedidoCreateSchema = z.object({
  idProveedor: z.coerce.number().int().positive("Debe seleccionar un proveedor."),
  tipoContacto: z.enum(VALID_CONTACTS, {
    errorMap: () => ({
      message: "El tipo de contacto no es valido. Valores permitidos: apiWhatsapp, Mail, both, none.",
    }),
  }),
  productos: z.array(pedidoItemSchema).min(1, "Debe agregar al menos un producto."),
});

const pedidoUpdateStatusSchema = z.object({
  statusPedido: z.enum(["enviado", "recibido", "cancelado"]).nullable().optional(),
});

/**
 * Carga la relación proveedor en un arreglo de pedidos usando una sola consulta SQL.
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<object>} rows - Filas crudas de pedidos.
 * @returns {Array<object>}
 */
function attachProveedores(db, rows) {
  const providerIds = Array.from(new Set(rows.map((r) => Number(r.idProveedor)).filter(Boolean)));
  const providerMap = new Map();

  if (providerIds.length > 0) {
    const placeholders = providerIds.map(() => "?").join(", ");
    const providers = db
      .prepare(`SELECT * FROM proveedores WHERE id IN (${placeholders})`)
      .all(...providerIds);
    for (const prov of providers) {
      providerMap.set(prov.id, prov);
    }
  }

  return rows.map((row) => ({
    ...row,
    productos: safeJsonParse(row.productos, []),
    proveedor: providerMap.get(Number(row.idProveedor)) || null,
  }));
}

/**
 * Valida manualmente un arreglo de productos recibido en edición o confirmación de recepción.
 *
 * @param {unknown} productos - Lista de productos.
 */
function validateProductosArray(productos) {
  if (!Array.isArray(productos) || productos.length === 0) {
    throw new Error("El pedido debe contener al menos un producto.");
  }
  for (const item of productos) {
    if (!item?.idProducto || item.cantidad === undefined || Number(item.cantidad) < 1) {
      throw new Error("Cada producto debe tener idProducto y cantidad >= 1.");
    }
  }
}

/**
 * Crea el controlador de pedidos a proveedores y su máquina de estados transaccional.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createPedidoController({ dbManager }) {
  return {
    /**
     * Lista todos los pedidos ordenados por creación descendente incluyendo datos del proveedor.
     */
    index(_req, res) {
      const db = dbManager.connection;
      const rows = db.prepare("SELECT * FROM pedidos ORDER BY created_at DESC, id DESC").all();
      return res.status(200).json({ pedidos: attachProveedores(db, rows) });
    },

    /**
     * Crea un pedido en estado 'pendiente' validando proveedor y productos existentes.
     */
    store(req, res) {
      const parsed = pedidoCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      const prov = db
        .prepare("SELECT id FROM proveedores WHERE id = ?")
        .get(parsed.data.idProveedor);
      if (!prov) {
        return sendValidationError(res, {
          idProveedor: ["El proveedor seleccionado no existe."],
        });
      }

      const productIds = Array.from(new Set(parsed.data.productos.map((p) => p.idProducto)));
      const placeholders = productIds.map(() => "?").join(", ");
      const foundProducts = db
        .prepare(`SELECT id FROM productos WHERE id IN (${placeholders})`)
        .all(...productIds);
      if (foundProducts.length !== productIds.length) {
        return sendValidationError(res, {
          productos: ["Uno o mas productos no existen."],
        });
      }

      const now = formatSqlDateTime();
      const info = db
        .prepare(`
          INSERT INTO pedidos (statusPedido, productos, idProveedor, tipoContacto, created_at, updated_at)
          VALUES ('pendiente', ?, ?, ?, ?, ?)
        `)
        .run(
          JSON.stringify(parsed.data.productos),
          parsed.data.idProveedor,
          parsed.data.tipoContacto,
          now,
          now
        );

      const created = db
        .prepare("SELECT * FROM pedidos WHERE id = ?")
        .get(Number(info.lastInsertRowid));

      return res.status(201).json({
        message: "Pedido creado exitosamente.",
        pedido: attachProveedores(db, [created])[0],
      });
    },

    /**
     * Devuelve el detalle de un pedido con su proveedor.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const row = db.prepare("SELECT * FROM pedidos WHERE id = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Pedido no encontrado." });
      }
      return res.status(200).json({ pedido: attachProveedores(db, [row])[0] });
    },

    /**
     * Aplica transiciones de estado (pendiente -> enviado -> recibido / cancelado) o edición en pendiente.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const parsedStatus = pedidoUpdateStatusSchema.safeParse(req.body || {});
      if (!parsedStatus.success) {
        return sendValidationError(res, formatZodErrors(parsedStatus.error).errors);
      }

      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM pedidos WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Pedido no encontrado." });
      }

      if (existing.statusPedido === "recibido") {
        return res.status(409).json({
          error: "Este pedido ya fue recibido y no puede modificarse.",
        });
      }

      const nuevoStatus = parsedStatus.data.statusPedido ?? null;
      const now = formatSqlDateTime();

      try {
        let message = "";

        dbManager.transaction(() => {
          if (existing.statusPedido === "pendiente" && nuevoStatus === "enviado") {
            db.prepare(
              "UPDATE pedidos SET statusPedido = 'enviado', fechaPedido = ?, updated_at = ? WHERE id = ?"
            ).run(now, now, id);
            message = "Pedido marcado como enviado.";
            return;
          }

          if (existing.statusPedido === "enviado" && nuevoStatus === "recibido") {
            let finalProductos = safeJsonParse(existing.productos, []);
            if (req.body.productos !== undefined) {
              validateProductosArray(req.body.productos);
              finalProductos = req.body.productos;
            }

            const incStmt = db.prepare("UPDATE productos SET cantidad = cantidad + ? WHERE id = ?");
            for (const item of finalProductos) {
              incStmt.run(Math.trunc(Number(item.cantidad)), Number(item.idProducto));
            }

            db.prepare(`
              UPDATE pedidos
              SET productos = ?, statusPedido = 'recibido', fechaRecibido = ?, updated_at = ?
              WHERE id = ?
            `).run(JSON.stringify(finalProductos), now, now, id);
            message = "Recepción confirmada e inventario actualizado.";
            return;
          }

          if (nuevoStatus === "cancelado") {
            db.prepare(
              "UPDATE pedidos SET statusPedido = 'cancelado', updated_at = ? WHERE id = ?"
            ).run(now, id);
            message = "Pedido cancelado.";
            return;
          }

          if (existing.statusPedido === "pendiente" && !nuevoStatus) {
            let nextProductos = safeJsonParse(existing.productos, []);
            if (req.body.productos !== undefined) {
              validateProductosArray(req.body.productos);
              nextProductos = req.body.productos;
            }
            const nextProveedor =
              req.body.idProveedor !== undefined ? Number(req.body.idProveedor) : existing.idProveedor;
            const nextContacto =
              req.body.tipoContacto !== undefined ? req.body.tipoContacto : existing.tipoContacto;

            if (!VALID_CONTACTS.includes(nextContacto)) {
              throw new Error("El tipo de contacto no es valido.");
            }

            db.prepare(`
              UPDATE pedidos
              SET productos = ?, idProveedor = ?, tipoContacto = ?, updated_at = ?
              WHERE id = ?
            `).run(JSON.stringify(nextProductos), nextProveedor, nextContacto, now, id);
            message = "Pedido actualizado.";
            return;
          }

          const transitionErr = new Error(
            `Transición no permitida: '${existing.statusPedido}' -> '${nuevoStatus}'.`
          );
          transitionErr.statusCode = 422;
          throw transitionErr;
        });

        const updated = db.prepare("SELECT * FROM pedidos WHERE id = ?").get(id);
        return res.status(200).json({
          message,
          pedido: attachProveedores(db, [updated])[0],
        });
      } catch (err) {
        const status = err.statusCode || 422;
        return res.status(status).json({ error: err.message });
      }
    },

    /**
     * Elimina un pedido únicamente si aún se encuentra en estado 'pendiente'.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT id, statusPedido FROM pedidos WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Pedido no encontrado." });
      }

      if (existing.statusPedido !== "pendiente") {
        return res.status(409).json({
          error:
            "Solo se pueden eliminar pedidos en estado pendiente. Para otros estados, usa cancelar.",
        });
      }

      db.prepare("DELETE FROM pedidos WHERE id = ?").run(id);
      return res.status(200).json({ message: "Pedido eliminado exitosamente." });
    },
  };
}
