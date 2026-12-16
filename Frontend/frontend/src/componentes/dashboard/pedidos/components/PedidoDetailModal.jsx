import React, { useState } from "react";
import { X } from "lucide-react";
import { apiFetch, exportPDF, exportExcel } from "../utils/pedidosUtils";
import { StatusChip } from "./PedidosAtoms";
import ConfirmRecibidoPanel from "./ConfirmRecibidoPanel";
import PedidoStatusPanel from "./PedidoStatusPanel";
import { useLanguage } from "../../../../LanguageContext";
import { useBranding } from "../../../../context/brandingStore";
import { invalidatePedidos } from "../../../../cache";

/**
 * Modal de detalle de pedido: metadatos, desglose, exportación y transición de estado.
 */
export default function PedidoDetailModal({
  pedido,
  productos,
  proveedores,
  onClose,
  onUpdated,
  showToast,
}) {
  const { dict, t, locale } = useLanguage();
  const { branding } = useBranding();
  const pedDict = dict.pedidos;
  const dt = pedDict.detail;
  const [loading, setLoading] = useState(false);
  const [confirmMode, setConfirmMode] = useState(false);

  const items = Array.isArray(pedido.productos) ? pedido.productos : [];
  const prov = proveedores.find((pv) => pv.id === pedido.idProveedor);

  async function handleTransition(newStatus) {
    setLoading(true);
    try {
      await apiFetch(
        `/pedidos/${pedido.id}`,
        { method: "PUT", body: JSON.stringify({ statusPedido: newStatus }) },
        pedDict
      );
      invalidatePedidos({ received: newStatus === "recibido" });
      showToast(
        t("pedidos.detail.statusUpdatedToast", {
          status: pedDict.statuses[newStatus] ?? newStatus,
        }),
        "success"
      );
      onUpdated();
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmRecibido(confirmedProductos) {
    setLoading(true);
    try {
      await apiFetch(
        `/pedidos/${pedido.id}`,
        {
          method: "PUT",
          body: JSON.stringify({ statusPedido: "recibido", productos: confirmedProductos }),
        },
        pedDict
      );
      invalidatePedidos({ received: true });
      showToast(dt.receiptConfirmedToast, "success");
      onUpdated();
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="pedidos-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && !confirmMode && onClose()}
    >
      <div className="pedidos-modal">
        <div className="pedidos-modal-header">
          <h2 className="pedidos-modal-title">
            {t("pedidos.detail.title", { id: pedido.id })}&nbsp;
            <StatusChip status={pedido.statusPedido} />
          </h2>
          <button className="pedidos-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="pedidos-modal-body">
          {confirmMode ? (
            <ConfirmRecibidoPanel
              items={items}
              productos={productos}
              loading={loading}
              onConfirm={handleConfirmRecibido}
              onCancel={() => setConfirmMode(false)}
            />
          ) : (
            <>
              <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse", marginBottom: 16 }}>
                <tbody>
                  {[
                    [dt.metaSupplier, prov?.nombre ?? `#${pedido.idProveedor}`],
                    [dt.metaContact, pedDict.contactOptions[pedido.tipoContacto] ?? pedido.tipoContacto],
                    [
                      dt.metaCreated,
                      new Date(pedido.created_at).toLocaleDateString(locale, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }),
                    ],
                    ...(pedido.fechaPedido
                      ? [[dt.metaSent, new Date(pedido.fechaPedido).toLocaleDateString(locale)]]
                      : []),
                    ...(pedido.fechaRecibido
                      ? [[dt.metaReceived, new Date(pedido.fechaRecibido).toLocaleDateString(locale)]]
                      : []),
                  ].map(([label, val]) => (
                    <tr key={label}>
                      <td
                        style={{
                          padding: "6px 0",
                          color: "#7f7368",
                          width: "38%",
                          fontFamily: "'IBM Plex Mono',monospace",
                          fontSize: 11,
                        }}
                      >
                        {label}
                      </td>
                      <td style={{ padding: "6px 0", fontWeight: 600 }}>{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div
                style={{
                  fontFamily: "'IBM Plex Mono',monospace",
                  fontSize: 11,
                  color: "#7f7368",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: ".07em",
                }}
              >
                {t("pedidos.detail.productsTitle", { count: items.length })}
              </div>
              <div className="pedidos-items-list">
                {items.map((item, idx) => {
                  const prod = productos.find((p) => p.id === item.idProducto);
                  const subtotal = item.cantidad * parseFloat(prod?.precio_compra || 0);
                  return (
                    <div key={idx} className="pedidos-item-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span className="pedidos-item-name">
                          {prod?.nombre ?? `Producto #${item.idProducto}`}
                        </span>
                        {prod && (
                          <div style={{ fontSize: 10, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace" }}>
                            ${parseFloat(prod.precio_compra || 0).toFixed(2)}/u · subtotal: ${subtotal.toFixed(2)}
                          </div>
                        )}
                      </div>
                      <span
                        style={{
                          fontFamily: "'IBM Plex Mono',monospace",
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#2d3436",
                        }}
                      >
                        {item.cantidad} {pedDict.unitsShort}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                <button
                  type="button"
                  className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                  onClick={() => exportPDF(pedido, items, productos, prov, pedDict, branding, locale)}
                >
                  {pedDict.modal.downloadPdf}
                </button>
                <button
                  type="button"
                  className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                  onClick={() => exportExcel(pedido, items, productos, prov, pedDict, branding, locale)}
                >
                  {pedDict.modal.downloadExcel}
                </button>
              </div>

              <PedidoStatusPanel
                pedido={pedido}
                onTransition={handleTransition}
                onEnterConfirm={() => setConfirmMode(true)}
                loading={loading}
              />
            </>
          )}
        </div>

        {!confirmMode && (
          <div className="pedidos-modal-footer">
            <button className="pedidos-btn pedidos-btn-outline" onClick={onClose}>
              {dt.closeBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
