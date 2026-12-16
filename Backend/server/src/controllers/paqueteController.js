import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ensureUtf8, getExtension, safeUnlink } from "../services/spreadsheetService.js";
import { formatSqlDateTime } from "../utils/date.js";
import { extractNestedArray, safeJsonParse } from "../utils/formParser.js";
import { formatZodErrors, sendValidationError, slugifyFilename, toBoolean } from "../utils/validation.js";

const DEFAULT_PACKAGE_PHOTO = "images/paquetes/default.png";

const paqueteItemSchema = z.object({
  id: z.coerce.number().int().positive("ID de producto inválido."),
  cantidad: z.coerce.number().int().min(1, "La cantidad de cada producto debe ser al menos 1."),
});

const paqueteSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre del paquete es obligatorio.").max(255),
  descripcion: z.string().nullable().optional(),
  precio: z.coerce.number().min(0, "El precio debe ser mayor o igual a 0."),
  activo: z.boolean().optional(),
  productos: z.array(paqueteItemSchema).min(1, "El paquete debe tener al menos un producto."),
});

/**
 * Elimina de disco la fotografía personalizada de un paquete si existe.
 *
 * @param {string} publicDir - Directorio público raíz.
 * @param {string|null} relPath - Ruta relativa almacenada.
 */
function deletePackagePhotoIfCustom(publicDir, relPath) {
  if (!relPath || relPath === DEFAULT_PACKAGE_PHOTO || !relPath.startsWith("images/paquetes/")) {
    return;
  }
  const fullPath = path.resolve(publicDir, relPath);
  const root = path.resolve(publicDir, "images", "paquetes");
  if (fullPath.startsWith(root) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

/**
 * Enriquece una lista de paquetes con los datos de sus productos usando una sola consulta SQL (sin N+1).
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<object>} rows - Registros crudos de la tabla paquetes.
 * @returns {Array<object>}
 */
function enrichPaquetes(db, rows) {
  const productIds = new Set();
  const parsedRows = rows.map((row) => {
    const items = safeJsonParse(row.productos, []);
    const list = Array.isArray(items) ? items : [];
    for (const item of list) {
      const id = Number(item?.id);
      if (Number.isInteger(id) && id > 0) {
        productIds.add(id);
      }
    }
    return { row, items: list };
  });

  const productMap = new Map();
  if (productIds.size > 0) {
    const ids = Array.from(productIds);
    const placeholders = ids.map(() => "?").join(", ");
    const products = db
      .prepare(`SELECT id, nombre, foto, precio_compra, precio_venta, cantidad FROM productos WHERE id IN (${placeholders})`)
      .all(...ids);
    for (const prod of products) {
      productMap.set(prod.id, prod);
    }
  }

  return parsedRows.map(({ row, items }) => ({
    id: row.id,
    nombre: ensureUtf8(row.nombre),
    descripcion: row.descripcion ? ensureUtf8(row.descripcion) : null,
    productos: items.map((item) => {
      const id = Number(item.id);
      const prod = productMap.get(id);
      return {
        id,
        cantidad: Number(item.cantidad),
        nombre: prod ? ensureUtf8(prod.nombre) : `Producto #${id}`,
        foto: prod?.foto || "images/productos/default.png",
        precio_compra: prod?.precio_compra ?? 0,
        precio_venta: prod?.precio_venta ?? 0,
      };
    }),
    precio: row.precio,
    foto: row.foto || DEFAULT_PACKAGE_PHOTO,
    activo: Boolean(row.activo),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));
}

/**
 * Descuenta el inventario de todos los productos incluidos en los paquetes vendidos (ejecutar dentro de transacción).
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<{ id: number, cantidad?: number }>} paquetesVendidos - Paquetes incluidos en la venta.
 */
export function decrementarStockPaquetes(db, paquetesVendidos) {
  const selectPaquete = db.prepare("SELECT productos FROM paquetes WHERE id = ?");
  const decrementProd = db.prepare("UPDATE productos SET cantidad = cantidad - ? WHERE id = ?");

  for (const item of paquetesVendidos || []) {
    const paquete = selectPaquete.get(Number(item.id));
    if (!paquete) continue;
    const cantidadPaquetes = Math.max(1, Number(item.cantidad ?? 1));
    const productos = safeJsonParse(paquete.productos, []);
    for (const prod of productos) {
      const unidades = Number(prod.cantidad) * cantidadPaquetes;
      decrementProd.run(unidades, Number(prod.id));
    }
  }
}

/**
 * Restaura el inventario de los productos incluidos en paquetes cancelados o eliminados (ejecutar dentro de transacción).
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {Array<{ id: number, cantidad?: number }>} paquetesVendidos - Paquetes de la venta cancelada.
 */
export function incrementarStockPaquetes(db, paquetesVendidos) {
  const selectPaquete = db.prepare("SELECT productos FROM paquetes WHERE id = ?");
  const incrementProd = db.prepare("UPDATE productos SET cantidad = cantidad + ? WHERE id = ?");

  for (const item of paquetesVendidos || []) {
    const paquete = selectPaquete.get(Number(item.id));
    if (!paquete) continue;
    const cantidadPaquetes = Math.max(1, Number(item.cantidad ?? 1));
    const productos = safeJsonParse(paquete.productos, []);
    for (const prod of productos) {
      const unidades = Number(prod.cantidad) * cantidadPaquetes;
      incrementProd.run(unidades, Number(prod.id));
    }
  }
}

/**
 * Crea el controlador CRUD de paquetes promocionales sin consultas N+1.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createPaqueteController({ config, dbManager }) {
  /**
   * Normaliza y valida el payload de un paquete (soportando JSON y FormData con corchetes).
   */
  function parsePaquetePayload(body) {
    const productos = extractNestedArray(body, "productos");
    const candidate = {
      nombre: body?.nombre,
      descripcion: body?.descripcion ?? null,
      precio: body?.precio,
      activo: body?.activo !== undefined ? toBoolean(body.activo, true) : undefined,
      productos,
    };
    return paqueteSchema.safeParse(candidate);
  }

  /**
   * Comprueba en una sola consulta que todos los IDs de producto referenciados existan.
   */
  function verifyProductsExist(db, items) {
    const uniqueIds = Array.from(new Set(items.map((i) => i.id)));
    const placeholders = uniqueIds.map(() => "?").join(", ");
    const found = db
      .prepare(`SELECT id FROM productos WHERE id IN (${placeholders})`)
      .all(...uniqueIds);
    return found.length === uniqueIds.length;
  }

  return {
    /**
     * Lista los paquetes activos por defecto, o todos cuando se solicita ?todos=1.
     */
    index(req, res) {
      const db = dbManager.connection;
      const includeAll = toBoolean(req.query.todos, false);
      const rows = includeAll
        ? db.prepare("SELECT * FROM paquetes ORDER BY nombre ASC").all()
        : db.prepare("SELECT * FROM paquetes WHERE activo = 1 ORDER BY nombre ASC").all();

      return res.status(200).json(enrichPaquetes(db, rows));
    },

    /**
     * Crea un paquete nuevo validando existencia de productos y guardando fotografía opcional.
     */
    store(req, res) {
      const parsed = parsePaquetePayload(req.body);
      if (!parsed.success) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const db = dbManager.connection;
      if (!verifyProductsExist(db, parsed.data.productos)) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, {
          productos: ["Uno de los productos seleccionados no existe."],
        });
      }

      let foto = DEFAULT_PACKAGE_PHOTO;
      if (req.file) {
        const ext = getExtension(req.file.originalname) || "png";
        const filename = `paquete_${Math.floor(Date.now() / 1000)}_${slugifyFilename(parsed.data.nombre)}.${ext}`;
        const destPath = path.join(config.publicDir, "images", "paquetes", filename);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.renameSync(req.file.path, destPath);
        foto = `images/paquetes/${filename}`;
      }

      const now = formatSqlDateTime();
      const info = db
        .prepare(`
          INSERT INTO paquetes (nombre, descripcion, productos, precio, foto, activo, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          parsed.data.nombre,
          parsed.data.descripcion ?? null,
          JSON.stringify(parsed.data.productos),
          parsed.data.precio,
          foto,
          parsed.data.activo === false ? 0 : 1,
          now,
          now
        );

      const created = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(Number(info.lastInsertRowid));
      return res.status(201).json(enrichPaquetes(db, [created])[0]);
    },

    /**
     * Devuelve el detalle enriquecido de un paquete por su ID.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const row = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Paquete no encontrado." });
      }
      return res.status(200).json(enrichPaquetes(db, [row])[0]);
    },

    /**
     * Actualiza los datos, lista de productos y/o fotografía de un paquete existente.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      if (!existing) {
        safeUnlink(req.file?.path);
        return res.status(404).json({ error: "Paquete no encontrado." });
      }

      const parsed = parsePaquetePayload(req.body);
      if (!parsed.success) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      if (!verifyProductsExist(db, parsed.data.productos)) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, {
          productos: ["Uno de los productos seleccionados no existe."],
        });
      }

      let foto = existing.foto || DEFAULT_PACKAGE_PHOTO;
      if (req.file) {
        deletePackagePhotoIfCustom(config.publicDir, existing.foto);
        const ext = getExtension(req.file.originalname) || "png";
        const filename = `paquete_${Math.floor(Date.now() / 1000)}_${slugifyFilename(parsed.data.nombre)}.${ext}`;
        const destPath = path.join(config.publicDir, "images", "paquetes", filename);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.renameSync(req.file.path, destPath);
        foto = `images/paquetes/${filename}`;
      }

      const activo =
        parsed.data.activo !== undefined ? (parsed.data.activo ? 1 : 0) : existing.activo;
      const now = formatSqlDateTime();

      db.prepare(`
        UPDATE paquetes
        SET nombre = ?, descripcion = ?, productos = ?, precio = ?, foto = ?, activo = ?, updated_at = ?
        WHERE id = ?
      `).run(
        parsed.data.nombre,
        parsed.data.descripcion ?? null,
        JSON.stringify(parsed.data.productos),
        parsed.data.precio,
        foto,
        activo,
        now,
        id
      );

      const updated = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      return res.status(200).json(enrichPaquetes(db, [updated])[0]);
    },

    /**
     * Desactiva lógicamente un paquete o lo elimina permanentemente cuando se envía ?permanente=1.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Paquete no encontrado." });
      }

      if (toBoolean(req.query.permanente, false)) {
        deletePackagePhotoIfCustom(config.publicDir, existing.foto);
        db.prepare("DELETE FROM paquetes WHERE id = ?").run(id);
        return res.status(200).json({ message: "Paquete eliminado permanentemente." });
      }

      db.prepare("UPDATE paquetes SET activo = 0, updated_at = ? WHERE id = ?").run(
        formatSqlDateTime(),
        id
      );
      return res.status(200).json({ message: "Paquete desactivado correctamente." });
    },

    /**
     * Reactiva un paquete previamente desactivado.
     */
    reactivar(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Paquete no encontrado." });
      }

      db.prepare("UPDATE paquetes SET activo = 1, updated_at = ? WHERE id = ?").run(
        formatSqlDateTime(),
        id
      );
      const updated = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      return res.status(200).json(enrichPaquetes(db, [updated])[0]);
    },

    /**
     * Verifica la disponibilidad de stock de todos los productos que integran un paquete en una sola consulta.
     */
    disponibilidad(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const row = db.prepare("SELECT * FROM paquetes WHERE id = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Paquete no encontrado." });
      }

      const rawItems = safeJsonParse(row.productos, []);
      const ids = Array.from(new Set(rawItems.map((i) => Number(i.id)).filter(Boolean)));
      const productMap = new Map();

      if (ids.length > 0) {
        const placeholders = ids.map(() => "?").join(", ");
        const products = db
          .prepare(`SELECT id, nombre, cantidad FROM productos WHERE id IN (${placeholders})`)
          .all(...ids);
        for (const p of products) {
          productMap.set(p.id, p);
        }
      }

      let disponible = true;
      const items = rawItems.map((item) => {
        const prod = productMap.get(Number(item.id));
        const stockOk = Boolean(prod && Number(prod.cantidad) >= Number(item.cantidad));
        if (!stockOk) disponible = false;
        return {
          id: Number(item.id),
          nombre: prod ? ensureUtf8(prod.nombre) : `Producto #${item.id}`,
          requerida: Number(item.cantidad),
          disponible: prod ? Number(prod.cantidad) : 0,
          stock_suficiente: stockOk,
        };
      });

      return res.status(200).json({ disponible, items });
    },
  };
}
