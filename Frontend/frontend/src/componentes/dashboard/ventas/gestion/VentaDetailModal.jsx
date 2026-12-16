import React from "react";
import { Package } from "lucide-react";
import { TIPO_VENTA_CONFIG } from "./ventasConstants";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Modal de vista previa del ticket fiscal/interno de una venta seleccionada.
 */
const VentaDetailModal = ({ ventaDetalle, nombreCajero, onClose }) => {
  const { dict } = useLanguage();
  if (!ventaDetalle) return null;

  const tk = dict.ventas.gestion.ticket;
  const biz = dict.common.business;
  const pt = dict.ventas.paymentTypes;
  const st = dict.ventas.statuses;
  const cfg = ventaDetalle.tipoVenta ? TIPO_VENTA_CONFIG[ventaDetalle.tipoVenta] : null;
  const PagoIcon = cfg?.Icon;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 350,
          padding: 20,
          fontFamily: "Helvetica, Arial, sans-serif",
          color: "#000",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 15 }}>
          <h3 style={{ margin: "0 0 5px", fontSize: 16 }}>{biz.name}</h3>
          <p style={{ margin: 0, fontSize: 12 }}>{biz.addressLine1}</p>
          <p style={{ margin: 0, fontSize: 12 }}>{biz.addressLine2}</p>
        </div>

        <div
          style={{
            marginBottom: 15,
            borderBottom: "1px dashed #000",
            paddingBottom: 10,
            fontSize: 12,
          }}
        >
          <p style={{ margin: "2px 0" }}>
            <strong>{tk.saleId}</strong> {ventaDetalle.idVenta || ventaDetalle.id}
          </p>
          {ventaDetalle.Folio && (
            <p style={{ margin: "2px 0" }}>
              <strong>{tk.folio}</strong> {ventaDetalle.Folio}
            </p>
          )}
          <p style={{ margin: "2px 0" }}>
            <strong>{tk.cashier}</strong> {nombreCajero}
          </p>
          {cfg && (
            <p style={{ margin: "2px 0", display: "flex", alignItems: "center", gap: 5 }}>
              <strong>{tk.payment}</strong>
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                {PagoIcon && <PagoIcon size={13} strokeWidth={2} />}
                {pt[ventaDetalle.tipoVenta]}
              </span>
            </p>
          )}
          <p style={{ margin: "2px 0" }}>
            <strong>{tk.status}</strong>{" "}
            <span style={{ textTransform: "uppercase", fontWeight: "bold" }}>
              {st[ventaDetalle.statusVenta] || ventaDetalle.statusVenta}
            </span>
          </p>
        </div>

        <table
          style={{ width: "100%", borderCollapse: "collapse", marginBottom: 15, fontSize: 12 }}
        >
          <thead>
            <tr style={{ borderBottom: "1px solid #000", textAlign: "left" }}>
              <th style={{ padding: "4px 0" }}>{tk.colQty}</th>
              <th style={{ padding: "4px 0" }}>{tk.colItem}</th>
              <th style={{ padding: "4px 0", textAlign: "right" }}>{tk.colPrice}</th>
              <th style={{ padding: "4px 0", textAlign: "right" }}>{tk.colSubtotal}</th>
            </tr>
          </thead>
          <tbody>
            {ventaDetalle.items.map((item, i) => (
              <tr key={`p-${i}`}>
                <td style={{ padding: "4px 0" }}>{item.cantidad}</td>
                <td style={{ padding: "4px 0" }}>{item.nombre.substring(0, 15)}</td>
                <td style={{ padding: "4px 0", textAlign: "right" }}>${item.precio.toFixed(2)}</td>
                <td style={{ padding: "4px 0", textAlign: "right" }}>
                  ${(item.precio * item.cantidad).toFixed(2)}
                </td>
              </tr>
            ))}
            {ventaDetalle.itemsPkgs?.map((pkg, i) => {
              const precioSinIva = parseFloat(pkg.precio) / 1.16;
              return (
                <tr key={`pkg-${i}`} style={{ background: "var(--accent-soft)" }}>
                  <td style={{ padding: "4px 0" }}>{pkg.cantidad}</td>
                  <td style={{ padding: "4px 0", display: "flex", alignItems: "center", gap: 3 }}>
                    <Package size={11} color="var(--accent)" />
                    {pkg.nombre.substring(0, 13)}
                  </td>
                  <td style={{ padding: "4px 0", textAlign: "right" }}>
                    ${precioSinIva.toFixed(2)}
                  </td>
                  <td style={{ padding: "4px 0", textAlign: "right" }}>
                    ${(precioSinIva * pkg.cantidad).toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div
          style={{
            borderTop: "1px dashed #000",
            paddingTop: 10,
            marginBottom: 20,
            fontSize: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>{tk.subtotalNoVat}</span>
            <span>${ventaDetalle.subtotal.toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>{tk.vat}</span>
            <span>${ventaDetalle.iva.toFixed(2)}</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontWeight: "bold",
              fontSize: 14,
              marginTop: 8,
            }}
          >
            <span>{tk.totalToPay}</span>
            <span>${ventaDetalle.totalConIva.toFixed(2)}</span>
          </div>
        </div>

        <div className="d-flex justify-content-center mt-4">
          <button className="cancel-btn w-100" style={{ borderRadius: 22 }} onClick={onClose}>
            {tk.closeTicket}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VentaDetailModal;
