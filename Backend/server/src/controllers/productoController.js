import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  buildProductsXlsxBuffer,
  cleanNumber,
  cleanText,
  ensureUtf8,
  getExtension,
  parseProductSpreadsheet,
  safeUnlink,
  stripAccents,
} from "../services/spreadsheetService.js";
import { formatCompactDate, formatFileTimestamp, formatSqlDateTime } from "../utils/date.js";
import { formatZodErrors, sendValidationError, slugifyFilename } from "../utils/validation.js";

const DEFAULT_PRODUCT_PHOTO = "images/productos/default.png";

const productoSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre del producto es obligatorio."),
  descripcion: z.string().nullable().optional(),
  cantidad: z.coerce.number().finite(),
  unidad_medida: z.string().trim().min(1, "La unidad de medida es obligatoria."),
  categoria: z.string().trim().min(1, "La categoría es obligatoria."),
  codigo_barra: z.string().trim().nullable().optional(),
  precio_compra: z.coerce.number().finite(),
  precio_venta: z.coerce.number().finite(),
  marca: z.string().nullable().optional(),
  proveedor: z.string().nullable().optional(),
});

/**
 * Limpia cadenas UTF-8 de un registro de producto para preservar el formato de ProductoResource.
 *
 * @param {object} row - Registro de producto obtenido de SQLite.
 * @returns {object}
 */
function serializeProducto(row) {
  if (!row) return null;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === "string" ? ensureUtf8(v) : v;
  }
  return out;
}

/**
 * Elimina una foto de producto si existe y no es la imagen predeterminada.
 *
 * @param {string} publicDir - Directorio público raíz.
 * @param {string|null} relPath - Ruta relativa de la imagen.
 */
