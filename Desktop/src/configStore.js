import fs from "node:fs";
import path from "node:path";

const VALID_MODES = ["standalone", "server", "client"];

/**
 * Lee y persiste la configuración local del contenedor Electron (modo de operación, puerto y nombre LAN).
 */
export class DesktopConfigStore {
  /**
   * @param {string} userDataDir - Directorio persistente asignado por Electron o pruebas.
   */
  constructor(userDataDir) {
    this.filePath = path.join(userDataDir, "desktop-config.json");
    fs.mkdirSync(userDataDir, { recursive: true });
  }

  /**
   * Carga la configuración guardada aplicando valores predeterminados seguros.
   *
   * @param {{ defaultMode?: string }} [options]
   * @returns {{ mode: "standalone"|"server"|"client", port: number }}
   */
  load({ defaultMode = "standalone" } = {}) {
    const safeDefault = VALID_MODES.includes(defaultMode) ? defaultMode : "standalone";
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8"));
        return {
          mode: VALID_MODES.includes(parsed.mode) ? parsed.mode : safeDefault,
          port: Number.isInteger(parsed.port) && parsed.port > 0 ? parsed.port : 8000,
        };
      }
    } catch {
      // Continuar con valores predeterminados si el JSON local está corrupto.
    }

    return {
      mode: safeDefault,
      port: 8000,
    };
  }

  /**
   * Persiste una actualización parcial de la configuración local de escritorio.
   *
   * @param {{ mode?: string, port?: number }} patch - Campos a guardar.
   * @returns {{ mode: "standalone"|"server"|"client", port: number }}
   */
  save(patch) {
    const current = this.load();
    const next = {
      mode: VALID_MODES.includes(patch?.mode) ? patch.mode : current.mode,
      port:
        Number.isInteger(Number(patch?.port)) && Number(patch.port) > 0
          ? Number(patch.port)
          : current.port,
    };
    fs.writeFileSync(this.filePath, JSON.stringify(next, null, 2), "utf8");
    return next;
  }
}
