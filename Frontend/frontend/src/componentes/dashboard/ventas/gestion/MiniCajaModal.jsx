import React from "react";
import { Package, X } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Modal de mini-caja para reanudar, editar artículos o cobrar una venta pausada.
 */
const MiniCajaModal = ({
  ventaActiva,
  codigoBarraMini,
  onCodigoChange,
  onBuscarSubmit,
  miniCarrito,
  miniPaquetes,
  onModificarCantidad,
  onQuitarProducto,
  onModificarCantidadPaquete,
  onQuitarPaquete,
  totalMiniCaja,
  onClose,
  onContinuarVenta,
}) => {
  const { dict, t, locale } = useLanguage();
  if (!ventaActiva) return null;
  const mc = dict.ventas.gestion.miniCaja;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h3 style={{ color: "var(--accent)" }}>
          {t("ventas.gestion.miniCaja.title", { id: ventaActiva.idVenta || ventaActiva.id })}
        </h3>
        <form onSubmit={onBuscarSubmit} className="d-flex w-100 gap-2 mb-3">
          <input
            autoFocus
            type="text"
            className="form-control form-control-sm barcode-input"
            placeholder={mc.searchPlaceholder}
            value={codigoBarraMini}
            onChange={(e) => onCodigoChange(e.target.value)}
          />
          <button
            type="submit"
            className="btn"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-contrast)", borderRadius: 22 }}
          >
            {mc.addBtn}
          </button>
        </form>

        <div className="mini-caja-lista">
          {miniCarrito.length === 0 && miniPaquetes.length === 0 ? (
            <p className="text-center text-muted mt-3">{mc.emptyItems}</p>
          ) : (
            <ul className="lista-productos">
              {miniCarrito.map((prod, index) => (
                <li
                  key={prod.id || index}
                  className="item-producto"
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <div className="d-flex flex-column" style={{ textAlign: "left" }}>
                    <span className="fw-bold">{prod.nombre}</span>
                    <span className="text-muted small">
                      ${parseFloat(prod.precio).toLocaleString(locale, { minimumFractionDigits: 2 })}{" "}
                      {mc.eachLabel}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      className="cancel-btn"
                      style={{ minWidth: 30, padding: "2px 8px" }}
                      onClick={() => onModificarCantidad(prod.id, -1)}
                    >
                      -
                    </button>
                    <span>{prod.cantidad}</span>
                    <button
                      className="edit-btn"
                      style={{ minWidth: 30, padding: "2px 8px" }}
                      onClick={() => onModificarCantidad(prod.id, 1)}
                    >
                      +
                    </button>
                    <button
                      className="delete-btn"
                      style={{ minWidth: 30, padding: "2px 8px", marginLeft: 10 }}
                      onClick={() => onQuitarProducto(prod.id)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </li>
              ))}

              {miniPaquetes.map((pkg, index) => (
                <li
                  key={`pkg-${pkg.id || index}`}
                  className="item-producto"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    borderLeft: "2px solid var(--accent-border)",
                    paddingLeft: 8,
                  }}
                >
                  <div className="d-flex flex-column" style={{ textAlign: "left" }}>
                    <span className="fw-bold" style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <Package size={13} color="var(--accent)" /> {pkg.nombre}
                    </span>
                    <span className="text-muted small">
                      ${parseFloat(pkg.precio).toLocaleString(locale, { minimumFractionDigits: 2 })}{" "}
                      {mc.eachLabel}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      className="cancel-btn"
                      style={{ minWidth: 30, padding: "2px 8px" }}
                      onClick={() => onModificarCantidadPaquete(pkg.id, -1)}
                    >
                      -
                    </button>
                    <span>{pkg.cantidad}</span>
                    <button
                      className="edit-btn"
                      style={{ minWidth: 30, padding: "2px 8px" }}
                      onClick={() => onModificarCantidadPaquete(pkg.id, 1)}
                    >
                      +
                    </button>
                    <button
                      className="delete-btn"
                      style={{ minWidth: 30, padding: "2px 8px", marginLeft: 10 }}
                      onClick={() => onQuitarPaquete(pkg.id)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mini-caja-total">
            <h4>{mc.totalLabel}</h4>
            <h4 style={{ color: "var(--accent)" }}>
              ${totalMiniCaja.toLocaleString(locale, { minimumFractionDigits: 2 })}
            </h4>
          </div>
        </div>

        <div className="d-flex justify-content-end mt-4 gap-2">
          <button className="cancel-btn" onClick={onClose}>
            {mc.closeBtn}
          </button>
          <button className="edit-btn" onClick={() => onContinuarVenta("pendiente")}>
            {mc.savePauseBtn}
          </button>
          <button
            className="btn fw-bold"
            style={{ backgroundColor: "var(--accent)", color: "var(--accent-contrast)", borderRadius: 22, padding: "5px 15px" }}
            onClick={() => onContinuarVenta("pagada")}
          >
            {mc.chargeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MiniCajaModal;
