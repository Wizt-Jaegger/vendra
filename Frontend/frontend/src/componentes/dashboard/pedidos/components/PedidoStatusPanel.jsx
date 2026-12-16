import React from "react";
import { ArrowRight } from "lucide-react";
import { STATUS_TRANSITIONS } from "../utils/pedidosUtils";
import { StatusChip, Spinner } from "./PedidosAtoms";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";

/**
 * Panel con las transiciones de estado válidas para un pedido existente.
 */
function PedidoStatusPanel({ pedido, onTransition, onEnterConfirm, loading }) {
  const { dict, t } = useLanguage();
  const { confirm } = useFeedback();
  const dt = dict.pedidos.detail;
  const statuses = dict.pedidos.statuses;
  const nextStates = STATUS_TRANSITIONS[pedido.statusPedido] ?? [];

  if (nextStates.length === 0) {
    return (
      <div
        style={{
          marginTop: 16,
          padding: "10px 12px",
          background: "#f5f5f5",
          borderRadius: 8,
          fontSize: 12,
          color: "#888",
          fontFamily: "'IBM Plex Mono',monospace",
        }}
      >
        {t("pedidos.detail.statusFinalMsg", {
          status: statuses[pedido.statusPedido] ?? pedido.statusPedido,
        })}
      </div>
    );
  }

  return (
    <div style={{ marginTop: 20 }}>
      <div
        style={{
          fontFamily: "'IBM Plex Mono',monospace",
          fontSize: 11,
          color: "#7f7368",
          textTransform: "uppercase",
          letterSpacing: ".07em",
          marginBottom: 10,
        }}
      >
        {dt.changeStatusTitle}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <span style={{ fontSize: 12, color: "#555" }}>{dt.currentStatusLabel}</span>
        <StatusChip status={pedido.statusPedido} />
        <ArrowRight size={14} color="#aaa" />
        {nextStates.map((s) => (
          <StatusChip key={s} status={s} />
        ))}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {nextStates.map((nextStatus) => {
          if (nextStatus === "recibido") {
            return (
              <button
                key={nextStatus}
                className="pedidos-btn pedidos-btn-success"
                disabled={loading}
                onClick={onEnterConfirm}
              >
                {loading && <Spinner size={15} />}
                {dt.confirmReceiptBtn}
              </button>
            );
          }
          if (nextStatus === "cancelado") {
            return (
              <button
                key={nextStatus}
                className="pedidos-btn pedidos-btn-danger"
                disabled={loading}
                onClick={async () => {
                  const confirmed = await confirm({
                    message: dt.cancelOrderConfirm,
                    destructive: true,
                  });
                  if (confirmed) {
                    onTransition("cancelado");
                  }
                }}
              >
                {loading && <Spinner size={15} />}
                {dt.cancelOrderBtn}
              </button>
            );
          }
          if (nextStatus === "enviado") {
            return (
              <button
                key={nextStatus}
                className="pedidos-btn pedidos-btn-primary"
                disabled={loading}
                onClick={() => onTransition("enviado")}
              >
                {loading && <Spinner size={15} />}
                {dt.markSentBtn}
              </button>
            );
          }
          return (
            <button
              key={nextStatus}
              className="pedidos-btn pedidos-btn-outline"
              disabled={loading}
              onClick={() => onTransition(nextStatus)}
            >
              {statuses[nextStatus] ?? nextStatus}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default PedidoStatusPanel;
