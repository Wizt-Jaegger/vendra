import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { apiFetch } from "../utils/proveedoresApi";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Etiqueta visual de estado de un pedido asociado al proveedor.
 */
export function StatusChip({ status }) {
  const { dict } = useLanguage();
  return (
    <span className={`prov-chip prov-chip-${status}`}>
      {dict.pedidos.statuses[status] || status}
    </span>
  );
}

/**
 * Modal de detalle de proveedor con sus datos de contacto e historial reciente de pedidos.
 */
function ProveedorDetailModal({ proveedor, onClose, onEdit }) {
  const { dict, t, locale } = useLanguage();
  const dt = dict.proveedores.detail;
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/proveedores/${proveedor.id}`)
      .then((d) => setDetail(d.proveedor))
      .catch(() => setDetail(proveedor))
      .finally(() => setLoading(false));
  }, [proveedor]);

  const data = detail ?? proveedor;
  const pedidos = data.pedidos ?? [];

  return (
    <div className="prov-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prov-modal" style={{ maxWidth: 520 }}>
        <div className="prov-modal-header">
          <h2 className="prov-modal-title">{data.nombre}</h2>
          <button className="prov-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="prov-modal-body">
          {loading ? (
            <div className="prov-spinner" />
          ) : (
            <>
              <div className="prov-detail-grid">
                {[
                  [dt.labelPhone, data.numeroTelefono],
                  [dt.labelWhatsapp, data.whatsapp],
                  [dt.labelEmail, data.mail],
                  [dt.labelAddress, data.direccion],
                ].map(([label, val]) => (
                  <div className="prov-detail-cell" key={label}>
                    <span className="prov-detail-cell-label">{label}</span>
                    <span className={`prov-detail-cell-value${!val ? " muted" : ""}`}>
                      {val || "N/A"}
                    </span>
                  </div>
                ))}
              </div>

              {pedidos.length > 0 && (
                <>
                  <div className="prov-divider" />
                  <p className="prov-section-title">
                    {t("proveedores.detail.ordersHistory", { count: pedidos.length })}
                  </p>
                  <div className="prov-pedidos-mini-list">
                    {pedidos.map((p) => (
                      <div key={p.id} className="prov-pedidos-mini-item">
                        <span
                          style={{
                            fontFamily: "'IBM Plex Mono',monospace",
                            fontSize: 11,
                            color: "var(--pv-muted)",
                          }}
                        >
                          #{p.id}
                        </span>
                        <span style={{ fontSize: 12, flex: 1, paddingLeft: 8 }}>
                          {Array.isArray(p.productos)
                            ? t("proveedores.detail.skuLabel", { count: p.productos.length })
                            : "N/A"}
                        </span>
                        <StatusChip status={p.statusPedido} />
                        <span
                          style={{
                            fontFamily: "'IBM Plex Mono',monospace",
                            fontSize: 11,
                            color: "var(--pv-muted)",
                            marginLeft: 8,
                          }}
                        >
                          {new Date(p.created_at).toLocaleDateString(locale, {
                            day: "2-digit",
                            month: "short",
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="prov-modal-footer">
          <button className="prov-btn prov-btn-outline" onClick={onClose}>
            {dt.closeBtn}
          </button>
          <button
            className="prov-btn prov-btn-primary"
            onClick={() => {
              onClose();
              onEdit(data);
            }}
          >
            {dt.editBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProveedorDetailModal;
