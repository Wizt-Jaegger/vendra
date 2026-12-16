import React from "react";
import { X } from "lucide-react";
import { getBackendAssetUrl, getDefaultProductImageUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Modal de creación o edición de un paquete con buscador y lista de productos incluidos.
 */
const PaqueteFormModal = ({
  abierto,
  editando,
  form,
  busquedaProd,
  productosFiltradosModal,
  costoCalculado,
  onBusquedaChange,
  onChange,
  onAgregarProducto,
  onCambiarCantidadItem,
  onQuitarItem,
  onSubmit,
  onClose,
}) => {
  const { dict, t, locale } = useLanguage();
  if (!abierto) return null;
  const pq = dict.paquetes;

  return (
    <div className="gp-modal-overlay">
      <div className="gp-modal-content" style={{ maxWidth: 640 }}>
        <h3 style={{ marginBottom: 24 }}>{editando ? pq.editTitle : pq.createTitle}</h3>

        <form onSubmit={onSubmit}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", marginBottom: "16px" }}>
            <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 16 }}>
              <img
                src={form.fotoPreview || getDefaultProductImageUrl()}
                alt="preview"
                style={{
                  width: 80,
                  height: 80,
                  objectFit: "contain",
                  borderRadius: 22,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                  padding: 4,
                }}
                onError={(e) => handleImageFallback(e)}
              />
              <label className="gp-btn-outline" style={{ padding: "8px 16px", fontSize: 13, borderRadius: 22 }}>
                {pq.changeImage}
                <input type="file" hidden accept="image/*" onChange={onChange} />
              </label>
            </div>

            <div style={{ flex: "2 1 300px" }}>
              <label className="gp-label">{pq.nameLabel}</label>
              <input
                type="text"
                className="gp-input"
                name="nombre"
                value={form.nombre}
                onChange={onChange}
                required
              />
            </div>

            <div style={{ flex: "1 1 150px" }}>
              <label className="gp-label">{pq.priceLabel}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="gp-input"
                name="precio"
                value={form.precio}
                onChange={onChange}
                required
              />
              {form.items.length > 0 && (
                <p className="precio-hint">
                  {pq.individualCost}{" "}
                  <strong>${costoCalculado.toLocaleString(locale, { minimumFractionDigits: 2 })}</strong>
                </p>
              )}
            </div>

            <div style={{ width: "100%" }}>
              <label className="gp-label">{pq.descriptionLabel}</label>
              <textarea
                className="gp-textarea"
                name="descripcion"
                value={form.descripcion}
                onChange={onChange}
                rows={2}
              />
            </div>

            <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 10 }}>
              <input
                type="checkbox"
                id="activo-check"
                name="activo"
                checked={form.activo}
                onChange={onChange}
                style={{ width: 18, height: 18, cursor: "pointer", accentColor: "var(--accent)" }}
              />
              <label htmlFor="activo-check" style={{ margin: 0, cursor: "pointer", color: "var(--text-secondary)" }}>
                {pq.activeLabel}
              </label>
            </div>
          </div>

          <p className="modal-section-title">{pq.includedProducts}</p>

          <input
            type="text"
            className="gp-input"
            style={{ marginBottom: 12 }}
            placeholder={pq.searchProductsPlaceholder}
            value={busquedaProd}
            onChange={(e) => onBusquedaChange(e.target.value)}
          />

          {productosFiltradosModal.length > 0 && (
            <div className="prod-search-dropdown">
              {productosFiltradosModal.slice(0, 8).map((prod) => (
                <div
                  key={prod.id}
                  className="prod-search-result"
                  onClick={() => onAgregarProducto(prod)}
                >
                  <img
                    src={getBackendAssetUrl(prod.foto)}
                    alt={prod.nombre}
                    onError={(e) => handleImageFallback(e)}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 400 }}>{prod.nombre}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {t("paquetes.stockSummary", {
                        stock: prod.cantidad,
                        price: parseFloat(prod.precio_venta).toFixed(2),
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {form.items.length === 0 ? (
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginBottom: 20, fontStyle: "italic" }}>
              {pq.noSelectedProducts}
            </p>
          ) : (
            <div style={{ marginBottom: 24, marginTop: 16 }}>
              {form.items.map((item) => (
                <div key={item.id} className="item-row">
                  <img
                    src={getBackendAssetUrl(item.foto)}
                    alt={item.nombre}
                    onError={(e) => handleImageFallback(e)}
                  />
                  <span className="item-row-name">{item.nombre}</span>
                  <div className="item-qty-controls">
                    <button type="button" onClick={() => onCambiarCantidadItem(item.id, -1)}>
                      −
                    </button>
                    <span style={{ minWidth: 24, textAlign: "center", color: "var(--text-primary)", fontWeight: 500 }}>
                      {item.cantidad}
                    </span>
                    <button type="button" onClick={() => onCambiarCantidadItem(item.id, +1)}>
                      +
                    </button>
                  </div>
                  <span style={{ fontSize: 14, color: "var(--accent)", fontWeight: 500, minWidth: 70, textAlign: "right" }}>
                    ${(parseFloat(item.precio_venta) * item.cantidad).toFixed(2)}
                  </span>
                  <button
                    type="button"
                    style={{
                      background: "var(--danger-soft)",
                      border: "1px solid var(--danger)",
                      color: "var(--danger)",
                      cursor: "pointer",
                      fontSize: 16,
                      padding: "4px 8px",
                      borderRadius: 22,
                      marginLeft: 8,
                      display: "inline-flex",
                      alignItems: "center",
                    }}
                    onClick={() => onQuitarItem(item.id)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
              marginTop: 24,
              paddingTop: 20,
              borderTop: "0.5px solid rgba(255,255,255,0.15)",
            }}
          >
            <button type="button" className="gp-btn-outline" onClick={onClose}>
              {pq.cancelBtn}
            </button>
            <button type="submit" className="gp-btn-primary">
              {editando ? pq.editSubmit : pq.createSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PaqueteFormModal;
