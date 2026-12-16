import React, { useEffect, useState } from "react";
import { DollarSign, Star } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchProductos, fetchVentas } from "../../../../cache";
import "../styles/Reporte.css";

/**
 * Reporte de rentabilidad y márgenes brutos por producto.
 */
const Reporte3 = () => {
  const { dict, t, locale } = useLanguage();
  const rp = dict.reportes;
  const r3 = rp.r3;
  const [productos, setProductos] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [userRol, setUserRol] = useState("cajero");

  const MarginBadge = ({ pct }) => {
    if (pct >= 40) return <span className="margin-badge high">{r3.badgeHigh}</span>;
    if (pct >= 20) return <span className="margin-badge mid">{r3.badgeMid}</span>;
    return <span className="margin-badge low">{r3.badgeLow}</span>;
  };

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    if (userData) setUserRol(JSON.parse(userData).rol);

    Promise.all([fetchProductos(), fetchVentas()])
      .then(([prodData, ventasData]) => {
        if (!active) return;
        setProductos(prodData);
        setVentas(ventasData);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const unidadesVendidas = {};
  ventas.forEach((v) => {
    const prods = typeof v.Productos === "string" ? JSON.parse(v.Productos || "[]") : v.Productos || [];
    prods.forEach((p) => {
      unidadesVendidas[p.id] = (unidadesVendidas[p.id] || 0) + (parseInt(p.cantidad, 10) || 0);
    });
  });

  const productosConMargen = productos
    .filter((p) => p.precio_compra > 0 && p.precio_venta > 0)
    .map((p) => {
      const compra = parseFloat(p.precio_compra);
      const venta = parseFloat(p.precio_venta);
      const margenPct = ((venta - compra) / venta) * 100;
      const uv = unidadesVendidas[p.id] || 0;
      const gananciaRealizada = uv * (venta - compra);
      return { ...p, compra, venta, margenPct, uv, gananciaRealizada };
    })
    .sort((a, b) => b.margenPct - a.margenPct);

  const top10Margin = productosConMargen.slice(0, 10);
  const bot10Margin = [...productosConMargen].sort((a, b) => a.margenPct - b.margenPct).slice(0, 8);
  const totalGananciaRealizada = productosConMargen.reduce((s, p) => s + p.gananciaRealizada, 0);
  const promedioMargen =
    productosConMargen.length > 0
      ? productosConMargen.reduce((s, p) => s + p.margenPct, 0) / productosConMargen.length
      : 0;
  const altosMargen = productosConMargen.filter((p) => p.margenPct >= 40).length;

  const barColor = (pct) => {
    if (pct >= 40) return "var(--green)";
    if (pct >= 20) return "var(--amber)";
    return "var(--red)";
  };

  if (isCajero) {
    return (
      <div className="reporte-container">
        <div className="reporte-header">
          <h3>
            <DollarSign size={24} /> {r3.titleFallback}
          </h3>
          <p>{rp.adminOnlyTitle}</p>
        </div>
        <div className="chart-section">
          <p className="text-muted">{rp.noPermission}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <DollarSign size={24} /> {r3.title}
        </h3>
        <p>{r3.sub}</p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card green-border">
          <div className="kpi-title">{r3.kpiProfit}</div>
          <div className="kpi-value" style={{ fontSize: "1.6rem" }}>
            ${totalGananciaRealizada.toLocaleString(locale, { minimumFractionDigits: 0 })}
          </div>
          <div className="kpi-sub">{r3.kpiProfitSub}</div>
        </div>
        <div className="kpi-card amber-border">
          <div className="kpi-title">{r3.kpiAvgMargin}</div>
          <div className="kpi-value">{promedioMargen.toFixed(1)}%</div>
          <div className="kpi-sub">{r3.kpiAvgMarginSub}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-title">{r3.kpiHighMargin}</div>
          <div className="kpi-value">{altosMargen}</div>
          <div className="kpi-sub">{r3.kpiHighMarginSub}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, maxWidth: 1200, margin: "0 auto 18px", flexWrap: "wrap" }}>
        <span className="margin-badge high">{r3.legendHigh}</span>
        <span className="margin-badge mid">{r3.legendMid}</span>
        <span className="margin-badge low">{r3.legendLow}</span>
        <span className="text-hint" style={{ alignSelf: "center", fontSize: "0.78rem" }}>
          {r3.legendFormula}
        </span>
      </div>

      <div className="chart-section">
        <div className="chart-title">{r3.top10Title}</div>
        {top10Margin.map((p, i) => (
          <div className="bar-row" key={p.id}>
            <div className="bar-label" title={p.nombre}>
              {i === 0 && (
                <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 4, verticalAlign: "middle" }} />
              )}
              {p.nombre}
            </div>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${Math.min(p.margenPct, 100)}%`, background: barColor(p.margenPct) }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: 170, justifyContent: "flex-end", flexShrink: 0 }}>
              <MarginBadge pct={p.margenPct} />
              <span className="bar-value" style={{ width: "auto" }}>
                {p.margenPct.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="section-divider">{r3.criticalDivider}</div>
      <div className="chart-section">
        <div className="chart-title">{r3.bottomTitle}</div>
        {bot10Margin.map((p) => (
          <div className="bar-row" key={`low-${p.id}`}>
            <div className="bar-label" title={p.nombre}>
              {p.nombre}
            </div>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8 }}>
              <div className="bar-track" style={{ flex: 1 }}>
                <div
                  className="bar-fill"
                  style={{ width: `${Math.max(Math.min(p.margenPct, 100), 1)}%`, background: barColor(p.margenPct) }}
                />
              </div>
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", width: 100, flexShrink: 0 }}>
                {t("reportes.r3.buySellRow", { buy: p.compra.toFixed(2), sell: p.venta.toFixed(2) })}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: 120, justifyContent: "flex-end", flexShrink: 0 }}>
              <MarginBadge pct={p.margenPct} />
              <span className="bar-value" style={{ width: "auto" }}>
                {p.margenPct.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
        <p className="text-hint" style={{ marginTop: 12 }}>
          {r3.hint}
        </p>
      </div>
    </div>
  );
};

export default Reporte3;
