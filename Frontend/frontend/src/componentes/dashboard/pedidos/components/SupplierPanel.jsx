import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { VelocityBar } from "./PedidosAtoms";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Panel lateral con proveedores sugeridos ordenados por urgencia de stock y velocidad de venta.
 */
export default function SupplierPanel({ scoredProveedores, onSelectProvider }) {
  const { dict, t, locale } = useLanguage();
  const sp = dict.pedidos.supplierPanel;
  const [expanded, setExpanded] = useState(null);

  if (scoredProveedores.length === 0) {
    return (
      <div className="pedidos-card">
        <div className="pedidos-card-header">
          <h3 className="pedidos-card-title">{sp.title}</h3>
        </div>
        <div className="pedidos-card-body">
          <div className="pedidos-empty" style={{ padding: "30px 10px" }}>
            {sp.emptyHint}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pedidos-card">
      <div className="pedidos-card-header">
        <h3 className="pedidos-card-title">{sp.title}</h3>
        <span style={{ fontSize: 10, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace" }}>
          {sp.sortSubtitle}
        </span>
      </div>
      <div className="pedidos-card-body" style={{ padding: 0 }}>
        {scoredProveedores.map((pv, idx) => {
          const isOpen = expanded === pv.id;
          const sortedProds = [...pv.myProducts]
            .sort((a, b) => {
              const urgA = parseInt(a.cantidad, 10) <= 5 ? 1 : 0;
              const urgB = parseInt(b.cantidad, 10) <= 5 ? 1 : 0;
              if (urgB !== urgA) return urgB - urgA;
              return (pv.velocities[b.id] || 0) - (pv.velocities[a.id] || 0);
            })
            .slice(0, 8);

          const scoreLabel = pv.score > 0.7 ? sp.critical : pv.score > 0.4 ? sp.urgent : sp.normal;
          const scoreBadgeColor = pv.score > 0.7 ? "#e74c3c" : pv.score > 0.4 ? "#f39c12" : "#27ae60";

          return (
            <div key={pv.id} className="pedidos-supplier-item">
              <div
                className="pedidos-supplier-header"
                onClick={() => setExpanded(isOpen ? null : pv.id)}
                style={{ cursor: "pointer" }}
              >
                <div className="pedidos-supplier-rank">{idx + 1}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="pedidos-supplier-name">{pv.nombre}</span>
                    <span
                      style={{
                        fontSize: 10,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: scoreBadgeColor,
                        color: "#fff",
                        fontFamily: "'IBM Plex Mono',monospace",
                        fontWeight: 700,
                      }}
                    >
                      {scoreLabel}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 14, marginTop: 4, flexWrap: "wrap" }}>
                    <span className="pedidos-supplier-meta">
                      {t("pedidos.supplierPanel.urgentCount", { urgent: pv.urgentCount, total: pv.totalProducts })}
                    </span>
                    <span className="pedidos-supplier-meta">
                      {t("pedidos.supplierPanel.velRate", { vel: pv.avgVelocity.toFixed(2) })}
                    </span>
                    <span className="pedidos-supplier-meta">
                      {t("pedidos.supplierPanel.restockEst", {
                        amount: pv.restockValue.toLocaleString(locale, { minimumFractionDigits: 0 }),
                      })}
                    </span>
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <VelocityBar value={pv.score} max={1} />
                  </div>
                </div>
                <button
                  className="pedidos-btn pedidos-btn-primary pedidos-btn-sm"
                  style={{ flexShrink: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectProvider(pv);
                  }}
                >
                  {sp.orderBtn}
                </button>
                <ChevronDown
                  size={15}
                  style={{
                    color: "#aaa",
                    marginLeft: 4,
                    transform: isOpen ? "rotate(180deg)" : "none",
                    transition: "transform .2s",
                    flexShrink: 0,
                  }}
                />
              </div>

              {isOpen && (
                <div className="pedidos-supplier-products">
                  <div
                    style={{
                      fontSize: 10,
                      color: "#888",
                      fontFamily: "'IBM Plex Mono',monospace",
                      marginBottom: 8,
                      textTransform: "uppercase",
                      letterSpacing: ".07em",
                    }}
                  >
                    {sp.productsSectionTitle}
                  </div>
                  {sortedProds.map((p) => {
                    const vel = pv.velocities[p.id] || 0;
                    const isUrgent = parseInt(p.cantidad, 10) <= 5;
                    return (
                      <div key={p.id} className={`pedidos-supplier-prod-row${isUrgent ? " urgent" : ""}`}>
                        <img
                          style={{
                            width: 32,
                            height: 32,
                            objectFit: "contain",
                            borderRadius: 10,
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            flexShrink: 0,
                          }}
                          src={getBackendAssetUrl(p.foto)}
                          alt=""
                          onError={(e) => handleImageFallback(e)}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: isUrgent ? "#e74c3c" : "#2d3436",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {p.nombre}
                          </div>
                          <VelocityBar
                            value={vel}
                            max={5}
                            label={t("pedidos.supplierPanel.velStockLabel", {
                              vel: vel.toFixed(2),
                              stock: p.cantidad,
                            })}
                          />
                        </div>
                        {isUrgent && (
                          <span
                            style={{
                              fontSize: 10,
                              padding: "2px 7px",
                              borderRadius: 999,
                              background: "#e74c3c",
                              color: "#fff",
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {sp.lowBadge}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {pv.myProducts.length > 8 && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#aaa",
                        textAlign: "center",
                        paddingTop: 8,
                        fontFamily: "'IBM Plex Mono',monospace",
                      }}
                    >
                      {t("pedidos.supplierPanel.moreProducts", { count: pv.myProducts.length - 8 })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
