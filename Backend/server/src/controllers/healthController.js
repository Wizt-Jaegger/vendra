/**
 * Crea el controlador de estado de salud del servidor para monitoreo y descubrimiento LAN.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {{ health: import("express").RequestHandler }}
 */
export function createHealthController({ dbManager }) {
  return {
    /**
     * Devuelve el estado operativo del servidor, nombre de red configurado y si requiere configuración inicial.
     */
    health(_req, res) {
      try {
        const db = dbManager.connection;
        const settings = db
          .prepare("SELECT server_name, store_name, short_name, updated_at FROM store_settings WHERE id = 1")
          .get();
        const userCount = db.prepare("SELECT COUNT(*) AS total FROM users").get()?.total ?? 0;

        return res.status(200).json({
          status: "ok",
          version: "1.0.0",
          server_name: settings?.server_name || "Vendra Server",
          store_name: settings?.store_name || "Vendra",
          short_name: settings?.short_name || "Vendra",
          branding_updated_at: settings?.updated_at || null,
          needs_initial_setup: userCount === 0,
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        return res.status(500).json({ status: "error", error: err.message });
      }
    },
  };
}
