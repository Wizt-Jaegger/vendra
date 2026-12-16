import React from "react";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Modal de solo lectura para visualizar los productos y precio de un paquete.
 */
const PaqueteDetailModal = ({ detalle, onClose }) => {
  const { dict, locale } = useLanguage();
  if (!detalle) return null;
  const pq = dict.paquetes;

  return (
    <div className="gp-modal-overlay" onClick={onClose}>
      <div
        className="gp-modal-content"
        style={{ maxWidth: 480 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ marginBottom: 20, textAlign: "center" }}>{pq.detailTitle}</h3>
        <div style={{ textAlign: "center", marginBottom: 12 }}>
          <img
            src={getBackendAssetUrl(detalle.foto)}
            alt={detalle.nombre}
            style={{
              width: 120,
              height: 120,
              objectFit: "contain",
              borderRadius: 22,
              background: "var(--bg-elevated)",
              padding: 4,
              border: "1px solid var(--border-subtle)",
            }}
            onError={(e) => handleImageFallback(e)}
          />
        </div>
        <h4 style={{ textAlign: "center", color: "var(--text-primary)", fontWeight: 500 }}>{detalle.nombre}</h4>
        <p style={{ textAlign: "center", color: "var(--text-secondary)", fontStyle: "italic", marginBottom: 10 }}>
          {detalle.descripcion || pq.noDescription}
        </p>
        <p style={{ textAlign: "center", fontSize: 24, fontWeight: 600, color: "var(--accent)" }}>
          ${parseFloat(detalle.precio).toLocaleString(locale, { minimumFractionDigits: 2 })}
        </p>

        <div style={{ marginTop: 20 }}>
          {(detalle.productos ?? []).map((prod) => (
            <div key={prod.id} className="item-row">
              <img
                src={getBackendAssetUrl(prod.foto)}
                alt={prod.nombre}
                onError={(e) => handleImageFallback(e)}
              />
              <span className="item-row-name">{prod.nombre}</span>
              <span style={{ color: "var(--text-muted)", fontSize: 13 }}>×{prod.cantidad}</span>
              <span style={{ color: "var(--accent)", fontSize: 14, fontWeight: 500 }}>
                ${(parseFloat(prod.precio_venta) * prod.cantidad).toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 30 }}>
          <button className="gp-btn-outline" onClick={onClose}>
            {pq.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaqueteDetailModal;
