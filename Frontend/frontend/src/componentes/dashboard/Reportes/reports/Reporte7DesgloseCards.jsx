import React from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Desglose por paquete mostrando los productos incluidos, costo de compra y precio retail individual.
 */
const Reporte7DesgloseCards = ({ lista, paqMap, fmt }) => {
  const { dict, t } = useLanguage();
  const r7 = dict.reportes.r7;

  return (
    <>
      <div className="section-divider">{r7.breakdownDivider}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
        {lista.map((p) => {
          const paq = paqMap[p.id];
          if (!paq || !Array.isArray(paq.productos)) return null;

          const precioVentaPaq = parseFloat(paq.precio) || 0;
          const costoTotalProductos = paq.productos.reduce(
            (s, pr) => s + (parseFloat(pr.precio_compra) || 0) * (parseInt(pr.cantidad, 10) || 1),
            0
          );
          const retailTotalProductos = paq.productos.reduce(
            (s, pr) => s + (parseFloat(pr.precio_venta) || 0) * (parseInt(pr.cantidad, 10) || 1),
            0
          );

          return (
            <div key={p.id} className="chart-section" style={{ margin: 0 }}>
              <div className="chart-title" style={{ fontSize: "0.9rem" }}>
                {p.nombre}
                <span style={{ float: "right", color: "var(--text-muted)", fontWeight: 400, fontSize: "0.8rem" }}>
                  {t("reportes.r7.soldCount", {
                    count: p.unitsSold,
                    plural: p.unitsSold !== 1 ? "s" : "",
                  })}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "0.8rem",
                  marginBottom: 10,
                  padding: "6px 8px",
                  background: "rgba(0,0,0,0.03)",
                  borderRadius: 6,
                }}
              >
                <span style={{ color: "var(--text-muted)" }}>{r7.packagePrice}</span>
                <strong>{fmt(precioVentaPaq)}</strong>
              </div>

              {paq.productos.map((prod, i) => {
                const costoUnit = parseFloat(prod.precio_compra) || 0;
                const ventaUnit = parseFloat(prod.precio_venta) || 0;
                const cantInPaq = parseInt(prod.cantidad, 10) || 1;

                return (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      padding: "5px 0",
                      borderBottom: "1px solid var(--border-soft)",
                      fontSize: "0.8rem",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>
                        {prod.nombre}
                        <span style={{ fontWeight: 400, color: "var(--text-muted)", marginLeft: 4 }}>×{cantInPaq}</span>
                      </div>
                      <div style={{ color: "var(--text-hint)", fontSize: "0.72rem", marginTop: 2 }}>
                        {t("reportes.r7.buyRetailLine", { buy: fmt(costoUnit), retail: fmt(ventaUnit) })}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ color: "var(--red)", fontWeight: 500 }}>{fmt(costoUnit * cantInPaq)}</div>
                      <div style={{ color: "var(--text-hint)", fontSize: "0.72rem" }}>
                        {t("reportes.r7.retailLine", { amount: fmt(ventaUnit * cantInPaq) })}
                      </div>
                    </div>
                  </div>
                );
              })}

              <div style={{ marginTop: 8, fontSize: "0.8rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ color: "var(--text-muted)" }}>{r7.totalProductsCost}</span>
                  <span style={{ color: "var(--red)" }}>{fmt(costoTotalProductos)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ color: "var(--text-muted)" }}>{r7.totalRetailLoose}</span>
                  <span style={{ color: "var(--text-muted)" }}>{fmt(retailTotalProductos)}</span>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700,
                    borderTop: "1px solid var(--border-soft)",
                    paddingTop: 4,
                  }}
                >
                  <span>{r7.profitPerPackage}</span>
                  <span style={{ color: p.marginPct >= 20 ? "var(--green)" : "var(--red)" }}>
                    {fmt(precioVentaPaq - costoTotalProductos)}
                  </span>
                </div>
                <div style={{ color: "var(--text-hint)", fontSize: "0.72rem", marginTop: 4 }}>
                  {t("reportes.r7.marginDiscountSummary", {
                    margin: p.marginPct.toFixed(1),
                    disc: p.discountVsRetail.toFixed(1),
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

export default Reporte7DesgloseCards;
