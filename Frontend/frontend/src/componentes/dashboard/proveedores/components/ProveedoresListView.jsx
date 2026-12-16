import React from "react";
import { initials } from "../utils/proveedoresApi";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Vista de cuadrícula de tarjetas o tabla de proveedores registrados.
 */
function ProveedoresListView({ filtered, vistaCards, onView, onEdit, onDelete }) {
  const { dict, t } = useLanguage();
  const pvTxt = dict.proveedores;

  if (vistaCards) {
    return (
      <>
        <p className="prov-section-title">
          {t("proveedores.registeredSection", { count: filtered.length })}
        </p>
        <div className="prov-card-grid">
          {filtered.map((pv) => (
            <div key={pv.id} className="prov-card">
              <div className="prov-card-top">
                <div className="prov-card-avatar">{initials(pv.nombre)}</div>
                <div className="prov-card-headinfo">
                  <p className="prov-card-name">{pv.nombre}</p>
                  <span className="prov-card-id">ID #{pv.id}</span>
                </div>
              </div>

              <div className="prov-card-body">
                {[
                  [pvTxt.colPhone, pv.numeroTelefono],
                  [pvTxt.colWhatsapp, pv.whatsapp],
                  [pvTxt.colEmail, pv.mail],
                  [pvTxt.colAddress, pv.direccion],
                ].map(([label, val]) => (
                  <div className="prov-card-row" key={label}>
                    <span className="prov-card-row-label">{label}</span>
                    <span className={`prov-card-row-value${!val ? " muted" : ""}`}>{val || "N/A"}</span>
                  </div>
                ))}
              </div>

              <div className="prov-card-footer">
                <button className="prov-btn prov-btn-outline prov-btn-sm" onClick={() => onView(pv)}>
                  {pvTxt.btnView}
                </button>
                <button className="prov-btn prov-btn-outline prov-btn-sm" onClick={() => onEdit(pv)}>
                  {pvTxt.btnEdit}
                </button>
                <button className="prov-btn prov-btn-danger prov-btn-sm" onClick={() => onDelete(pv.id)}>
                  {pvTxt.btnDelete}
                </button>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="prov-table-card">
      <div className="prov-table-card-header">
        <h3 className="prov-table-card-title">{pvTxt.tableTitle}</h3>
        <span style={{ fontSize: 11, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace" }}>
          {t("proveedores.resultsCount", {
            count: filtered.length,
            plural: filtered.length !== 1 ? "s" : "",
          })}
        </span>
      </div>
      <div className="prov-table-wrap">
        <table className="prov-table">
          <thead>
            <tr>
              <th>{pvTxt.colId}</th>
              <th>{pvTxt.colName}</th>
              <th>{pvTxt.colPhone}</th>
              <th>{pvTxt.colWhatsapp}</th>
              <th>{pvTxt.colEmail}</th>
              <th>{pvTxt.colAddress}</th>
              <th>{pvTxt.colActions}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((pv) => (
              <tr key={pv.id}>
                <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "var(--pv-muted)" }}>
                  #{pv.id}
                </td>
                <td style={{ fontWeight: 700 }}>{pv.nombre}</td>
                <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12 }}>
                  {pv.numeroTelefono || (
                    <span style={{ color: "var(--pv-muted)", fontStyle: "italic" }}>N/A</span>
                  )}
                </td>
                <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12 }}>
                  {pv.whatsapp || (
                    <span style={{ color: "var(--pv-muted)", fontStyle: "italic" }}>N/A</span>
                  )}
                </td>
                <td style={{ fontSize: 12 }}>
                  {pv.mail || <span style={{ color: "var(--pv-muted)", fontStyle: "italic" }}>N/A</span>}
                </td>
                <td
                  style={{
                    fontSize: 12,
                    maxWidth: 160,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {pv.direccion || (
                    <span style={{ color: "var(--pv-muted)", fontStyle: "italic" }}>N/A</span>
                  )}
                </td>
                <td>
                  <div className="prov-table-actions">
                    <button className="prov-btn prov-btn-outline prov-btn-xs" onClick={() => onView(pv)}>
                      {pvTxt.btnView}
                    </button>
                    <button className="prov-btn prov-btn-outline prov-btn-xs" onClick={() => onEdit(pv)}>
                      {pvTxt.btnEdit}
                    </button>
                    <button className="prov-btn prov-btn-danger prov-btn-xs" onClick={() => onDelete(pv.id)}>
                      {pvTxt.btnDelete}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ProveedoresListView;
