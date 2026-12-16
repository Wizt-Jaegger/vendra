import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Spinner } from "./PedidosAtoms";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Panel para verificar y ajustar las cantidades realmente recibidas al pasar un pedido a recibido.
 */
function ConfirmRecibidoPanel({ items, productos, onConfirm, onCancel, loading }) {
  const { dict, t } = useLanguage();
  const dt = dict.pedidos.detail;
  const [receivedItems, setReceivedItems] = useState(() =>
    items.map((item) => ({
      ...item,
      cantidadRecibida: item.cantidad,
      llegoCompleto: true,
    }))
  );

  function toggleCompleto(idx) {
    setReceivedItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next = !it.llegoCompleto;
        return { ...it, llegoCompleto: next, cantidadRecibida: next ? it.cantidad : it.cantidadRecibida };
      })
    );
  }

  function setRecibida(idx, val) {
    const num = Math.max(0, Number(val));
    setReceivedItems((prev) =>
      prev.map((it, i) => (i !== idx ? it : { ...it, cantidadRecibida: num, llegoCompleto: num === it.cantidad }))
    );
  }

  const totalPedido = items.reduce((s, i) => s + i.cantidad, 0);
  const totalRecibido = receivedItems.reduce((s, i) => s + i.cantidadRecibida, 0);
  const hasDiffs = receivedItems.some((i) => i.cantidadRecibida !== i.cantidad);
  const hasZero = receivedItems.some((i) => i.cantidadRecibida === 0 && i.cantidad > 0);

  function handleConfirm() {
    const confirmed = receivedItems
      .filter((i) => i.cantidadRecibida > 0)
      .map(({ idProducto, cantidadRecibida }) => ({ idProducto, cantidad: cantidadRecibida }));
    onConfirm(confirmed);
  }

  return (
    <div className="pedidos-confirm-recibido">
      <div className="pedidos-confirm-header">
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{dt.confirmTitle}</div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginTop: 2 }}>
          {dt.confirmSub}
        </div>
      </div>

      <div className="pedidos-items-list" style={{ marginTop: 12 }}>
        {receivedItems.map((item, idx) => {
          const prod = productos.find((p) => p.id === item.idProducto);
          const diff = item.cantidadRecibida - item.cantidad;
          const isShort = diff < 0;
          return (
            <div
              key={idx}
              className="pedidos-item-row"
              style={{
                background: isShort ? "var(--danger-soft)" : item.llegoCompleto ? "var(--success-soft)" : undefined,
                borderRadius: 22,
                padding: "8px 12px",
                marginBottom: 4,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <span className="pedidos-item-name">{prod?.nombre ?? `Producto #${item.idProducto}`}</span>
                <div style={{ fontSize: 10, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace", marginTop: 2 }}>
                  {t("pedidos.detail.orderedQty", { qty: item.cantidad })}
                  {diff !== 0 && (
                    <span style={{ marginLeft: 8, color: isShort ? "#e74c3c" : "#27ae60", fontWeight: 700 }}>
                      {isShort
                        ? t("pedidos.detail.missingQty", { qty: Math.abs(diff) })
                        : t("pedidos.detail.extraQty", { qty: diff })}
                    </span>
                  )}
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 11,
                  color: "#555",
                  cursor: "pointer",
                  flexShrink: 0,
                  userSelect: "none",
                }}
              >
                <input
                  type="checkbox"
                  checked={item.llegoCompleto}
                  onChange={() => toggleCompleto(idx)}
                  style={{ accentColor: "var(--accent)", width: 14, height: 14 }}
                />
                {dt.completeCheck}
              </label>

              <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                <input
                  className="pedidos-item-qty-input"
                  type="number"
                  min={0}
                  max={item.cantidad * 2}
                  value={item.cantidadRecibida}
                  onChange={(e) => setRecibida(idx, e.target.value)}
                  style={{
                    width: 64,
                    borderColor: isShort ? "#e74c3c" : item.llegoCompleto ? "#27ae60" : undefined,
                  }}
                />
                <span style={{ fontSize: 11, color: "#7f7368", fontFamily: "'IBM Plex Mono',monospace" }}>
                  {dict.pedidos.unitsShort}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 10,
          padding: "10px 12px",
          background: "var(--bg-elevated)",
          borderRadius: 22,
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
          fontFamily: "var(--font-mono)",
          fontSize: 11,
        }}
      >
        <span>{t("pedidos.detail.totalOrdered", { qty: totalPedido })}</span>
        <span style={{ color: hasDiffs ? "#e74c3c" : "#27ae60" }}>
          {t("pedidos.detail.totalReceived", { qty: totalRecibido })}
        </span>
        {hasDiffs && (
          <span style={{ color: "#e74c3c" }}>
            {t("pedidos.detail.diffUnits", { diff: totalRecibido - totalPedido })}
          </span>
        )}
      </div>

      {hasZero && (
        <div
          style={{
            marginTop: 8,
            fontSize: 11,
            color: "var(--danger)",
            fontFamily: "var(--font-mono)",
            background: "var(--danger-soft)",
            padding: "8px 12px",
            borderRadius: 22,
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <AlertTriangle size={14} /> {dt.zeroWarning}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 14, justifyContent: "flex-end" }}>
        <button className="pedidos-btn pedidos-btn-outline" onClick={onCancel} disabled={loading}>
          {dt.backBtn}
        </button>
        <button className="pedidos-btn pedidos-btn-success" onClick={handleConfirm} disabled={loading}>
          {loading && <Spinner size={15} />}
          {dt.confirmReceiptBtn}
        </button>
      </div>
    </div>
  );
}

export default ConfirmRecibidoPanel;
