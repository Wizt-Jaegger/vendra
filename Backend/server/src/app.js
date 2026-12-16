import cors from "cors";
import express from "express";
import multer from "multer";
import { methodOverrideMiddleware } from "./middleware/methodOverride.js";
import { createApiRouter } from "./routes/api.js";

/**
 * Crea y configura la instancia principal de Express con CORS, archivos estáticos, rutas /api y manejo de errores.
 *
 * @param {{ config: object, dbManager: import("./db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {import("express").Express}
 */
export function createApp(ctx) {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: ctx.config.corsOrigin === "*" ? true : ctx.config.corsOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ extended: true, limit: "15mb" }));
  app.use(methodOverrideMiddleware);

  // Servir archivos públicos (imágenes de productos, paquetes y branding) igual que Laravel public/
  app.use(express.static(ctx.config.publicDir));

  app.use("/api", createApiRouter(ctx));

  // Manejador 404 para rutas /api no existentes
  app.use("/api", (_req, res) => {
    return res.status(404).json({ error: "Ruta de API no encontrada." });
  });

  // Manejador centralizado de errores (incluyendo límites de Multer y JSON malformado)
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "El archivo excede el tamaño máximo permitido." });
      }
      return res.status(400).json({ error: `Error al subir archivo: ${err.message}` });
    }

    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "El cuerpo JSON enviado no es válido." });
    }

    const status = err?.statusCode || err?.status || 500;
    return res.status(status).json({
      error: err?.message || "Error interno del servidor.",
    });
  });

  return app;
}
