import express from "express";
import { createAuthController } from "../controllers/authController.js";
import { createBackupController } from "../controllers/backupController.js";
import { createBrandingController } from "../controllers/brandingController.js";
import { createHaciendaController } from "../controllers/haciendaController.js";
import { createHealthController } from "../controllers/healthController.js";
import { createPaqueteController } from "../controllers/paqueteController.js";
import { createPedidoController } from "../controllers/pedidoController.js";
import { createProductoController } from "../controllers/productoController.js";
import { createProveedorController } from "../controllers/proveedorController.js";
import { createReembolsoController } from "../controllers/reembolsoController.js";
import { createVentaController } from "../controllers/ventaController.js";
import { createAuthMiddleware, requireRole } from "../middleware/auth.js";
import { createUploaders } from "../middleware/upload.js";

/**
 * Construye el enrutador /api aplicando autenticación JWT y control de acceso por rol en todas las rutas protegidas.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {import("express").Router}
 */
export function createApiRouter(ctx) {
  const router = express.Router();
  const requireAuth = createAuthMiddleware(ctx);
  const { imageUpload, spreadsheetUpload, backupUpload } = createUploaders(ctx.config);

  const STAFF_ROLES = ["cajero", "admin", "superAdmin"];
  const ADMIN_ROLES = ["admin", "superAdmin"];
  const SUPER_ROLES = ["superAdmin"];

  const health = createHealthController(ctx);
  const auth = createAuthController(ctx);
  const branding = createBrandingController(ctx);
  const productos = createProductoController(ctx);
  const paquetes = createPaqueteController(ctx);
  const ventas = createVentaController(ctx);
  const reembolsos = createReembolsoController(ctx);
  const proveedores = createProveedorController(ctx);
  const pedidos = createPedidoController(ctx);
  const haciendas = createHaciendaController(ctx);
  const backup = createBackupController(ctx);

  // --- Rutas públicas (descubrimiento LAN, branding previo a login y acceso) ---
  router.get("/health", health.health);
  router.get("/branding", branding.show);
  router.get("/setup/status", auth.setupStatus);
  router.post("/setup/initial-admin", auth.setupInitialAdmin);
  router.post("/registrar", auth.registrar);
  router.post("/login", auth.login);

  // --- Sesión y perfil de usuario autenticado ---
  router.get("/dashboard", requireAuth, auth.dashboard);
  router.post("/logout", requireAuth, auth.logout);
  router.put("/actualizar", requireAuth, auth.actualizar);
  router.get("/usuarios-nombres", requireAuth, requireRole(...STAFF_ROLES), auth.consultarNombres);
  router.get("/consultar", requireAuth, requireRole(...ADMIN_ROLES), auth.consultar);
  router.post("/usuarios/crear-admin", requireAuth, requireRole(...SUPER_ROLES), auth.crearUsuarioAdmin);
  router.delete("/eliminar", requireAuth, requireRole(...SUPER_ROLES), auth.eliminar);

  // --- Configuración de marca, tema y tienda (escritura exclusiva superAdmin) ---
  router.put("/branding", requireAuth, requireRole(...SUPER_ROLES), branding.update);
  router.post(
    "/branding/asset",
    requireAuth,
    requireRole(...SUPER_ROLES),
    imageUpload.single("file"),
    branding.uploadAsset
  );
  router.delete("/branding/asset", requireAuth, requireRole(...SUPER_ROLES), branding.deleteAsset);
  router.post("/branding/reset", requireAuth, requireRole(...SUPER_ROLES), branding.reset);

  // --- Respaldos y restauración (.backup, exclusivo superAdmin) ---
  router.get("/backup/download", requireAuth, requireRole(...SUPER_ROLES), backup.downloadBackup);
  router.post(
    "/backup/restore",
    requireAuth,
    requireRole(...SUPER_ROLES),
    backupUpload.single("backup_file"),
    backup.restoreBackup
  );

  // --- Productos e importación/exportación de hojas de cálculo ---
  router.get("/productos/plantilla", requireAuth, requireRole(...ADMIN_ROLES), productos.downloadTemplate);
  router.get("/productos/exportar", requireAuth, requireRole(...ADMIN_ROLES), productos.exportSpreadsheet);
  router.post(
    "/productos/importar",
    requireAuth,
    requireRole(...SUPER_ROLES),
    spreadsheetUpload.single("file"),
    productos.importSpreadsheet
  );
  router.get("/productos", requireAuth, requireRole(...STAFF_ROLES), productos.index);
  router.post(
    "/productos",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    productos.store
  );
  router.get("/productos/:id", requireAuth, requireRole(...STAFF_ROLES), productos.show);
  router.put(
    "/productos/:id",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    productos.update
  );
  router.post(
    "/productos/:id",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    productos.update
  );
  router.delete("/productos/:id", requireAuth, requireRole(...ADMIN_ROLES), productos.destroy);

  // --- Paquetes promocionales ---
  router.get("/paquetes", requireAuth, requireRole(...STAFF_ROLES), paquetes.index);
  router.get("/paquetes/:id/disponibilidad", requireAuth, requireRole(...STAFF_ROLES), paquetes.disponibilidad);
  router.get("/paquetes/:id", requireAuth, requireRole(...STAFF_ROLES), paquetes.show);
  router.post(
    "/paquetes",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    paquetes.store
  );
  router.put(
    "/paquetes/:id",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    paquetes.update
  );
  router.post(
    "/paquetes/:id",
    requireAuth,
    requireRole(...ADMIN_ROLES),
    imageUpload.single("foto"),
    paquetes.update
  );
  router.delete("/paquetes/:id", requireAuth, requireRole(...ADMIN_ROLES), paquetes.destroy);
  router.post("/paquetes/:id/reactivar", requireAuth, requireRole(...ADMIN_ROLES), paquetes.reactivar);

  // --- Ventas POS y consulta histórica ---
  router.get("/ventas/mis-ventas", requireAuth, requireRole(...STAFF_ROLES), ventas.misVentas);
  router.get("/ventas", requireAuth, requireRole(...STAFF_ROLES), ventas.index);
  router.post("/ventas", requireAuth, requireRole(...STAFF_ROLES), ventas.store);
  router.get("/ventas/:id", requireAuth, requireRole(...STAFF_ROLES), ventas.show);
  router.put("/ventas/:id", requireAuth, requireRole(...ADMIN_ROLES), ventas.update);
  router.delete("/ventas/:id", requireAuth, requireRole(...SUPER_ROLES), ventas.destroy);

  // --- Reembolsos ---
  router.get("/reembolsos", requireAuth, requireRole(...ADMIN_ROLES), reembolsos.index);
  router.post("/reembolsos", requireAuth, requireRole(...ADMIN_ROLES), reembolsos.store);
  router.get("/reembolsos/:id", requireAuth, requireRole(...ADMIN_ROLES), reembolsos.show);
  router.put("/reembolsos/:id", requireAuth, requireRole(...ADMIN_ROLES), reembolsos.update);
  router.delete("/reembolsos/:id", requireAuth, requireRole(...ADMIN_ROLES), reembolsos.destroy);

  // --- Proveedores ---
  router.get("/proveedores", requireAuth, requireRole(...ADMIN_ROLES), proveedores.index);
  router.post("/proveedores", requireAuth, requireRole(...ADMIN_ROLES), proveedores.store);
  router.get("/proveedores/:id", requireAuth, requireRole(...ADMIN_ROLES), proveedores.show);
  router.put("/proveedores/:id", requireAuth, requireRole(...ADMIN_ROLES), proveedores.update);
  router.delete("/proveedores/:id", requireAuth, requireRole(...ADMIN_ROLES), proveedores.destroy);

  // --- Pedidos a proveedores ---
  router.get("/pedidos", requireAuth, requireRole(...ADMIN_ROLES), pedidos.index);
  router.post("/pedidos", requireAuth, requireRole(...ADMIN_ROLES), pedidos.store);
  router.get("/pedidos/:id", requireAuth, requireRole(...ADMIN_ROLES), pedidos.show);
  router.put("/pedidos/:id", requireAuth, requireRole(...ADMIN_ROLES), pedidos.update);
  router.delete("/pedidos/:id", requireAuth, requireRole(...ADMIN_ROLES), pedidos.destroy);

  // --- Hacienda / registros fiscales (exclusivo superAdmin) ---
  router.get("/haciendas", requireAuth, requireRole(...SUPER_ROLES), haciendas.index);
  router.post("/haciendas", requireAuth, requireRole(...SUPER_ROLES), haciendas.store);
  router.get("/haciendas/:id", requireAuth, requireRole(...SUPER_ROLES), haciendas.show);
  router.put("/haciendas/:id", requireAuth, requireRole(...SUPER_ROLES), haciendas.update);
  router.delete("/haciendas/:id", requireAuth, requireRole(...SUPER_ROLES), haciendas.destroy);

  return router;
}
