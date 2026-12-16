import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(SERVER_ROOT, ".env") });

/**
 * Obtiene o genera un secreto JWT persistente local para instalaciones de escritorio sin .env previo.
 *
 * @param {string} dataDir - Directorio persistente de datos del servidor.
 * @returns {string}
 */
function resolveJwtSecret(dataDir) {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const secretFile = path.join(dataDir, ".jwt_secret");

  if (fs.existsSync(secretFile)) {
    const existing = fs.readFileSync(secretFile, "utf8").trim();
    if (existing.length >= 16) {
      return existing;
    }
  }

  const generated = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

/**
 * Construye la configuración de ejecución del servidor admitiendo sobrescritura programática desde Electron.
 *
 * @param {object} [overrides] - Opciones opcionales inyectadas al iniciar el servidor.
 * @returns {object}
 */
export function buildConfig(overrides = {}) {
  const dataDir = path.resolve(
    overrides.dataDir || process.env.DATA_DIR || path.join(SERVER_ROOT, "data")
  );
  const dbPath = path.resolve(
    overrides.dbPath || process.env.DB_PATH || path.join(dataDir, "database.sqlite")
  );
  const publicDir = path.resolve(
    overrides.publicDir || process.env.PUBLIC_DIR || path.join(dataDir, "public")
  );
  const tempDir = path.resolve(
    overrides.tempDir || path.join(dataDir, "tmp")
  );

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(path.join(publicDir, "images", "productos"), { recursive: true });
  fs.mkdirSync(path.join(publicDir, "images", "paquetes"), { recursive: true });
  fs.mkdirSync(path.join(publicDir, "images", "branding"), { recursive: true });
  fs.mkdirSync(tempDir, { recursive: true });

  return {
    serverRoot: SERVER_ROOT,
    port: Number(overrides.port ?? process.env.PORT ?? 8000),
    host: overrides.host ?? process.env.HOST ?? "0.0.0.0",
    jwtSecret: overrides.jwtSecret || resolveJwtSecret(dataDir),
    jwtExpiresIn: overrides.jwtExpiresIn || process.env.JWT_EXPIRES_IN || "7d",
    corsOrigin: overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? "*",
    dataDir,
    dbPath,
    publicDir,
    tempDir,
  };
}
