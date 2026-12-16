import React, { useEffect, useState } from "react";
import { Zap, TrendingDown, Star } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchVentas, fetchProductos, fetchPaquetesTodos } from "../../../../cache";
import "../styles/Reporte.css";

const parseProds = (raw) =>
  typeof raw === "string" ? JSON.parse(raw || "[]") : raw || [];

/**
 * Calcula días promedio entre ventas consecutivas de un producto.
 */
function calcVelocidad(fechas) {
  if (fechas.length < 2) return null;
  const sorted = [...fechas].sort((a, b) => a - b);
  let totalGap = 0;
  for (let i = 1; i < sorted.length; i++) {
    totalGap += (sorted[i] - sorted[i - 1]) / 86400000;
  }
  return totalGap / (sorted.length - 1);
}

/**
 * Ranking de productos más y menos vendidos con indicador de velocidad de rotación.
 */
const Reporte2 = () => {
  const { dict, t, locale } = useLanguage();
  const r2 = dict.reportes.r2;
  const [ventas, setVentas] = useState([]);
  const [productosMap, setProductosMap] = useState({});
  const [paquetes, setPaquetes] = useState({});
  const [userRol, setUserRol] = useState("cajero");

  const velocidadChip = (dias) => {
    if (dias === null) return null;
    if (dias <= 3) return <span className="velocity-chip fast">{r2.rotHigh}</span>;
    if (dias <= 10) return <span className="velocity-chip med">{r2.rotMed}</span>;
    return <span className="velocity-chip slow">{r2.rotLow}</span>;
  };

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

    Promise.all([fetchVentas(), fetchProductos(), fetchPaquetesTodos()])
      .then(([ventasData, inv, paqData]) => {
        if (!active) return;
        const names = {};
        inv.forEach((p) => {
          names[p.id] = p.nombre;
        });
        setProductosMap(names);

        const paqMap = {};
        paqData.forEach((p) => {
          paqMap[p.id] = p;
        });
        setPaquetes(paqMap);

        const data = isCajero ? ventasData.filter((v) => v.idCajero === userId) : ventasData;
        setVentas(data);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const conteo = {};

  ventas.forEach((v) => {
    const fecha = new Date(v.timeOfStart || v.created_at);

    parseProds(v.Productos).forEach((p) => {
      const nombre = productosMap[p.id] || p.nombre || `ID:${p.id}`;
      if (!conteo[nombre]) conteo[nombre] = { nombre, cantidad: 0, fechas: [] };
      conteo[nombre].cantidad += parseInt(p.cantidad, 10) || 0;
      if (!isNaN(fecha.getTime())) conteo[nombre].fechas.push(fecha.getTime());
    });

    parseProds(v.Paquetes).forEach((paqLine) => {
      const paq = paquetes[paqLine.id];
      const bundlesSold = parseInt(paqLine.cantidad, 10) || 1;
      if (!paq || !Array.isArray(paq.productos)) return;

      paq.productos.forEach((prod) => {
        const nombre = productosMap[prod.id] || prod.nombre || `ID:${prod.id}`;
        const units = (parseInt(prod.cantidad, 10) || 1) * bundlesSold;
        if (!conteo[nombre]) conteo[nombre] = { nombre, cantidad: 0, fechas: [] };
        conteo[nombre].cantidad += units;
        if (!isNaN(fecha.getTime())) conteo[nombre].fechas.push(fecha.getTime());
      });
    });
  });

  const lista = Object.values(conteo)
    .map((item) => ({ ...item, velocidadDias: calcVelocidad(item.fechas) }))
    .sort((a, b) => b.cantidad - a.cantidad);

  const top10 = lista.slice(0, 10);
  const bot5 = [...lista].sort((a, b) => a.cantidad - b.cantidad).slice(0, 5);
  const maxTop = top10[0]?.cantidad || 1;
  const maxBot = Math.max(...bot5.map((p) => p.cantidad), 1);
  const estrella = top10[0];

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <Zap size={24} /> {isCajero ? r2.titleCashier : r2.titleAdmin}
        </h3>
        <p>{r2.sub}</p>
      </div>

      {estrella && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-title">{isCajero ? r2.kpiLeaderCashier : r2.kpiLeaderAdmin}</div>
            <div className="kpi-value" style={{ fontSize: "1.4rem" }}>
              {estrella.nombre}
            </div>
            <div className="kpi-sub">
              {t("reportes.r2.kpiUnits", { count: estrella.cantidad })} · {velocidadChip(estrella.velocidadDias)}
            </div>
          </div>
          <div className="kpi-card green-border">
            <div className="kpi-title">{r2.kpiSkus}</div>
            <div className="kpi-value">{lista.length}</div>
            <div className="kpi-sub">{r2.kpiSkusSub}</div>
          </div>
          <div className="kpi-card amber-border">
            <div className="kpi-title">{r2.kpiTotalUnits}</div>
            <div className="kpi-value">{lista.reduce((s, p) => s + p.cantidad, 0).toLocaleString(locale)}</div>
            <div className="kpi-sub">{r2.kpiTotalUnitsSub}</div>
          </div>
        </div>
      )}

      <div className="chart-section">
        <div className="chart-title">{r2.top10Title}</div>
        {top10.length === 0 ? (
          <p className="text-muted">{r2.noData}</p>
        ) : (
          top10.map((p, i) => (
            <div className="bar-row" key={p.nombre}>
              <div className="bar-label" title={p.nombre}>
                {i === 0 && (
                  <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 4, verticalAlign: "middle" }} />
                )}
                {p.nombre}
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(p.cantidad / maxTop) * 100}%` }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, width: 160, justifyContent: "flex-end" }}>
                {velocidadChip(p.velocidadDias)}
                <span className="bar-value" style={{ width: "auto" }}>
                  {p.cantidad}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {!isCajero && bot5.length > 0 && (
        <>
          <div className="section-divider">{r2.lowRotDivider}</div>
          <div className="chart-section">
            <div className="chart-title">
              <TrendingDown size={16} /> {r2.bottom5Title}
            </div>
            {bot5.map((p) => (
              <div className="bar-row" key={`bot-${p.nombre}`}>
                <div className="bar-label" title={p.nombre}>
                  {p.nombre}
                </div>
                <div className="bar-track">
                  <div className="bar-fill red" style={{ width: `${(p.cantidad / maxBot) * 100}%` }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, width: 160, justifyContent: "flex-end" }}>
                  {velocidadChip(p.velocidadDias)}
                  <span className="bar-value" style={{ width: "auto" }}>
                    {p.cantidad}
                  </span>
                </div>
              </div>
            ))}
            <p className="text-hint" style={{ marginTop: 12 }}>
              {r2.bottomHint}
            </p>
          </div>
        </>
      )}
    </div>
  );
};

export default Reporte2;
