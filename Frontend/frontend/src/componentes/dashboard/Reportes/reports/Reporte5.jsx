import React, { useEffect, useState } from "react";
import { BriefcaseBusiness } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchProductos } from "../../../../cache";
import "../styles/Reporte.css";

/**
 * Reporte de salud operativa del inventario, densidad por categoría y alertas de desabasto.
 */
const Reporte5 = () => {
  const { dict, t, locale } = useLanguage();
  const r5 = dict.reportes.r5;
  const [productos, setProductos] = useState([]);
  const [userRol, setUserRol] = useState("cajero");

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    if (userData) setUserRol(JSON.parse(userData).rol);

    fetchProductos()
      .then((data) => {
        if (active) setProductos(data);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const totalArticulos = productos.reduce((s, p) => s + (parseInt(p.cantidad, 10) || 0), 0);
  const agotados = productos.filter((p) => parseInt(p.cantidad, 10) === 0);
  const criticos = productos.filter((p) => parseInt(p.cantidad, 10) > 0 && parseInt(p.cantidad, 10) <= 5);
  const saludables = productos.filter((p) => parseInt(p.cantidad, 10) > 5);

  const pctAgotado = productos.length ? (agotados.length / productos.length) * 100 : 0;
  const pctCritico = productos.length ? (criticos.length / productos.length) * 100 : 0;

  const stockCat = {};
  productos.forEach((p) => {
    const cat = p.categoria || r5.othersCat;
    stockCat[cat] = (stockCat[cat] || 0) + (parseInt(p.cantidad, 10) || 0);
  });
  const cats = Object.entries(stockCat)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad);

  let cum = 0;
  const pieGradient = cats
    .map((cat, i) => {
      const start = cum;
      const end = totalArticulos > 0 ? start + (cat.cantidad / totalArticulos) * 100 : start;
      cum = end;
      const color = i % 2 === 0 ? `hsl(295, 52%, ${40 + i * 4}%)` : `hsl(160, 50%, ${38 + i * 4}%)`;
      return `${color} ${start.toFixed(1)}% ${end.toFixed(1)}%`;
    })
    .join(", ");

  const inversion = productos.reduce(
    (s, p) => s + (parseFloat(p.precio_compra) || 0) * (parseInt(p.cantidad, 10) || 0),
    0
  );

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <BriefcaseBusiness size={24} /> {r5.title}
        </h3>
        <p>{r5.sub}</p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card dark-border">
          <div className="kpi-title">{r5.kpiTotalUnits}</div>
          <div className="kpi-value">{totalArticulos.toLocaleString(locale)}</div>
          <div className="kpi-sub">{t("reportes.r5.kpiTotalUnitsSub", { count: productos.length })}</div>
        </div>
        <div className="kpi-card red-border">
          <div className="kpi-title">{r5.kpiOut}</div>
          <div className="kpi-value" style={{ color: agotados.length > 0 ? "var(--red)" : "inherit" }}>
            {agotados.length}
          </div>
          <div className="kpi-sub">{t("reportes.r5.pctOfCatalog", { pct: pctAgotado.toFixed(1) })}</div>
        </div>
        <div className="kpi-card amber-border">
          <div className="kpi-title">{r5.kpiCritical}</div>
          <div className="kpi-value" style={{ color: criticos.length > 0 ? "var(--amber)" : "inherit" }}>
            {criticos.length}
          </div>
          <div className="kpi-sub">{t("reportes.r5.pctOfCatalog", { pct: pctCritico.toFixed(1) })}</div>
        </div>
        {!isCajero && (
          <div className="kpi-card green-border">
            <div className="kpi-title">{r5.kpiInvestment}</div>
            <div className="kpi-value" style={{ fontSize: "1.5rem" }}>
              ${inversion.toLocaleString(locale, { minimumFractionDigits: 0 })}
            </div>
            <div className="kpi-sub">{r5.kpiInvestmentSub}</div>
          </div>
        )}
      </div>

      <div className="two-col-grid">
        <div className="chart-section" style={{ margin: 0 }}>
          <div className="chart-title">{r5.chartHealth}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div
              style={{
                width: 160,
                height: 160,
                flexShrink: 0,
                borderRadius: "50%",
                background: `conic-gradient(#ef4444 0% ${pctAgotado.toFixed(1)}%, #f59e0b ${pctAgotado.toFixed(1)}% ${(pctAgotado + pctCritico).toFixed(1)}%, #3ecf8e ${(pctAgotado + pctCritico).toFixed(1)}% 100%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 104,
                  height: 104,
                  background: "white",
                  borderRadius: "50%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: "1.4rem", fontWeight: 800 }}>{productos.length}</span>
                <span style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>{r5.skusLabel}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { color: "#ef4444", label: r5.labelOut, count: agotados.length, items: agotados },
                { color: "#f59e0b", label: r5.labelCritical, count: criticos.length, items: criticos },
                { color: "#3ecf8e", label: r5.labelHealthy, count: saludables.length, items: [] },
              ].map(({ color, label, count, items }) => (
                <div
                  className="legend-item"
                  key={label}
                  style={{ display: "flex", alignItems: "center", gap: 8, cursor: items.length ? "help" : "default" }}
                >
                  {items.length > 0 && (
                    <div className="hover-box">
                      <strong style={{ fontSize: "0.8rem" }}>{label}:</strong>
                      <ul>
                        {items.slice(0, 6).map((p) => (
                          <li key={p.id}>
                            {p.nombre} {p.cantidad !== undefined ? `(${p.cantidad})` : ""}
                          </li>
                        ))}
                      </ul>
                      {items.length > 6 && (
                        <small>{t("reportes.r5.andMore", { count: items.length - 6 })}</small>
                      )}
                    </div>
                  )}
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0, display: "inline-block" }} />
                  <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {label} ({count})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="chart-section" style={{ margin: 0 }}>
          <div className="chart-title">{r5.chartCategory}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div
              style={{
                width: 160,
                height: 160,
                flexShrink: 0,
                borderRadius: "50%",
                background: cats.length > 0 ? `conic-gradient(${pieGradient})` : "#f0edf4",
                transition: "transform 0.3s",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.04)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            />
            <div style={{ maxHeight: 160, overflowY: "auto", flex: 1 }}>
              {cats.map((cat, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.78rem",
                    marginBottom: 5,
                    borderBottom: "1px solid var(--border-soft)",
                    paddingBottom: 3,
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>{cat.nombre}</span>
                  <strong>{cat.cantidad.toLocaleString(locale)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reporte5;
