import { DatabaseSync } from "node:sqlite";

/**
 * Envuelve una instancia de SQLite con modo WAL, tiempo de espera para concurrencia LAN
 * y utilidades de transacción y reconexión segura tras restaurar respaldos.
 */
export class DatabaseManager {
  /**
   * @param {string} dbPath - Ruta absoluta del archivo database.sqlite.
   */
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
    this.open();
  }

  /**
   * Abre la conexión SQLite aplicando PRAGMAs recomendados para operación multi-terminal.
   *
   * @returns {DatabaseSync}
   */
  open() {
    if (this.db) {
      return this.db;
    }
    const db = new DatabaseSync(this.dbPath);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA synchronous = NORMAL;");
    this.db = db;
    return db;
  }

  /**
   * Devuelve la conexión activa, abriéndola si estuviera cerrada.
   *
   * @returns {DatabaseSync}
   */
  get connection() {
    return this.db || this.open();
  }

  /**
   * Cierra la conexión actual (útil antes de reemplazar el archivo en una restauración).
   */
  close() {
    if (this.db) {
      try {
        this.db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      } catch {
        // Ignorar si la base está en modo solo lectura o en proceso de cierre.
      }
      this.db.close();
      this.db = null;
    }
  }

  /**
   * Reabre la conexión SQLite tras restaurar un archivo de respaldo.
   *
   * @returns {DatabaseSync}
   */
  reopen() {
    this.close();
    return this.open();
  }

  /**
   * Ejecuta una función síncrona dentro de una transacción SQLite atómica.
   *
   * @template T
   * @param {() => T} fn - Operación transaccional a ejecutar.
   * @returns {T}
   */
  transaction(fn) {
    const db = this.connection;
    db.exec("BEGIN IMMEDIATE;");
    try {
      const result = fn();
      db.exec("COMMIT;");
      return result;
    } catch (err) {
      try {
        db.exec("ROLLBACK;");
      } catch {
        // Ignorar errores secundarios si la transacción ya fue revertida.
      }
      throw err;
    }
  }
}
