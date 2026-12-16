import React from "react";
import {
  Save,
  Trash2,
  RefreshCw,
  Users,
  Zap,
  Droplets,
  Wifi,
  Flame,
  Fuel,
  Car,
  Store,
  Package,
  Check,
} from "lucide-react";
import { IMSS_FACTOR, fmt } from "../utils/haciendaCalculations";
import { useLanguage } from "../../../../LanguageContext";

const GASTO_FIELDS = [
  { name: "gasto_luz", Icon: Zap },
  { name: "gasto_agua", Icon: Droplets },
  { name: "gasto_internet", Icon: Wifi },
  { name: "gasto_gas", Icon: Flame },
  { name: "gasto_gasolina", Icon: Fuel },
  { name: "gasto_coche_mantenimiento", Icon: Car },
  { name: "gasto_renta", Icon: Store },
  { name: "gasto_papeleria", Icon: Package },
];

/**
 * Pestaña de captura y edición de RFC, gastos operativos deducibles y nómina mensual.
 */
const HaciendaGastosTab = ({
  form,
  mes,
  anio,
  metricas,
  saving,
  saved,
  editId,
  confirmDel,
  onChange,
  onSubmit,
  onConfirmDelete,
  onCancelDelete,
  onDelete,
}) => {
  const { dict, t } = useLanguage();
  const h = dict.hacienda;
  const g = h.gastos;
  const { gastosOperativos, numCajeros, totalNomina, totalLaboral } = metricas;

  return (
    <form onSubmit={onSubmit} className="hacienda-form">
      <div className="glass-section">
        <h3 className="section-title">{g.idTitle}</h3>
        <div className="two-col-grid">
          <div className="form-group">
            <label>{g.rfcLabel}</label>
            <input
              type="text"
              name="rfc"
              maxLength="13"
              value={form.rfc}
              onChange={onChange}
              placeholder="XAXX010101000"
            />
          </div>
          <div className="form-group">
            <label>{g.periodLabel}</label>
            <div className="readonly-display">
              {h.months[mes - 1]} {anio}
            </div>
          </div>
        </div>
      </div>

      <div className="glass-section">
        <h3 className="section-title">{g.opexTitle}</h3>
        <p className="section-hint">{g.opexHint}</p>
        <div className="two-col-grid">
          {GASTO_FIELDS.map((field) => {
            const IconComp = field.Icon;
            return (
              <div className="form-group" key={field.name}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <IconComp size={14} /> {g.fields[field.name]}
                </label>
                <div className="prefix-input">
                  <span>$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name={field.name}
                    value={form[field.name]}
                    onChange={onChange}
                    placeholder="0.00"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="totals-row">
          <span>{g.totalOpex}</span>
          <strong>{fmt(gastosOperativos)}</strong>
        </div>
      </div>

      <div className="glass-section">
        <h3 className="section-title">
          <Users size={16} style={{ marginRight: 6 }} /> {g.payrollTitle}
        </h3>
        <div className="nomina-info">
          <div className="nomina-badge">
            {t("hacienda.gastos.payrollBadge", {
              count: numCajeros,
              plural: numCajeros !== 1 ? "s" : "",
            })}
          </div>
          <p className="section-hint">
            {t("hacienda.gastos.payrollHint", { count: numCajeros })}
          </p>
        </div>
        <div className="two-col-grid">
          <div className="form-group">
            <label>{g.salaryPerEmployee}</label>
            <div className="prefix-input">
              <span>$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                name="salario_por_empleado"
                value={form.salario_por_empleado}
                onChange={onChange}
                placeholder="0.00"
              />
            </div>
          </div>
          <div className="form-group">
            <label>{t("hacienda.gastos.grossPayroll", { count: numCajeros })}</label>
            <div className="prefix-input">
              <span>$</span>
              <input type="number" value={totalNomina.toFixed(2)} readOnly className="readonly-input" />
            </div>
          </div>
          <div className="form-group">
            <label>{g.imssLabel}</label>
            <div className="prefix-input">
              <span>$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                name="cuotas_imss"
                value={form.cuotas_imss}
                onChange={onChange}
                placeholder={t("hacienda.gastos.imssPlaceholder", {
                  est: (totalNomina * IMSS_FACTOR).toFixed(2),
                })}
              />
            </div>
          </div>
          <div className="form-group">
            <label>{g.totalLaborCost}</label>
            <div className="prefix-input">
              <span>$</span>
              <input type="number" value={totalLaboral.toFixed(2)} readOnly className="readonly-input" />
            </div>
          </div>
        </div>
      </div>

      <div className="save-row">
        <button type="submit" className="submit-btn" disabled={saving}>
          {saving ? (
            <>
              <RefreshCw size={15} className="spin" /> {g.savingBtn}
            </>
          ) : (
            <>
              <Save size={15} /> {editId ? g.updateBtn : g.saveBtn}
            </>
          )}
        </button>
        {saved && (
          <span className="saved-feedback" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Check size={14} /> {g.savedFeedback}
          </span>
        )}
        {editId && (
          <button type="button" className="danger-btn" onClick={() => onConfirmDelete(editId)}>
            <Trash2 size={14} /> {g.deleteBtn}
          </button>
        )}
        {confirmDel === editId && (
          <div className="confirm-inline">
            <span>{g.deletePrompt}</span>
            <button type="button" className="danger-btn-sm" onClick={() => onDelete(editId)}>
              {g.confirmDeleteBtn}
            </button>
            <button type="button" className="ghost-btn-sm" onClick={onCancelDelete}>
              {g.cancelBtn}
            </button>
          </div>
        )}
      </div>
    </form>
  );
};

export default HaciendaGastosTab;
