import React from "react";
import { FileText, Trash2 } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Tarjeta individual de indicador clave (KPI) fiscal.
 */
export const KPI = ({ label, value, sub, color }) => (
  <div className={`kpi-card ${color || ""}`}>
    <div className="kpi-title">{label}</div>
    <div className="kpi-value">{value}</div>
    {sub && <div className="kpi-sub">{sub}</div>}
  </div>
);

/**
 * Fila de desglose financiero dentro de tarjetas de resumen o declaración.
 */
export const Row = ({ label, value, highlight, danger, success, indent }) => (
  <div className={`resumen-row${highlight ? " highlight" : ""}${indent ? " indented" : ""}`}>
    <span className="label">{label}</span>
    <span className={`value${danger ? " text-danger" : success ? " text-success" : ""}`}>{value}</span>
  </div>
);

/**
 * Panel desplegable con el historial de períodos fiscales guardados.
 */
export const RecordsHistoryPanel = ({
  registros,
  editId,
  confirmDel,
  onLoadRecord,
  onConfirmDelete,
  onCancelDelete,
  onDelete,
}) => {
  const { dict } = useLanguage();
  const h = dict.hacienda;

  return (
    <div className="glass-section records-panel">
      <h4 className="section-title" style={{ marginBottom: "1rem" }}>
        <FileText size={16} /> {h.recordsPanelTitle}
      </h4>
      {registros.length === 0 ? (
        <p className="text-muted">{h.noRecords}</p>
      ) : (
        <div className="records-grid">
          {[...registros]
            .sort((a, b) => b.periodo_anio - a.periodo_anio || b.periodo_mes - a.periodo_mes)
            .map((rec) => (
              <div
                key={rec.id}
                className={`record-card ${rec.id === editId ? "active" : ""}`}
                onClick={() => onLoadRecord(rec)}
              >
                <div className="record-period">
                  {h.months[parseInt(rec.periodo_mes, 10) - 1]} {rec.periodo_anio}
                </div>
                <div className="record-rfc">{rec.rfc || "—"}</div>
                {confirmDel === rec.id ? (
                  <div className="confirm-row" onClick={(e) => e.stopPropagation()}>
                    <span style={{ fontSize: "0.75rem", color: "var(--red)" }}>{h.confirmDeleteInline}</span>
                    <button className="danger-btn-sm" onClick={() => onDelete(rec.id)}>
                      {h.yesBtn}
                    </button>
                    <button className="ghost-btn-sm" onClick={onCancelDelete}>
                      {h.noBtn}
                    </button>
                  </div>
                ) : (
                  <button
                    className="delete-icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onConfirmDelete(rec.id);
                    }}
                    title={h.deleteRecordTitle}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
