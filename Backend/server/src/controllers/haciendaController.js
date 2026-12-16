import { z } from "zod";
import { formatSqlDateTime } from "../utils/date.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const haciendaSchema = z.object({
  rfc: z.string().trim().min(1, "El RFC es obligatorio.").max(20),
  periodo_mes: z.coerce.number().int().min(1).max(12),
  periodo_anio: z.coerce.number().int().min(2000).max(2100),
  gasto_agua: z.coerce.number().min(0),
  gasto_luz: z.coerce.number().min(0),
  gasto_internet: z.coerce.number().min(0),
  gasto_gas: z.coerce.number().min(0),
  gasto_gasolina: z.coerce.number().min(0),
  gasto_coche_mantenimiento: z.coerce.number().min(0),
  gasto_renta: z.coerce.number().min(0),
  gasto_papeleria: z.coerce.number().min(0),
  salario_por_empleado: z.coerce.number().min(0),
  cuotas_imss: z.coerce.number().min(0),
});

/**
 * Crea el controlador CRUD de registros fiscales de Hacienda respetando el parámetro per_page.
 *
 * @param {{ dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createHaciendaController({ dbManager }) {
  return {
    /**
     * Lista los registros fiscales con soporte completo de ?per_page y ?page.
     */
    index(req, res) {
      const db = dbManager.connection;
      const perPage = Math.min(500, Math.max(1, Number(req.query.per_page) || 15));
      const page = Math.max(1, Number(req.query.page) || 1);
      const offset = (page - 1) * perPage;

      const total = db.prepare("SELECT COUNT(*) AS total FROM haciendas").get()?.total ?? 0;
      const rows = db
        .prepare(
          "SELECT * FROM haciendas ORDER BY periodo_anio DESC, periodo_mes DESC, id DESC LIMIT ? OFFSET ?"
        )
        .all(perPage, offset);

      return res.status(200).json({
        data: rows,
        meta: {
          current_page: page,
          per_page: perPage,
          total,
          last_page: Math.max(1, Math.ceil(total / perPage)),
        },
      });
    },

    /**
     * Registra un nuevo periodo fiscal y sus gastos deducibles.
     */
    store(req, res) {
      const parsed = haciendaSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const d = parsed.data;
      const now = formatSqlDateTime();
      const db = dbManager.connection;
      const info = db
        .prepare(`
          INSERT INTO haciendas (
            rfc, periodo_mes, periodo_anio,
            gasto_agua, gasto_luz, gasto_internet, gasto_gas,
            gasto_gasolina, gasto_coche_mantenimiento, gasto_renta, gasto_papeleria,
            salario_por_empleado, cuotas_imss, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          d.rfc,
          d.periodo_mes,
          d.periodo_anio,
          d.gasto_agua,
          d.gasto_luz,
          d.gasto_internet,
          d.gasto_gas,
          d.gasto_gasolina,
          d.gasto_coche_mantenimiento,
          d.gasto_renta,
          d.gasto_papeleria,
          d.salario_por_empleado,
          d.cuotas_imss,
          now,
          now
        );

      const created = db
        .prepare("SELECT * FROM haciendas WHERE id = ?")
        .get(Number(info.lastInsertRowid));
      return res.status(200).json(created);
    },

    /**
     * Devuelve el detalle de un registro fiscal por ID.
     */
    show(req, res) {
      const id = Number(req.params.id);
      const row = dbManager.connection.prepare("SELECT * FROM haciendas WHERE id = ?").get(id);
      if (!row) {
        return res.status(404).json({ error: "Registro de Hacienda no encontrado." });
      }
      return res.status(200).json(row);
    },

    /**
     * Actualiza un periodo fiscal existente.
     */
    update(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT id FROM haciendas WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Registro de Hacienda no encontrado." });
      }

      const parsed = haciendaSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const d = parsed.data;
      db.prepare(`
        UPDATE haciendas
        SET rfc = ?, periodo_mes = ?, periodo_anio = ?,
            gasto_agua = ?, gasto_luz = ?, gasto_internet = ?, gasto_gas = ?,
            gasto_gasolina = ?, gasto_coche_mantenimiento = ?, gasto_renta = ?, gasto_papeleria = ?,
            salario_por_empleado = ?, cuotas_imss = ?, updated_at = ?
        WHERE id = ?
      `).run(
        d.rfc,
        d.periodo_mes,
        d.periodo_anio,
        d.gasto_agua,
        d.gasto_luz,
        d.gasto_internet,
        d.gasto_gas,
        d.gasto_gasolina,
        d.gasto_coche_mantenimiento,
        d.gasto_renta,
        d.gasto_papeleria,
        d.salario_por_empleado,
        d.cuotas_imss,
        formatSqlDateTime(),
        id
      );

      const updated = db.prepare("SELECT * FROM haciendas WHERE id = ?").get(id);
      return res.status(200).json(updated);
    },

    /**
     * Elimina un registro fiscal por ID.
     */
    destroy(req, res) {
      const id = Number(req.params.id);
      const db = dbManager.connection;
      const existing = db.prepare("SELECT id FROM haciendas WHERE id = ?").get(id);
      if (!existing) {
        return res.status(404).json({ error: "Registro de Hacienda no encontrado." });
      }
      db.prepare("DELETE FROM haciendas WHERE id = ?").run(id);
      return res.status(204).send();
    },
  };
}
