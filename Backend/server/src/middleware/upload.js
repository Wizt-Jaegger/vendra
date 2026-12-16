import path from "node:path";
import multer from "multer";

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

/**
 * Crea middlewares Multer configurados para subidas temporales de imágenes, hojas de cálculo y respaldos.
 *
 * @param {object} config - Configuración del servidor con tempDir.
 * @returns {{ imageUpload: import("multer").Multer, spreadsheetUpload: import("multer").Multer, backupUpload: import("multer").Multer }}
 */
export function createUploaders(config) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.tempDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}${ext}`;
      cb(null, unique);
    },
  });

  const imageUpload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIME.has(file.mimetype)) {
        return cb(null, true);
      }
      return cb(new Error("Tipo de imagen no permitido. Usa PNG, JPG, WEBP o SVG."));
    },
  });

  const spreadsheetUpload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 },
  });

  const backupUpload = multer({
    storage,
    limits: { fileSize: 250 * 1024 * 1024 },
  });

  return { imageUpload, spreadsheetUpload, backupUpload };
}
