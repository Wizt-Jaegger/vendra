import React, { useRef, useState, useEffect } from "react";
import { ChevronDown, Package, X } from "lucide-react";
import { TIPO_VENTA_CONFIG } from "../gestion/ventasConstants";
import { useBranding } from "../../../../context/brandingStore";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Panel derecho del punto de venta: selector de método de pago, carrito activo y acciones de cobro.
 */
const PosTicketCart = ({
  cajeroName,
  tipoVenta,
  onSelectTipoVenta,
  carrito,
  carritoPaquetes,
  isCartEmpty,
  loading,
  total,
  onModificarCantidad,
  onQuitarProducto,
  onModificarCantidadPaquete,
  onQuitarPaquete,
  onCancelarLocal,
  onProcesarVenta,
}) => {
  const { dict, t } = useLanguage();
  const { branding, formatCurrency } = useBranding();
  const r = dict.ventas.registro;
  const pt = dict.ventas.paymentTypes;

  const [dropdownAbierto, setDropdownAbierto] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickFuera = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownAbierto(false);
      }
    };
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, []);

  const ActiveIcon = TIPO_VENTA_CONFIG[tipoVenta].Icon;
  const activeLabel = pt[tipoVenta];

  return (
    <div className="pos-right-panel">
      <div className="pos-ticket-header">
        <h3>{r.currentTicket}</h3>
        <div className="pos-ticket-header-meta">
          <span>{t("ventas.registro.cashierLabel", { name: cajeroName })}</span>

          <div className="pos-payment-dropdown" ref={dropdownRef}>
            <button
              type="button"
              className={`pos-payment-trigger${dropdownAbierto ? " open" : ""}`}
              onClick={() => setDropdownAbierto((v) => !v)}
            >
              <ActiveIcon size={15} strokeWidth={2} />
              <span>{activeLabel}</span>
              <ChevronDown
                size={14}
                strokeWidth={2.5}
                className={`pos-chevron${dropdownAbierto ? " rotated" : ""}`}
              />
            </button>
            {dropdownAbierto && (
              <ul className="pos-payment-menu">
                {Object.entries(TIPO_VENTA_CONFIG).map(([key, cfg]) => {
                  const OptionIcon = cfg.Icon;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        className={`pos-payment-option${tipoVenta === key ? " selected" : ""}`}
                        onClick={() => {
                          onSelectTipoVenta(key);
                          setDropdownAbierto(false);
                        }}
                      >
                        <OptionIcon size={15} strokeWidth={1.8} /> {pt[key]}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="pos-ticket-body">
        {isCartEmpty ? (
          <div className="pos-empty-cart">
            <p>{r.emptyCartHint}</p>
          </div>
        ) : (
          <>
            {carrito.map((item) => (
              <div className="pos-cart-item" key={`p-${item.id}`}>
                <div className="pos-item-details">
                  <span className="pos-item-name">{item.nombre}</span>
                  <span className="pos-item-price">
                    {formatCurrency(item.precio_venta)} {r.eachLabel}
                  </span>
                </div>
                <div className="pos-item-actions">
                  <div className="pos-quantity-controls">
                    <button type="button" onClick={() => onModificarCantidad(item.id, -1)}>
                      -
                    </button>
                    <span>{item.cantidad}</span>
                    <button type="button" onClick={() => onModificarCantidad(item.id, 1)}>
                      +
                    </button>
                  </div>
                  <span className="pos-item-total">
                    {formatCurrency(item.precio_venta * item.cantidad)}
                  </span>
                  <button
                    type="button"
                    className="pos-btn-remove"
                    onClick={() => onQuitarProducto(item.id)}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}

            {carritoPaquetes.length > 0 && (
              <>
                {carrito.length > 0 && (
                  <div
                    style={{
                      borderTop: "1px dashed var(--accent-border)",
                      margin: "12px 0 8px 0",
                      fontSize: 11,
                      color: "var(--accent)",
                      textAlign: "center",
                      textTransform: "uppercase",
                      letterSpacing: 1.5,
                    }}
                  >
                    {r.packagesDivider}
                  </div>
                )}
                {carritoPaquetes.map((pkg) => (
                  <div
                    className="pos-cart-item"
                    key={`pkg-${pkg.id}`}
                    style={{ borderLeft: "3px solid var(--accent)", paddingLeft: 10 }}
                  >
                    <div className="pos-item-details">
                      <span className="pos-item-name" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Package size={14} color="var(--accent)" />
                        {pkg.nombre}
                      </span>
                      <span className="pos-item-price">
                        {formatCurrency(pkg.precio)} {r.eachLabel}
                      </span>
                    </div>
                    <div className="pos-item-actions">
                      <div className="pos-quantity-controls">
                        <button type="button" onClick={() => onModificarCantidadPaquete(pkg.id, -1)}>
                          -
                        </button>
                        <span>{pkg.cantidad}</span>
                        <button type="button" onClick={() => onModificarCantidadPaquete(pkg.id, 1)}>
                          +
                        </button>
                      </div>
                      <span className="pos-item-total">
                        {formatCurrency(parseFloat(pkg.precio) * pkg.cantidad)}
                      </span>
                      <button
                        type="button"
                        className="pos-btn-remove"
                        onClick={() => onQuitarPaquete(pkg.id)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>

      <div className="pos-ticket-footer">
        <div className="pos-total-row">
          <h2>{r.totalLabel}</h2>
          <h2>
            {formatCurrency(total)} {branding.currency_code}
          </h2>
        </div>
        <div className="pos-action-buttons">
          <button
            type="button"
            className="pos-btn pos-btn-cancel"
            onClick={onCancelarLocal}
            disabled={isCartEmpty || loading}
          >
            {r.cancelBtn}
          </button>
          <button
            type="button"
            className="pos-btn pos-btn-pause"
            onClick={() => onProcesarVenta("pendiente")}
            disabled={isCartEmpty || loading}
          >
            {r.pauseBtn}
          </button>
          <button
            type="button"
            className="pos-btn pos-btn-pay"
            onClick={() => onProcesarVenta("pagada")}
            disabled={isCartEmpty || loading}
          >
            {loading ? r.chargingBtn : r.chargeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PosTicketCart;
