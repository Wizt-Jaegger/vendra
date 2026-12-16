import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildConfig } from "../config/env.js";
import { DatabaseManager } from "../db/connection.js";
import { ensureSchema } from "../db/schema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEGACY_BACKEND_ROOT = path.resolve(__dirname, "../../../backend");

/**
 * Copia recursivamente un directorio sin sobrescribir archivos que ya existan en destino.
 *
 * @param {string} src - Directorio origen.
 * @param {string} dest - Directorio destino.
 */
function copyDirIfMissing(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirIfMissing(srcPath, destPath);
    } else if (entry.isFile() && !fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Copia de forma no destructiva la base de datos SQLite e imágenes públicas del backend Laravel
 * hacia Backend/server/data/ y aplica el esquema actualizado (incluyendo store_settings).
 */
function seedFromLegacy() {
  const config = buildConfig();
  const legacyDb = path.join(LEGACY_BACKEND_ROOT, "database", "database.sqlite");
  const legacyImages = path.join(LEGACY_BACKEND_ROOT, "public", "images");

  if (!fs.existsSync(config.dbPath)) {
    if (!fs.existsSync(legacyDb)) {
      console.error("No se encontró la base de datos heredada:", legacyDb);
      process.exit(1);
    }
    fs.copyFileSync(legacyDb, config.dbPath);
    console.log("Base de datos heredada copiada a:", config.dbPath);
  } else {
    console.log("La base de datos de destino ya existe; no se sobrescribió:", config.dbPath);
  }

  copyDirIfMissing(legacyImages, path.join(config.publicDir, "images"));

  const dbManager = new DatabaseManager(config.dbPath);
  ensureSchema(dbManager);
  const counts = {
    users: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM users").get().c,
    productos: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM productos").get().c,
    ventas: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM ventas").get().c,
    paquetes: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM paquetes").get().c,
    proveedores: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM proveedores").get().c,
    store_settings: dbManager.connection.prepare("SELECT COUNT(*) AS c FROM store_settings").get().c,
  };
  dbManager.close();

  console.log("Esquema verificado y datos preservados:", counts);
}

seedFromLegacy();
