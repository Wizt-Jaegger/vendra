import fs from "node:fs";
import path from "node:path";
import { backup as sqliteOnlineBackup } from "node:sqlite";
import { ensureSchema } from "../db/schema.js";
import { createZipBuffer, readZipBuffer } from "../utils/zip.js";
import { safeUnlink } from "./spreadsheetService.js";

/**
 * Recorre recursivamente un directorio recolectando todos sus archivos relativos para empaquetado ZIP.
 *
 * @param {string} baseDir - Directorio raíz a recorrer.
 * @param {string} [currentDir=baseDir] - Directorio actual en la recursión.
 * @returns {Array<{ relativePath: string, absolutePath: string }>}
 */
function collectFilesRecursively(baseDir, currentDir = baseDir) {
  if (!fs.existsSync(currentDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursively(baseDir, abs));
    } else if (entry.isFile()) {
      results.push({
        relativePath: path.relative(baseDir, abs).replace(/\\/g, "/"),
        absolutePath: abs,
      });
    }
  }
  return results;
}

/**
 * Genera un respaldo consistente en línea (.backup en formato ZIP) con database.sqlite y public/.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {Promise<Buffer>}
 */
export async function buildBackupArchive({ config, dbManager }) {
  const snapshotPath = path.join(config.tempDir, `snapshot_${Date.now()}.sqlite`);

  try {
    await sqliteOnlineBackup(dbManager.connection, snapshotPath);
    const entries = [
      {
        name: "database.sqlite",
        data: fs.readFileSync(snapshotPath),
      },
    ];

    const publicFiles = collectFilesRecursively(config.publicDir);
    for (const file of publicFiles) {
      entries.push({
        name: `public/${file.relativePath}`,
        data: fs.readFileSync(file.absolutePath),
      });
    }

    return createZipBuffer(entries);
  } finally {
    safeUnlink(snapshotPath);
  }
}

/**
 * Restaura de forma segura un archivo .backup validando la cabecera SQLite y evitando path traversal.
 *
 * @param {string} uploadedPath - Ruta temporal del archivo .backup subido.
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 */
export function restoreBackupArchive(uploadedPath, { config, dbManager }) {
  const zipBuffer = fs.readFileSync(uploadedPath);
  const entries = readZipBuffer(zipBuffer);

  const dbEntry = entries.get("database.sqlite");
  if (!dbEntry) {
    const err = new Error("El archivo de respaldo no contiene database.sqlite.");
    err.statusCode = 422;
    throw err;
  }

  const sqliteHeader = dbEntry.subarray(0, 16).toString("utf8");
  if (!sqliteHeader.startsWith("SQLite format 3")) {
    const err = new Error("El archivo database.sqlite dentro del respaldo no es válido.");
    err.statusCode = 422;
    throw err;
  }

  const publicRoot = path.resolve(config.publicDir);

  dbManager.close();

  try {
    safeUnlink(`${config.dbPath}-wal`);
    safeUnlink(`${config.dbPath}-shm`);
    fs.writeFileSync(config.dbPath, dbEntry);

    for (const [entryName, content] of entries.entries()) {
      if (!entryName.startsWith("public/")) continue;
      const rel = entryName.slice("public/".length);
      if (!rel || rel.includes("..")) continue;

      const dest = path.resolve(publicRoot, rel);
      if (!dest.startsWith(publicRoot + path.sep) && dest !== publicRoot) {
        continue;
      }

      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content);
    }
  } finally {
    dbManager.open();
    ensureSchema(dbManager);
  }
}
