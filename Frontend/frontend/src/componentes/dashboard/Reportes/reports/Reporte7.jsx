import React, { useEffect, useState } from "react";
import { Package, Star } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchVentas, fetchPaquetesTodos } from "../../../../cache";
import "../styles/Reporte.css";
import Reporte7Tabla, { MarginBadge } from "./Reporte7Tabla";
import Reporte7DesgloseCards from "./Reporte7DesgloseCards";

const parseArr = (raw) =>
  typeof raw === "string" ? JSON.parse(raw || "[]") : raw || [];

/**
 * Reporte analítico de ventas, margen bruto y rentabilidad por paquete.
 */
const Reporte7 = () => {
  const { dict, t, locale } = useLanguage();
  const r7 = dict.reportes.r7;
  const [ventas, setVentas] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [userRol, setUserRol] = useState("cajero");

  const fmt = (n) =>
    "$" + (n || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    let isCajero = true;
    let userId = null;
    if (userData) {
      const p = JSON.parse(userData);
      setUserRol(p.rol);
      isCajero = p.rol === "cajero";
      userId = p.id;
    }

    Promise.all([fetchVentas(), fetchPaquetesTodos()])
      .then(([ventasData, paqData]) => {
        if (!active) return;
        const data = isCajero ? ventasData.filter((v) => v.idCajero === userId) : ventasData;
        setVentas(data);
        setPaquetes(paqData);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const paqMap = {};
  paquetes.forEach((p) => {
    paqMap[p.id] = p;
  });

  const stats = {};
  ventas.forEach((v) => {
    if (v.statusVenta !== "pagada") return;
    parseArr(v.Paquetes).forEach((item) => {
      const paq = paqMap[item.id];
      const bundlesSold = parseInt(item.cantidad, 10) || 1;
      const precioVenta = parseFloat(item.precio) || (paq ? parseFloat(paq.precio) : 0);

      if (!stats[item.id]) {
        stats[item.id] = {
          id: item.id,
          nombre: paq?.nombre ?? `Paquete #${item.id}`,
          unitsSold: 0,
          revenue: 0,
          costInProds: 0,
          retailIfSold: 0,
        };
      }

      stats[item.id].unitsSold += bundlesSold;
      stats[item.id].revenue += precioVenta * bundlesSold;

      if (paq && Array.isArray(paq.productos)) {
        paq.productos.forEach((prod) => {
          const qtyInBundle = (parseInt(prod.cantidad, 10) || 1) * bundlesSold;
          stats[item.id].costInProds += (parseFloat(prod.precio_compra) || 0) * qtyInBundle;
          stats[item.id].retailIfSold += (parseFloat(prod.precio_venta) || 0) * qtyInBundle;
        });
      }
    });
  });

  const lista = Object.values(stats)
    .map((s) => ({
      ...s,
      grossProfit: s.revenue - s.costInProds,
      marginPct: s.revenue > 0 ? ((s.revenue - s.costInProds) / s.revenue) * 100 : 0,
      discountVsRetail: s.retailIfSold > 0 ? ((s.retailIfSold - s.revenue) / s.retailIfSold) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const totalRevenuePaquetes = lista.reduce((s, p) => s + p.revenue, 0);
  const totalGrossPaquetes = lista.reduce((s, p) => s + p.grossProfit, 0);
  const totalUnitsPaquetes = lista.reduce((s, p) => s + p.unitsSold, 0);
  const avgMargin = lista.length > 0 ? lista.reduce((s, p) => s + p.marginPct, 0) / lista.length : 0;
  const maxRevenue = lista[0]?.revenue || 1;

  const margenColor = (pct) => {
    if (pct >= 40) return "var(--green)";
    if (pct >= 20) return "var(--amber)";
    return "var(--red)";
  };

  if (lista.length === 0) {
    return (
      <div className="reporte-container">
        <div className="reporte-header">
          <h3>
            <Package size={24} /> {r7.titleAdmin}
          </h3>
          <p>{r7.subEmpty}</p>
        </div>
        <div className="chart-section">
          <p className="text-muted">{r7.emptyMsg}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <Package size={24} /> {isCajero ? r7.titleCashier : r7.titleAdmin}
        </h3>
        <p>{r7.subFull}</p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card green-border">
          <div className="kpi-title">{r7.kpiRevenue}</div>
          <div className="kpi-value" style={{ fontSize: "1.6rem" }}>{fmt(totalRevenuePaquetes)}</div>
          <div className="kpi-sub">{t("reportes.r7.kpiRevenueSub", { count: totalUnitsPaquetes })}</div>
        </div>
        <div className="kpi-card green-border">
          <div className="kpi-title">{r7.kpiGrossProfit}</div>
          <div className="kpi-value" style={{ fontSize: "1.6rem" }}>{fmt(totalGrossPaquetes)}</div>
          <div className="kpi-sub">{r7.kpiGrossProfitSub}</div>
        </div>
        <div className="kpi-card amber-border">
          <div className="kpi-title">{r7.kpiAvgMargin}</div>
          <div className="kpi-value">{avgMargin.toFixed(1)}%</div>
          <div className="kpi-sub">{r7.kpiAvgMarginSub}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-title">{r7.kpiDistinct}</div>
          <div className="kpi-value">{lista.length}</div>
          <div className="kpi-sub">{r7.kpiDistinctSub}</div>
        </div>
      </div>

      <div className="chart-section">
        <div className="chart-title">{r7.chartRevenue}</div>
        {lista.map((p, i) => (
          <div className="bar-row" key={p.id}>
            <div className="bar-label" title={p.nombre}>
              {i === 0 && (
                <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 4, verticalAlign: "middle" }} />
              )}
              {p.nombre}
            </div>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(p.revenue / maxRevenue) * 100}%`, background: margenColor(p.marginPct) }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: 200, justifyContent: "flex-end", flexShrink: 0 }}>
              <MarginBadge pct={p.marginPct} />
              <span className="bar-value" style={{ width: "auto" }}>{fmt(p.revenue)}</span>
            </div>
          </div>
        ))}
      </div>

      <Reporte7Tabla
        lista={lista}
        paqMap={paqMap}
        totalUnitsPaquetes={totalUnitsPaquetes}
        totalGrossPaquetes={totalGrossPaquetes}
        avgMargin={avgMargin}
        fmt={fmt}
      />

      {!isCajero ? (
        <Reporte7DesgloseCards lista={lista} paqMap={paqMap} fmt={fmt} />
      ) : (
        <div className="chart-section" style={{ marginTop: 16 }}>
          <p className="text-hint">{r7.cashierHint}</p>
        </div>
      )}
    </div>
  );
};

export default Reporte7;
