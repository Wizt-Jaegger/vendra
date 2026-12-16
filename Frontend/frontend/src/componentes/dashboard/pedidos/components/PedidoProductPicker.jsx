import React from "react";
import { Search, X } from "lucide-react";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Buscador de productos filtrados por proveedor y lista editable de artículos del pedido.
 */
function PedidoProductPicker({
  selectedProv,
  providerProductCount,
  prodSearch,
  dropdownOpen,
  filteredProds,
  items,
  productos,
  totalCost,
  searchRef,
  onProdSearchChange,
  onDropdownOpenChange,
  onAddAllUrgent,
  onAddProduct,
  onUpdateQty,
  onRemoveItem,
}) {
  const { dict, t, locale } = useLanguage();
  const pm = dict.pedidos.modal;

  return (
    <>
      <div className="pedidos-form-group">
        <label className="pedidos-label">
          {selectedProv ? (
            t("pedidos.modal.productsOf", { name: selectedProv.nombre, count: providerProductCount })
          ) : (
            pm.searchProductLabel
          )}
          {selectedProv && (
            <button type="button" className="pedidos-link-btn" onClick={onAddAllUrgent}>
              {pm.addAllUrgent}
            </button>
          )}
        </label>

        {!selectedProv ? (
          <div className="pedidos-search-disabled">{pm.selectSupplierPrompt}</div>
        ) : (
          <div className="pedidos-search-wrap" ref={searchRef}>
            <span className="pedidos-search-icon">
              <Search size={14} />
            </span>
            <input
              className="pedidos-input with-icon"
              placeholder={t("pedidos.modal.searchInSupplierPlaceholder", { name: selectedProv.nombre })}
              value={prodSearch}
              onChange={(e) => {
                onProdSearchChange(e.target.value);
                onDropdownOpenChange(true);
              }}
              onFocus={() => onDropdownOpenChange(true)}
              onBlur={() => setTimeout(() => onDropdownOpenChange(false), 150)}
            />

            {dropdownOpen && prodSearch.length >= 2 && (
              <div className="pedidos-dropdown">
                {filteredProds.length > 0 ? (
                  filteredProds.map((p) => (
                    <div
                      key={p.id}
                      className="pedidos-dropdown-item"
                      onMouseDown={() => onAddProduct(p)}
                    >
                      <img
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          objectFit: "cover",
                          flexShrink: 0,
                        }}
                        src={getBackendAssetUrl(p.foto)}
                        alt=""
                        onError={(e) => handleImageFallback(e)}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="pedidos-dropdown-item-name">{p.nombre}</div>
                        <div className="pedidos-dropdown-item-sub">
                          Stock: {p.cantidad}
                          {parseInt(p.cantidad, 10) <= 5 && (
                            <span style={{ marginLeft: 6, color: "#e74c3c", fontWeight: 700 }}>
                              {pm.lowStockShort}
                            </span>
                          )}
                          &nbsp;·&nbsp;
                          {t("pedidos.modal.purchasePriceShort", {
                            price: parseFloat(p.precio_compra || 0).toFixed(2),
                          })}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    style={{
                      padding: "12px 14px",
                      fontSize: 12,
                      color: "#aaa",
                      fontFamily: "'IBM Plex Mono',monospace",
                    }}
                  >
                    {t("pedidos.modal.noProviderResults", { name: selectedProv.nombre })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="pedidos-form-group">
          <label className="pedidos-label">
            {t("pedidos.modal.orderItemsLabel", { count: items.length })}
            <span
              style={{
                marginLeft: 12,
                fontSize: 12,
                fontFamily: "var(--font-mono)",
                color: "var(--accent)",
                fontWeight: 700,
              }}
            >
              {t("pedidos.modal.estTotalLabel", {
                total: totalCost.toLocaleString(locale, { minimumFractionDigits: 2 }),
              })}
            </span>
          </label>
          <div className="pedidos-items-list">
            {items.map((item, idx) => {
              const p = productos.find((pr) => pr.id === item.idProducto);
              const subtotal = item.cantidad * parseFloat(p?.precio_compra || 0);
              const isLow = p && parseInt(p.cantidad, 10) <= 5;
              return (
                <div key={idx} className="pedidos-item-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="pedidos-item-name">
                      {item.nombre}
                      {isLow && (
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: 10,
                            padding: "1px 6px",
                            borderRadius: 999,
                            background: "#e74c3c",
                            color: "#fff",
                            fontWeight: 700,
                          }}
                        >
                          {pm.lowStockBadge}
                        </span>
                      )}
                    </span>
                    {p && (
                      <div style={{ fontSize: 10, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace" }}>
                        {t("pedidos.modal.currentStockLine", {
                          stock: p.cantidad,
                          price: parseFloat(p.precio_compra || 0).toFixed(2),
                          subtotal: subtotal.toFixed(2),
                        })}
                      </div>
                    )}
                  </div>
                  <input
                    className="pedidos-item-qty-input"
                    type="number"
                    min={1}
                    value={item.cantidad}
                    onChange={(e) => onUpdateQty(idx, e.target.value)}
                  />
                  <span style={{ fontSize: 11, color: "#7f7368", fontFamily: "'IBM Plex Mono',monospace" }}>
                    {dict.pedidos.unitsShort}
                  </span>
                  <button className="pedidos-item-remove" onClick={() => onRemoveItem(idx)}>
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}

export default PedidoProductPicker;
