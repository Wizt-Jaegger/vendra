import React, { useEffect, useState } from "react";
import { TrendingUp, RefreshCw } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchVentas, fetchPedidos } from "../../../../cache";
import "../styles/Reporte.css";

/**
 * Reporte de tendencias de ventas por día, distribución horaria y reposiciones mensuales.
 */
const Reporte1 = () => {
  const { dict, t, locale } = useLanguage();
  const r1 = dict.reportes.r1;
  const [ventas, setVentas] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [userRol, setUserRol] = useState("cajero");

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    let parsedUser = null;
    if (userData) {
      parsedUser = JSON.parse(userData);
      setUserRol(parsedUser.rol);
    }

    const requests = [fetchVentas()];
    if (parsedUser?.rol !== "cajero") {
      requests.push(fetchPedidos());
    }

    Promise.all(requests)
      .then(([ventasData, pedidosData]) => {
        if (!active) return;
        let processed = ventasData.map((v) => ({
          ...v,
          fechaDate: new Date(v.timeOfStart || v.created_at),
        }));
        if (parsedUser?.rol === "cajero") {
          processed = processed.filter((v) => v.idCajero === parsedUser.id);
        }
        setVentas(processed);
        if (pedidosData) setPedidos(pedidosData);
      })
      .catch((err) => console.error(err));

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const ventasPorDia = Array(7).fill(0);
  const ventasPorHora = Array(24).fill(0);

  ventas.forEach((v) => {
    if (isNaN(v.fechaDate.getTime())) return;
    ventasPorDia[v.fechaDate.getDay()]++;
    ventasPorHora[v.fechaDate.getHours()]++;
  });

  const maxDia = Math.max(...ventasPorDia, 1);
  const rawMaxHora = Math.max(...ventasPorHora);
  const maxHora = Math.max(rawMaxHora, 1);

  const restockPorMes = Array(12).fill(0);
  const ventasPorMes = Array(12).fill(0);

  pedidos
    .filter((p) => p.statusPedido === "recibido")
    .forEach((p) => {
      const m = new Date(p.fechaRecibido || p.updated_at).getMonth();
      if (!isNaN(m)) restockPorMes[m]++;
    });

  ventas.forEach((v) => {
    const m = v.fechaDate.getMonth();
    if (!isNaN(m)) ventasPorMes[m]++;
  });

  const maxMes = Math.max(...ventasPorMes, ...restockPorMes, 1);

  const generateSplinePath = (data, max, width = 1000, height = 130) => {
    if (data.every((v) => v === 0)) return "";
    const spacing = width / (data.length - 1);
    const points = data.map((val, i) => ({
      x: i * spacing,
      y: height - (val / max) * height,
    }));
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      d += ` C ${mx} ${points[i].y} ${mx} ${points[i + 1].y} ${points[i + 1].x} ${points[i + 1].y}`;
    }
    const area = `${d} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;
    return { line: d, area };
  };

  const horaPath = generateSplinePath(ventasPorHora, maxHora);
  const peakHour = rawMaxHora > 0 ? ventasPorHora.indexOf(rawMaxHora) : -1;

  const totalVentas = ventas.length;
  const diasConVentas = ventasPorDia.filter((d) => d > 0).length;
  const promDiario = diasConVentas > 0 ? (totalVentas / diasConVentas).toFixed(1) : 0;

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <TrendingUp size={24} /> {isCajero ? r1.titleCashier : r1.titleAdmin}
        </h3>
        <p>
          {r1.subBase}
          {!isCajero ? r1.subRestock : ""}.
        </p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-title">{r1.kpiTotal}</div>
          <div className="kpi-value">{totalVentas.toLocaleString(locale)}</div>
          <div className="kpi-sub">{r1.kpiTotalSub}</div>
        </div>
        <div className="kpi-card green-border">
          <div className="kpi-title">{r1.kpiAvg}</div>
          <div className="kpi-value">{promDiario}</div>
          <div className="kpi-sub">{r1.kpiAvgSub}</div>
        </div>
        <div className="kpi-card amber-border">
          <div className="kpi-title">{r1.kpiPeak}</div>
          <div className="kpi-value">
            {peakHour >= 0 ? `${peakHour.toString().padStart(2, "0")}:00` : "--:--"}
          </div>
          <div className="kpi-sub">{t("reportes.r1.kpiPeakSub", { count: rawMaxHora })}</div>
        </div>
      </div>

      <div className="chart-section">
        <div className="chart-title">{r1.chartDays}</div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-around",
            height: 180,
            paddingTop: 16,
            borderBottom: "1px solid #eee",
          }}
        >
          {r1.days.map((dia, i) => {
            const h = (ventasPorDia[i] / maxDia) * 140;
            const isMax = ventasPorDia[i] === maxDia && maxDia > 0;
            return (
              <div key={dia} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 52 }}>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    marginBottom: 4,
                    color: isMax ? "var(--brand)" : "var(--text-muted)",
                  }}
                >
                  {ventasPorDia[i]}
                </span>
                <div
                  style={{
                    width: "70%",
                    height: `${Math.max(h, 3)}px`,
                    background: isMax ? "var(--brand)" : "var(--brand-light)",
                    borderRadius: "6px 6px 0 0",
                    transition: "height 0.6s ease",
                  }}
                />
                <span style={{ marginTop: 8, fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: isMax ? 700 : 400 }}>
                  {dia}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="chart-section">
        <div className="chart-title">{r1.chartHours}</div>
        <div style={{ position: "relative", height: 140, width: "100%" }}>
          <svg viewBox="0 0 1000 130" preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }}>
            <defs>
              <linearGradient id="horaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <line x1="0" y1="43" x2="1000" y2="43" stroke="var(--border-subtle)" strokeDasharray="4,4" />
            <line x1="0" y1="86" x2="1000" y2="86" stroke="var(--border-subtle)" strokeDasharray="4,4" />
            {horaPath && (
              <>
                <path d={horaPath.area} fill="url(#horaGrad)" />
                <path d={horaPath.line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
              </>
            )}
            {rawMaxHora > 0 && peakHour >= 0 &&
              (() => {
                const x = (peakHour / 23) * 1000;
                const y = 130 - (rawMaxHora / maxHora) * 130;
                return (
                  <>
                    <circle cx={x} cy={y} r="6" fill="var(--accent)" />
                    <circle cx={x} cy={y} r="10" fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.5" />
                  </>
                );
              })()}
          </svg>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, color: "var(--text-hint)", fontSize: "0.72rem" }}>
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>23:00</span>
        </div>
      </div>

      {!isCajero && (
        <div className="chart-section">
          <div className="chart-title">
            <RefreshCw size={16} /> {r1.chartRestock}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-around",
              height: 160,
              paddingTop: 12,
              borderBottom: "1px solid #eee",
              gap: 2,
            }}
          >
            {r1.months.map((mes, i) => (
              <div key={mes} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 120 }}>
                  <div
                    title={t("reportes.r1.tooltipSales", { count: ventasPorMes[i] })}
                    style={{
                      width: 12,
                      height: Math.max((ventasPorMes[i] / maxMes) * 110, 2),
                      background: "var(--brand)",
                      borderRadius: "3px 3px 0 0",
                    }}
                  />
                  <div
                    title={t("reportes.r1.tooltipRestock", { count: restockPorMes[i] })}
                    style={{
                      width: 12,
                      height: Math.max((restockPorMes[i] / maxMes) * 110, 2),
                      background: "var(--green)",
                      borderRadius: "3px 3px 0 0",
                    }}
                  />
                </div>
                <span style={{ fontSize: "0.65rem", color: "var(--text-hint)", marginTop: 6 }}>{mes}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 20, marginTop: 14, fontSize: "0.78rem", color: "var(--text-muted)" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "var(--brand)", display: "inline-block" }} /> {r1.legendSales}
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "var(--green)", display: "inline-block" }} /> {r1.legendRestock}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reporte1;
