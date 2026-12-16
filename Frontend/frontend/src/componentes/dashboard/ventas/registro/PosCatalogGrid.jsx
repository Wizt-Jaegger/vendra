import React from "react";
import { Package } from "lucide-react";
import { useBranding } from "../../../../context/brandingStore";
import { useLanguage } from "../../../../LanguageContext";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";

/**
 * Panel izquierdo del punto de venta: búsqueda unificada y cuadrícula de paquetes y productos.
 */
const PosCatalogGrid = ({
  busqueda,
  onBusquedaChange,
  onSubmitCodigo,
  paquetesMostrados,
  productosMostrados,
  onAgregarPaquete,
  onAgregarProducto,
}) => {
  const { dict, t } = useLanguage();
  const { formatCurrency } = useBranding();
  const r = dict.ventas.registro;

  return (
    <div className="pos-left-panel">
      <div className="pos-search-bar" style={{ marginBottom: "20px" }}>
        <form onSubmit={onSubmitCodigo} className="d-flex w-100 gap-3">
          <input
            autoFocus
            type="text"
            className="barcode-input"
            placeholder={r.searchPlaceholder}
            value={busqueda}
            onChange={(e) => onBusquedaChange(e.target.value)}
          />
          <button
            type="submit"
            className="pos-btn-pay-green pos-btn"
            style={{ padding: "0 24px", fontSize: "0.95rem" }}
          >
            {r.addBtn}
          </button>
        </form>
      </div>

      <div className="pos-inventory-grid">
        {paquetesMostrados.map((paq) => (
          <div
            className="pos-product-card"
            key={`paq-${paq.id}`}
            onClick={() => onAgregarPaquete(paq)}
            style={{
              border: "2px solid var(--accent)",
              backgroundColor: "var(--accent-soft)",
            }}
          >
            <img
              src={getBackendAssetUrl(paq.foto)}
              alt={paq.nombre}
              onError={(e) => handleImageFallback(e)}
            />
            <div className="pos-product-info">
              <span className="pos-product-name" style={{ color: "var(--accent)", fontWeight: "bold" }}>
                <Package
                  size={14}
                  style={{ marginRight: "4px", display: "inline-block", verticalAlign: "middle" }}
                />
                {paq.nombre}
              </span>
              <span className="pos-product-price" style={{ color: "var(--accent)" }}>
                {formatCurrency(paq.precio)}
                <small
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: "400",
                    color: "var(--text-secondary)",
                    display: "block",
                  }}
                >
                  {t("ventas.registro.packagesCount", { count: (paq.productos ?? []).length })}
                </small>
              </span>
            </div>
          </div>
        ))}

        {productosMostrados.slice(0, 30).map((prod) => (
          <div
            className="pos-product-card"
            key={`prod-${prod.id}`}
            onClick={() => onAgregarProducto(prod)}
            style={{ opacity: prod.cantidad === 0 ? 0.4 : 1 }}
          >
            <img
              src={getBackendAssetUrl(prod.foto)}
              alt={prod.nombre}
              onError={(e) => handleImageFallback(e)}
            />
            <div className="pos-product-info">
              <span className="pos-product-name">{prod.nombre}</span>
              <span className="pos-product-price">
                {formatCurrency(prod.precio_venta)}
                <small
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: "400",
                    color: "var(--text-muted)",
                    display: "block",
                  }}
                >
                  {t("ventas.registro.stockLabel", { count: prod.cantidad })}
                </small>
              </span>
            </div>
          </div>
        ))}

        {paquetesMostrados.length === 0 && productosMostrados.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", marginTop: 40, color: "var(--text-muted)" }}>
            {r.noMatches}
          </div>
        )}
      </div>
    </div>
  );
};

export default PosCatalogGrid;
