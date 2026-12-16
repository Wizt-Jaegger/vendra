import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { buildConfig } from "./config/env.js";
import { DatabaseManager } from "./db/connection.js";
import { ensureSchema } from "./db/schema.js";

/**
 * Enlaza la aplicación Express en un puerto, intentando puertos consecutivos si allowPortFallback está activo.
 *
 * @param {import("express").Express} app - Aplicación Express.
 * @param {string} host - Dirección de escucha.
 * @param {number} preferredPort - Puerto preferido (0 asigna uno libre automáticamente).
 * @param {boolean} allowPortFallback - Si es true, busca otro puerto disponible ante EADDRINUSE.
 * @returns {Promise<import("node:http").Server>}
 */
async function listenWithFallback(app, host, preferredPort, allowPortFallback) {
  const tryListen = (port) =>
    new Promise((resolve, reject) => {
      const srv = app.listen(port, host, () => resolve(srv));
      srv.on("error", reject);
    });

  try {
    return await tryListen(preferredPort);
  } catch (err) {
    if (!allowPortFallback || err?.code !== "EADDRINUSE" || preferredPort === 0) {
      throw err;
    }

    for (let candidate = preferredPort + 1; candidate <= preferredPort + 50; candidate++) {
      try {
        return await tryListen(candidate);
      } catch (nextErr) {
        if (nextErr?.code !== "EADDRINUSE") {
          throw nextErr;
        }
      }
    }

    return tryListen(0);
  }
}

/**
 * Inicializa la base de datos SQLite, crea la app Express y levanta el servidor HTTP.
 * Exportado para uso directo por CLI y embebido desde el proceso principal de Electron.
 *
 * @param {object} [overrides] - Opciones opcionales (port, host, dataDir, dbPath, publicDir, jwtSecret, allowPortFallback).
 * @returns {Promise<{ server: import("node:http").Server, app: import("express").Express, config: object, dbManager: DatabaseManager, port: number, close: () => Promise<void> }>}
 */
export async function startServer(overrides = {}) {
  const config = buildConfig(overrides);
  const dbManager = new DatabaseManager(config.dbPath);
  ensureSchema(dbManager);

  const app = createApp({ config, dbManager });
  const server = await listenWithFallback(
    app,
    config.host,
    config.port,
    Boolean(overrides.allowPortFallback)
  );

  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : config.port;

  /**
   * Detiene el servidor HTTP y cierra SQLite haciendo checkpoint WAL limpio.
   */
  const close = () =>
    new Promise((resolve) => {
      server.close(() => {
        dbManager.close();
        resolve();
      });
    });

  return {
    server,
    app,
    config,
    dbManager,
    port: actualPort,
    close,
  };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  startServer()
    .then(({ config, port, close }) => {
      console.log(`Vendra Server escuchando en http://${config.host}:${port}`);

      const shutdown = async () => {
        await close();
        process.exit(0);
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((err) => {
      console.error("No se pudo iniciar el servidor:", err);
      process.exit(1);
    });
}
