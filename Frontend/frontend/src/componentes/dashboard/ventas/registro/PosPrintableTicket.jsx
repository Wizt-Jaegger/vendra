import React from "react";
import { Package } from "lucide-react";
import { APP_IDENTITY } from "../../../../config/appIdentity";
import { useBranding } from "../../../../context/brandingStore";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Plantilla oculta utilizada para renderizar y exportar el ticket PDF de 80 mm
 * con logotipo, datos fiscales y formato de moneda dinámicos del servidor.
 */
const PosPrintableTicket = ({ ticketRef, ticketToPrint }) => {
  const { dict } = useLanguage();
  const { branding, getAssetUrl, formatCurrency } = useBranding();

  if (!ticketToPrint) return null;

  const tk = dict.ventas.registro.ticketPrint;
  const pt = dict.ventas.paymentTypes;
  const logoUrl = getAssetUrl(branding.logo_path || branding.icon_path);
  const storeTitle = branding.legal_name || branding.store_name || APP_IDENTITY.suiteName;

  return (
    <div ref={ticketRef} className="ticket_container">
      <div className="ticket_header">
        {logoUrl && (
          <img
            src={logoUrl}
            alt={storeTitle}
            crossOrigin="anonymous"
            className="ticket_logo"
          />
        )}
        <h3 className="ticket_h3">{storeTitle}</h3>
        {branding.owner_name && <p className="ticket_p">{branding.owner_name}</p>}
        {branding.tax_regime && <p className="ticket_p">{branding.tax_regime}</p>}
        {branding.tax_id && <p className="ticket_p">{branding.tax_id}</p>}
        {branding.address_line1 && <p className="ticket_p">{branding.address_line1}</p>}
        {branding.address_line2 && <p className="ticket_p">{branding.address_line2}</p>}
        {branding.phone && <p className="ticket_p">{branding.phone}</p>}
        {branding.receipt_header && <p className="ticket_p">{branding.receipt_header}</p>}
      </div>

      <div className="ticket_info_block">
        <p className="ticket_info_row">
          <strong>{tk.folio}</strong> {ticketToPrint.folio}
        </p>
        <p className="ticket_info_row">
          <strong>{tk.date}</strong> {ticketToPrint.fecha}
        </p>
        <p className="ticket_info_row">
          <strong>{tk.cashier}</strong> {ticketToPrint.cajeroName}
        </p>
        <p className="ticket_info_row">
          <strong>{tk.payment}</strong> {pt[ticketToPrint.tipoVenta]}
        </p>
      </div>

      <table className="ticket_table">
        <thead>
          <tr className="ticket_thead_row">
            <th className="ticket_th">{tk.colQty}</th>
            <th className="ticket_th">{tk.colItem}</th>
            <th className="ticket_td_right">{tk.colUnitPrice}</th>
            <th className="ticket_td_right">{tk.colTotal}</th>
          </tr>
        </thead>
        <tbody>
          {ticketToPrint.items.map((item, i) => (
            <tr key={`p-${i}`}>
              <td className="ticket_td">{item.cantidad}</td>
              <td className="ticket_td">{item.nombre.substring(0, 15)}</td>
              <td className="ticket_td_right">{formatCurrency(item.precio_venta)}</td>
              <td className="ticket_td_right">
                {formatCurrency(item.precio_venta * item.cantidad)}
              </td>
            </tr>
          ))}
          {ticketToPrint.itemsPaquetes.map((pkg, i) => (
            <tr key={`pkg-${i}`}>
              <td className="ticket_td">{pkg.cantidad}</td>
              <td className="ticket_td">
                <Package size={11} color="#111827" />
                {pkg.nombre.substring(0, 13)}
              </td>
              <td className="ticket_td_right">{formatCurrency(pkg.precio)}</td>
              <td className="ticket_td_right">{formatCurrency(pkg.precio * pkg.cantidad)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ticket_totals_block">
        <div className="ticket_totals_row">
          <span>{tk.subtotalNoVat}</span>
          <span>{formatCurrency(ticketToPrint.subtotal)}</span>
        </div>
        <div className="ticket_totals_row">
          <span>{tk.vat}</span>
          <span>{formatCurrency(ticketToPrint.iva)}</span>
        </div>
        <div className="ticket_totals_row_final">
          <span>{tk.totalToPay}</span>
          <span>{formatCurrency(ticketToPrint.totalConIva)}</span>
        </div>
      </div>

      <div className="ticket_footer">
        <p className="ticket_footer_msg">{branding.receipt_footer || tk.thanks}</p>
        {!branding.receipt_footer && (
          <p
            className="ticket_footer_msg"
            style={{ fontSize: "10px", marginTop: "5px", fontWeight: "bold", textAlign: "center" }}
          >
            {tk.noReturns}
          </p>
        )}
      </div>
    </div>
  );
};

export default PosPrintableTicket;