function deleteProductPhotoIfCustom(publicDir, relPath) {
  if (!relPath || relPath === DEFAULT_PRODUCT_PHOTO || !relPath.startsWith("images/productos/")) {
    return;
  }
  const fullPath = path.resolve(publicDir, relPath);
  const root = path.resolve(publicDir, "images", "productos");
  if (fullPath.startsWith(root) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

/**
 * Genera un código de barras único cuando el producto no incluye uno manual.
 *
 * @param {import("node:sqlite").DatabaseSync} db - Conexión SQLite.
 * @param {number} productId - ID del producto.
 * @param {number} cantidad - Cantidad inicial del producto.
 * @param {number|null} [excludeId=null] - ID a excluir durante actualizaciones.
 * @returns {string}
 */
function generateUniqueBarcode(db, productId, cantidad, excludeId = null) {
  const base = `${productId}-${formatCompactDate()}-${cantidad}`;
  let candidate = base;
  let counter = 1;

  while (true) {
    const row = excludeId
      ? db
          .prepare("SELECT id FROM productos WHERE codigo_barra = ? AND id != ?")
          .get(candidate, excludeId)
      : db.prepare("SELECT id FROM productos WHERE codigo_barra = ?").get(candidate);
    if (!row) {
      return candidate;
    }
    candidate = `${base}-${counter++}`;
  }
}

/**
 * Crea el controlador de productos, inventario y operaciones de importación/exportación de hojas de cálculo.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createProductoController({ config, dbManager }) {
  return {
    /**
     * Devuelve el catálogo completo de productos en formato { data: [...] }.
     */
    index(_req, res) {
      const db = dbManager.connection;
      const rows = db.prepare("SELECT * FROM productos ORDER BY id ASC").all();
      return res.status(200).json({ data: rows.map(serializeProducto) });
    },

    /**
     * Crea un producto nuevo, genera código de barras si falta y guarda la foto opcional.
     */
    store(req, res) {
      const parsed = productoSchema.safeParse(req.body);
      if (!parsed.success) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const data = parsed.data;
      const db = dbManager.connection;
      const now = formatSqlDateTime();

      try {
        const info = db
          .prepare(`
            INSERT INTO productos (
              nombre, descripcion, cantidad, unidad_medida, foto,
              categoria, codigo_barra, precio_compra, precio_venta,
              marca, proveedor, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            data.nombre,
            data.descripcion ?? null,
            Math.trunc(data.cantidad),
            data.unidad_medida,
            DEFAULT_PRODUCT_PHOTO,
            data.categoria,
            data.precio_compra,
            data.precio_venta,
            data.marca ?? null,
            data.proveedor ?? null,
            now,
            now
          );

        const productId = Number(info.lastInsertRowid);
        const providedBarcode = data.codigo_barra && data.codigo_barra.trim() !== "" ? data.codigo_barra.trim() : null;
        const barcode = providedBarcode || generateUniqueBarcode(db, productId, Math.trunc(data.cantidad));

        let fotoPath = DEFAULT_PRODUCT_PHOTO;
        if (req.file) {
          const ext = getExtension(req.file.originalname) || "png";
          const safeName = `${slugifyFilename(barcode)}_${slugifyFilename(data.nombre)}.${ext}`;
          const destPath = path.join(config.publicDir, "images", "productos", safeName);
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.renameSync(req.file.path, destPath);
          fotoPath = `images/productos/${safeName}`;
        }

        db.prepare("UPDATE productos SET codigo_barra = ?, foto = ?, updated_at = ? WHERE id = ?").run(
          barcode,
          fotoPath,
          formatSqlDateTime(),
          productId
        );

        const created = db.prepare("SELECT * FROM productos WHERE id = ?").get(productId);
        return res.status(200).json(serializeProducto(created));
      } catch (err) {
        safeUnlink(req.file?.path);
        return res.status(500).json({ error: `Error al crear producto: ${err.message}` });
      }
    },

    /**
     * Devuelve el detalle de un producto por su ID.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const row = dbManager.connection.prepare("SELECT * FROM productos WHERE id = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Producto no encontrado." });
      }
      return res.status(200).json(serializeProducto(row));
    },

    /**
     * Actualiza los datos y/o fotografía de un producto existente.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM productos WHERE id = ?").get(id);
      if (!existing) {
        safeUnlink(req.file?.path);
        return res.status(404).json({ error: "Producto no encontrado." });
      }

      const parsed = productoSchema.safeParse(req.body);
      if (!parsed.success) {
        safeUnlink(req.file?.path);
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const data = parsed.data;
      const cantidad = Math.trunc(data.cantidad);
      let barcode =
        data.codigo_barra && data.codigo_barra.trim() !== ""
          ? data.codigo_barra.trim()
          : existing.codigo_barra;

      if (!barcode) {
        barcode = generateUniqueBarcode(db, id, cantidad, id);
      }

      let fotoPath = existing.foto || DEFAULT_PRODUCT_PHOTO;
      if (req.file) {
        deleteProductPhotoIfCustom(config.publicDir, existing.foto);
        const ext = getExtension(req.file.originalname) || "png";
        const safeName = `${slugifyFilename(barcode)}_${slugifyFilename(data.nombre)}.${ext}`;
        const destPath = path.join(config.publicDir, "images", "productos", safeName);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.renameSync(req.file.path, destPath);
        fotoPath = `images/productos/${safeName}`;
      }

      const now = formatSqlDateTime();
      db.prepare(`
        UPDATE productos
        SET nombre = ?, descripcion = ?, cantidad = ?, unidad_medida = ?, foto = ?,
            categoria = ?, codigo_barra = ?, precio_compra = ?, precio_venta = ?,
            marca = ?, proveedor = ?, updated_at = ?
        WHERE id = ?
      `).run(
        data.nombre,
        data.descripcion ?? null,
        cantidad,
        data.unidad_medida,
        fotoPath,
        data.categoria,
        barcode,
        data.precio_compra,
        data.precio_venta,
        data.marca ?? null,
        data.proveedor ?? null,
        now,
        id
      );

      const updated = db.prepare("SELECT * FROM productos WHERE id = ?").get(id);
      return res.status(200).json(serializeProducto(updated));
    },

    /**
     * Elimina un producto y su imagen personalizada del disco.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT * FROM productos WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Producto no encontrado." });
      }

      deleteProductPhotoIfCustom(config.publicDir, existing.foto);
      db.prepare("DELETE FROM productos WHERE id = ?").run(id);
      return res.status(204).send();
    },

    /**
     * Importa productos desde .xlsx, .xml o .csv creando nuevos o actualizando stock y precios.
     */
    importSpreadsheet(req, res) {
      if (!req.file) {
        return sendValidationError(res, { file: ["Debes subir un archivo válido."] });
      }

      const ext = getExtension(req.file.originalname);
      if (!["xlsx", "xml", "csv", "txt"].includes(ext)) {
        safeUnlink(req.file.path);
        return res.status(422).json({
          error: "Formato no soportado. Sube un archivo .xlsx, .xml o .csv generado por el sistema.",
        });
      }

      let parsed;
      try {
        parsed = parseProductSpreadsheet(req.file.path, ext);
      } catch (err) {
        safeUnlink(req.file.path);
        return res.status(422).json({
          error: `No se pudo leer el archivo: ${err.message}`,
        });
      } finally {
        safeUnlink(req.file.path);
      }

      const { rows, columnMap } = parsed;
      if (!rows || rows.length === 0) {
        return res.status(422).json({
          error: "El archivo no contiene filas de productos para procesar.",
        });
      }

      let importedCount = 0;
      let updatedCount = 0;
      const warnings = [];

      try {
        dbManager.transaction(() => {
          const db = dbManager.connection;
          const existingRows = db.prepare("SELECT * FROM productos").all();
          const byBarcode = new Map();
          const byName = new Map();

          for (const existing of existingRows) {
            const code = cleanText(existing.codigo_barra);
            if (code !== null) byBarcode.set(code, existing);
            const name = cleanText(existing.nombre);
            if (name !== null) byName.set(name, existing);
          }

          const insertStmt = db.prepare(`
            INSERT INTO productos (
              nombre, descripcion, cantidad, unidad_medida, categoria,
              codigo_barra, precio_compra, precio_venta, marca, proveedor,
              foto, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);

          const updateStmt = db.prepare(`
            UPDATE productos
            SET cantidad = ?, precio_compra = ?, precio_venta = ?, updated_at = ?
            WHERE id = ?
          `);

          const now = formatSqlDateTime();
          let rowNum = 1;

          for (const data of rows) {
            rowNum++;
            const cell = (canonicalIdx) =>
              columnMap[canonicalIdx] !== undefined ? (data[columnMap[canonicalIdx]] ?? null) : null;

            const nombre = cleanText(cell(0));
            const descripcion = cleanText(cell(1));
            const cantidad = Math.max(0, Math.round(cleanNumber(cell(2))));
            const unidadMedida = cleanText(cell(3));
            const categoria = cleanText(cell(4));
            const barcode = cleanText(cell(5));
            const pCompra = Number(cleanNumber(cell(6)).toFixed(2));
            const pVenta = Number(cleanNumber(cell(7)).toFixed(2));
            const marca = cleanText(cell(8));
            const proveedor = cleanText(cell(9));

            if (barcode === null && nombre === null) {
              continue;
            }

            let producto = null;
            if (barcode !== null && byBarcode.has(barcode)) {
              producto = byBarcode.get(barcode);
            }
            if (!producto && nombre !== null && byName.has(nombre)) {
              producto = byName.get(nombre);
            }

            if (!producto) {
              const finalName = nombre ?? "Sin Nombre";
              const info = insertStmt.run(
                finalName,
                descripcion,
                cantidad,
                unidadMedida ?? "PZA",
                categoria ?? "General",
                barcode,
                pCompra,
                pVenta,
                marca ?? "Genérico",
                proveedor ?? "Desconocido",
                DEFAULT_PRODUCT_PHOTO,
                now,
                now
              );
              const created = {
                id: Number(info.lastInsertRowid),
                nombre: finalName,
                descripcion,
                cantidad,
                unidad_medida: unidadMedida ?? "PZA",
                categoria: categoria ?? "General",
                codigo_barra: barcode,
                precio_compra: pCompra,
                precio_venta: pVenta,
                marca: marca ?? "Genérico",
                proveedor: proveedor ?? "Desconocido",
                foto: DEFAULT_PRODUCT_PHOTO,
              };
              if (barcode !== null) byBarcode.set(barcode, created);
              byName.set(finalName, created);
              importedCount++;
            } else {
              let needsSave = false;
              let hasConflicts = false;

              if (Number(producto.cantidad) !== cantidad) {
                producto.cantidad = cantidad;
                needsSave = true;
              }
              if (Number(Number(producto.precio_compra).toFixed(2)) !== pCompra) {
                producto.precio_compra = pCompra;
                needsSave = true;
              }
              if (Number(Number(producto.precio_venta).toFixed(2)) !== pVenta) {
                producto.precio_venta = pVenta;
                needsSave = true;
              }

              const ignoredFields = {
                descripcion,
                unidad_medida: unidadMedida,
                categoria,
                marca,
                proveedor,
              };

              for (const [dbField, sheetValue] of Object.entries(ignoredFields)) {
                const currentValue = cleanText(producto[dbField]);
                if (sheetValue !== null && currentValue !== sheetValue) {
                  hasConflicts = true;
                  break;
                }
              }

              if (needsSave) {
                updateStmt.run(cantidad, pCompra, pVenta, now, producto.id);
                updatedCount++;
              }

              if (hasConflicts) {
                const identifier = barcode || nombre;
                warnings.push(
                  `Fila ${rowNum} (${identifier}): El producto ya existe. Solo se actualizaron cantidad y/o precios.`
                );
              }
            }
          }
        });

        return res.status(200).json({
          message: `Proceso completado. ${importedCount} productos nuevos, ${updatedCount} actualizados.`,
          warnings,
        });
      } catch (err) {
        return res.status(500).json({
          error: `Error al procesar el archivo: ${err.message}`,
        });
      }
    },

    /**
     * Descarga la plantilla vacía .xlsx con los encabezados oficiales.
     */
    downloadTemplate(_req, res) {
      const buffer = buildProductsXlsxBuffer([]);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", 'attachment; filename="plantilla_productos.xlsx"');
      return res.status(200).send(buffer);
    },

    /**
     * Exporta los productos filtrados a un archivo .xlsx descargable.
     */
    exportSpreadsheet(req, res) {
      let productos = dbManager.connection.prepare("SELECT * FROM productos ORDER BY id ASC").all();

      const nombreFiltro = cleanText(req.query.nombre);
      const categoriaFiltro = cleanText(req.query.categoria);
      const proveedorFiltro = cleanText(req.query.proveedor);
      const stockFiltro = cleanText(req.query.stock);

      if (categoriaFiltro !== null) {
        productos = productos.filter((p) => p.categoria === categoriaFiltro);
      }
      if (proveedorFiltro !== null) {
        productos = productos.filter((p) => p.proveedor === proveedorFiltro);
      }
      if (stockFiltro !== null) {
        productos = productos.filter((p) => {
          const stock = Number(p.cantidad);
          if (stockFiltro === "agotados") return stock === 0;
          if (stockFiltro === "por_agotarse") return stock > 0 && stock <= 5;
          if (stockFiltro === "disponibles") return stock > 5;
          return true;
        });
      }
      if (nombreFiltro !== null) {
        const tokens = stripAccents(nombreFiltro)
          .replace(/\s+/g, " ")
          .trim()
          .split(" ")
          .filter(Boolean);
        productos = productos.filter((p) => {
          const haystack = stripAccents(
            `${p.nombre || ""} ${p.codigo_barra || ""} ${p.categoria || ""} ${p.marca || ""}`
          );
          return tokens.every((tok) => haystack.includes(tok));
        });
      }

      const buffer = buildProductsXlsxBuffer(productos);
      const filename = `productos_${formatFileTimestamp()}.xlsx`;
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(buffer);
    },
  };
}
