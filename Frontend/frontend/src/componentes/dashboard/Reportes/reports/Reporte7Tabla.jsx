import React from "react";
import { Star } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Etiqueta de margen de ganancia porcentual según umbral.
 */
export const MarginBadge = ({ pct }) => {
  const { dict } = useLanguage();
  const r3 = dict.reportes.r3;
  if (pct >= 40) return <span className="margin-badge high">{r3.badgeHigh}</span>;
  if (pct >= 20) return <span className="margin-badge mid">{r3.badgeMid}</span>;
  return <span className="margin-badge low">{r3.badgeLow}</span>;
};

/**
 * Tabla comparativa de precio del paquete, costo de productos, valor retail y descuento.
 */
const Reporte7Tabla = ({ lista, paqMap, totalUnitsPaquetes, totalGrossPaquetes, avgMargin, fmt }) => {
  const { dict, t } = useLanguage();
  const rp = dict.reportes;
  const r7 = rp.r7;

  return (
    <>
      <div className="section-divider">{r7.tableDivider}</div>
      <div className="chart-section">
        <div className="chart-title">{r7.tableTitle}</div>

        <div style={{ display: "flex", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
          <span className="margin-badge high">{rp.r3.legendHigh}</span>
          <span className="margin-badge mid">{rp.r3.legendMid}</span>
          <span className="margin-badge low">{rp.r3.legendLow}</span>
          <span className="text-hint" style={{ alignSelf: "center", fontSize: "0.78rem" }}>
            {r7.formulaNote}
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
            <thead>
              <tr style={{ borderBottom: "1.5px solid var(--border-soft)", textAlign: "left" }}>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500 }}>{r7.colPackage}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "right" }}>{r7.colSold}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "right" }}>{r7.colUnitPrice}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "right" }}>{r7.colProductsCost}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "right" }}>{r7.colRetail}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "right" }}>{r7.colTotalProfit}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "center" }}>{r7.colMargin}</th>
                <th style={{ padding: "8px 10px", color: "var(--text-muted)", fontWeight: 500, textAlign: "center" }}>{r7.colDiscount}</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p, i) => {
                const paq = paqMap[p.id];
                const precioUnitario = paq ? parseFloat(paq.precio) : p.unitsSold > 0 ? p.revenue / p.unitsSold : 0;
                const costoUnitario = p.unitsSold > 0 ? p.costInProds / p.unitsSold : 0;
                const retailUnitario = p.unitsSold > 0 ? p.retailIfSold / p.unitsSold : 0;

                return (
                  <tr
                    key={p.id}
                    style={{
                      borderBottom: "1px solid var(--border-soft)",
                      background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.015)",
                    }}
                  >
                    <td style={{ padding: "10px", fontWeight: 500 }}>
                      {i === 0 && (
                        <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 5, verticalAlign: "middle" }} />
                      )}
                      {p.nombre}
                    </td>
                    <td style={{ padding: "10px", textAlign: "right" }}>
                      <strong>{p.unitsSold}</strong>
                    </td>
                    <td style={{ padding: "10px", textAlign: "right" }}>{fmt(precioUnitario)}</td>
                    <td style={{ padding: "10px", textAlign: "right", color: "var(--text-muted)" }}>{fmt(costoUnitario)}</td>
                    <td style={{ padding: "10px", textAlign: "right", color: "var(--text-muted)" }}>
                      {fmt(retailUnitario)}
                      {p.discountVsRetail > 0 && (
                        <span style={{ fontSize: "0.72rem", color: "var(--green)", marginLeft: 4 }}>
                          (−{p.discountVsRetail.toFixed(0)}%)
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "10px", textAlign: "right", fontWeight: 700, color: p.grossProfit >= 0 ? "var(--green)" : "var(--red)" }}>
                      {fmt(p.grossProfit)}
                    </td>
                    <td style={{ padding: "10px", textAlign: "center" }}>
                      <MarginBadge pct={p.marginPct} />
                      <div style={{ fontSize: "0.75rem", color: "var(--text-hint)", marginTop: 2 }}>{p.marginPct.toFixed(1)}%</div>
                    </td>
                    <td style={{ padding: "10px", textAlign: "center" }}>
                      {p.discountVsRetail > 0 ? (
                        <span style={{ color: "var(--green)", fontWeight: 600 }}>
                          {t("reportes.r7.cheaperPct", { pct: p.discountVsRetail.toFixed(1) })}
                        </span>
                      ) : p.discountVsRetail < 0 ? (
                        <span style={{ color: "var(--red)", fontSize: "0.78rem" }}>
                          {t("reportes.r7.pricierPct", { pct: Math.abs(p.discountVsRetail).toFixed(1) })}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-hint)", fontSize: "0.78rem" }}>{r7.sameAsRetail}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: "2px solid var(--border-soft)", fontWeight: 700 }}>
                <td style={{ padding: "10px" }}>{r7.totalRow}</td>
                <td style={{ padding: "10px", textAlign: "right" }}>{totalUnitsPaquetes}</td>
                <td style={{ padding: "10px", textAlign: "right" }}>—</td>
                <td style={{ padding: "10px", textAlign: "right", color: "var(--text-muted)" }}>
                  {fmt(lista.reduce((s, p) => s + p.costInProds, 0))}
                </td>
                <td style={{ padding: "10px", textAlign: "right", color: "var(--text-muted)" }}>
                  {fmt(lista.reduce((s, p) => s + p.retailIfSold, 0))}
                </td>
                <td style={{ padding: "10px", textAlign: "right", color: totalGrossPaquetes >= 0 ? "var(--green)" : "var(--red)" }}>
                  {fmt(totalGrossPaquetes)}
                </td>
                <td style={{ padding: "10px", textAlign: "center" }}>{avgMargin.toFixed(1)}%</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
};

export default Reporte7Tabla;
