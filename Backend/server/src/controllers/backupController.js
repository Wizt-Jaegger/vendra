import { buildBackupArchive, restoreBackupArchive } from "../services/backupService.js";
import { safeUnlink } from "../services/spreadsheetService.js";
import { formatFileTimestamp } from "../utils/date.js";

/**
 * Crea el controlador de descarga y restauración de respaldos (.backup).
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createBackupController({ config, dbManager }) {
  return {
    /**
     * Genera y envía un respaldo ZIP con la base de datos SQLite en línea y archivos públicos.
     */
    async downloadBackup(_req, res) {
      try {
        const archiveBuffer = await buildBackupArchive({ config, dbManager });
        const filename = `backup_${formatFileTimestamp()}.backup`;
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        return res.status(200).send(archiveBuffer);
      } catch (err) {
        return res.status(500).json({ error: `Error al generar respaldo: ${err.message}` });
      }
    },

    /**
     * Restaura la base de datos y los archivos públicos desde un respaldo .backup válido.
     */
    restoreBackup(req, res) {
      if (!req.file) {
        return res.status(400).json({
          error: "No se recibió un archivo válido.",
        });
      }

      try {
        restoreBackupArchive(req.file.path, { config, dbManager });
        return res.status(200).json({ message: "Backup restored successfully" });
      } catch (err) {
        const status = err.statusCode || 500;
        return res.status(status).json({ error: err.message });
      } finally {
        safeUnlink(req.file.path);
      }
    },
  };
}
