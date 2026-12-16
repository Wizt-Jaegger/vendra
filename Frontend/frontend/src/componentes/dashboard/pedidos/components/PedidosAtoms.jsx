import React from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Chip visual que muestra el estado actual de un pedido.
 */
export function StatusChip({ status }) {
  const { dict } = useLanguage();
  return (
    <span className={`pedidos-chip pedidos-chip-${status}`}>
      {dict.pedidos.statuses[status] || status}
    </span>
  );
}

/**
 * Notificación temporal flotante para mensajes de éxito o error.
 */
export function Toast({ toast }) {
  if (!toast) return null;
  return <div className={`pedidos-toast ${toast.type}`}>{toast.message}</div>;
}

/**
 * Indicador giratorio de carga en botones y modales de pedidos.
 */
export function Spinner({ size = 20, borderWidth = 2 }) {
  return <span className="pedidos-spinner" style={{ width: size, height: size, borderWidth }} />;
}

/**
 * Barra de progreso horizontal para representar urgencia o velocidad de rotación.
 */
export function VelocityBar({ value, max = 5, label }) {
  const pct = Math.min((value / max) * 100, 100);
  const color = pct > 60 ? "#2ecc71" : pct > 30 ? "#f39c12" : "#e74c3c";
  return (
    <div style={{ width: "100%" }}>
      {label && (
        <div style={{ fontSize: 10, color: "#888", fontFamily: "'IBM Plex Mono',monospace", marginBottom: 3 }}>
          {label}
        </div>
      )}
      <div style={{ height: 6, background: "#eee", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 3, transition: "width .4s" }} />
      </div>
    </div>
  );
}
