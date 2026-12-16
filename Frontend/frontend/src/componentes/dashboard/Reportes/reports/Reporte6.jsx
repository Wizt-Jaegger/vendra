import React, { useEffect, useState } from "react";
import { Truck, AlertTriangle, CheckCircle, Check } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchProveedores, fetchPedidos, fetchProductos } from "../../../../cache";
import "../styles/Reporte.css";

/**
 * Análisis de desempeño de proveedores: tasas de cancelación y costos promedio por categoría.
 */
const Reporte6 = () => {
  const { dict, t, locale } = useLanguage();
  const rp = dict.reportes;
  const r6 = rp.r6;
  const [proveedores, setProveedores] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [userRol, setUserRol] = useState("cajero");

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    if (userData) setUserRol(JSON.parse(userData).rol);

    Promise.all([fetchProveedores(), fetchPedidos(), fetchProductos()])
      .then(([provData, pedData, prodData]) => {
        if (!active) return;
        setProveedores(provData);
        setPedidos(pedData);
        setProductos(prodData);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  if (userRol === "cajero") {
    return (
      <div className="reporte-container">
        <div className="reporte-header">
          <h3>
            <Truck size={24} /> {r6.title}
          </h3>
          <p>{rp.adminOnlyTitle}</p>
        </div>
        <div className="chart-section">
          <p className="text-muted">{rp.noPermission}</p>
        </div>
      </div>
    );
  }

  const provMap = {};
  proveedores.forEach((p) => {
    provMap[p.id] = p.nombre;
  });

  const statsProv = {};
  pedidos.forEach((ped) => {
    const id = ped.idProveedor;
    const nombre = provMap[id] || t("reportes.r6.supplierFallback", { id });
    if (!statsProv[id]) statsProv[id] = { id, nombre, total: 0, cancelados: 0, recibidos: 0 };
    statsProv[id].total++;
    if (ped.statusPedido === "cancelado") statsProv[id].cancelados++;
    if (ped.statusPedido === "recibido") statsProv[id].recibidos++;
  });

  const costoCatProv = {};
  productos.forEach((p) => {
    const pNombre = p.proveedor || r6.noSupplier;
    const cat = p.categoria || rp.r5.othersCat;
    const key = `${pNombre}|||${cat}`;
    if (!costoCatProv[key]) costoCatProv[key] = { proveedor: pNombre, categoria: cat, costos: [] };
    if (p.precio_compra) costoCatProv[key].costos.push(parseFloat(p.precio_compra));
  });

  const categorias = [...new Set(productos.map((p) => p.categoria || rp.r5.othersCat))].sort();
  const provNombres = [...new Set(productos.map((p) => p.proveedor || r6.noSupplier))].filter(Boolean).sort();

  const tablaCats = categorias
    .map((cat) => {
      const row = { categoria: cat, proveedores: [] };
      provNombres.forEach((pNombre) => {
        const entry = costoCatProv[`${pNombre}|||${cat}`];
        if (entry && entry.costos.length > 0) {
          const avg = entry.costos.reduce((s, c) => s + c, 0) / entry.costos.length;
          row.proveedores.push({ nombre: pNombre, avg, count: entry.costos.length });
        }
      });
      row.proveedores.sort((a, b) => a.avg - b.avg);
      return row;
    })
    .filter((r) => r.proveedores.length > 0);

  const rankingCancelacion = Object.values(statsProv)
    .filter((p) => p.total > 0)
    .map((p) => ({ ...p, tasaCancelacion: (p.cancelados / p.total) * 100 }))
    .sort((a, b) => a.tasaCancelacion - b.tasaCancelacion);

  const maxCancelacion = Math.max(...rankingCancelacion.map((p) => p.tasaCancelacion), 1);
  const totalPedidos = pedidos.length;
  const totalCancelados = pedidos.filter((p) => p.statusPedido === "cancelado").length;
  const tasaGlobalCancelacion = totalPedidos > 0 ? (totalCancelados / totalPedidos) * 100 : 0;
  const mejorProv = rankingCancelacion[0];
  const peorProv = rankingCancelacion[rankingCancelacion.length - 1];

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <Truck size={24} /> {r6.title}
        </h3>
        <p>{r6.sub}</p>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-title">{r6.kpiTotalOrders}</div>
          <div className="kpi-value">{totalPedidos}</div>
          <div className="kpi-sub">{r6.kpiTotalOrdersSub}</div>
        </div>
        <div className="kpi-card red-border">
          <div className="kpi-title">{r6.kpiCancelRate}</div>
          <div className="kpi-value" style={{ color: tasaGlobalCancelacion > 20 ? "var(--red)" : "inherit" }}>
            {tasaGlobalCancelacion.toFixed(1)}%
          </div>
          <div className="kpi-sub">{t("reportes.r6.kpiCancelRateSub", { count: totalCancelados })}</div>
        </div>
        {mejorProv && (
          <div className="kpi-card green-border">
            <div className="kpi-title">{r6.kpiBestSupplier}</div>
            <div className="kpi-value" style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: 6 }}>
              <CheckCircle size={20} style={{ color: "var(--green)", flexShrink: 0 }} />
              {mejorProv.nombre}
            </div>
            <div className="kpi-sub">
              {t("reportes.r6.cancelRateSub", {
                rate: mejorProv.tasaCancelacion.toFixed(1),
                total: mejorProv.total,
              })}
            </div>
          </div>
        )}
        {peorProv && peorProv.tasaCancelacion > 0 && (
          <div className="kpi-card amber-border">
            <div className="kpi-title">{r6.kpiWorstSupplier}</div>
            <div className="kpi-value" style={{ fontSize: "1.3rem", display: "flex", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={20} style={{ color: "var(--amber)", flexShrink: 0 }} />
              {peorProv.nombre}
            </div>
            <div className="kpi-sub">
              {t("reportes.r6.cancelRateSub", {
                rate: peorProv.tasaCancelacion.toFixed(1),
                total: peorProv.total,
              })}
            </div>
          </div>
        )}
      </div>

      {rankingCancelacion.length > 0 && (
        <div className="chart-section">
          <div className="chart-title">{r6.chartCancelRate}</div>
          {rankingCancelacion.map((p, i) => {
            const barColor =
              p.tasaCancelacion === 0 ? "var(--green)" : p.tasaCancelacion <= 20 ? "var(--amber)" : "var(--red)";
            return (
              <div className="bar-row" key={p.id}>
                <div className="bar-label">
                  {i === 0 && (
                    <Check size={13} color="var(--green)" style={{ marginRight: 4, verticalAlign: "middle" }} />
                  )}
                  {p.nombre}
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(p.tasaCancelacion / Math.max(maxCancelacion, 1)) * 100}%`,
                      background: barColor,
                    }}
                  />
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", width: 140, justifyContent: "flex-end", flexShrink: 0 }}>
                  <span className="text-hint" style={{ fontSize: "0.75rem" }}>
                    {t("reportes.r6.ordersRatio", { cancelled: p.cancelados, total: p.total })}
                  </span>
                  <span className="bar-value" style={{ width: "auto" }}>
                    {p.tasaCancelacion.toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tablaCats.length > 0 ? (
        <>
          <div className="section-divider">{r6.costsDivider}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16, maxWidth: 1200, margin: "0 auto" }}>
            {tablaCats.map((row) => (
              <div key={row.categoria} className="chart-section" style={{ margin: 0 }}>
                <div className="chart-title" style={{ fontSize: "0.88rem", marginBottom: 12 }}>
                  {row.categoria}
                </div>
                {row.proveedores.map((pv, i) => (
                  <div
                    key={pv.nombre}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 8,
                      padding: "5px 8px",
                      borderRadius: "var(--radius-sm)",
                      background: i === 0 ? "var(--green-light)" : "transparent",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: "0.85rem",
                          fontWeight: i === 0 ? 700 : 400,
                          color: i === 0 ? "#065f46" : "var(--text-primary)",
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        {i === 0 && (
                          <span style={{ fontSize: "0.7rem", background: "var(--green)", color: "#fff", padding: "1px 5px", borderRadius: 99 }}>
                            {r6.cheapestTag}
                          </span>
                        )}
                        {pv.nombre}
                      </div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-hint)" }}>
                        {t("reportes.r6.productsCount", { count: pv.count, plural: pv.count !== 1 ? "s" : "" })}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: "0.95rem", color: i === 0 ? "#065f46" : "var(--text-primary)" }}>
                      ${pv.avg.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      <span style={{ fontSize: "0.7rem", fontWeight: 400, color: "var(--text-hint)", marginLeft: 2 }}>
                        {r6.avgWord}
                      </span>
                    </div>
                  </div>
                ))}
                {row.proveedores.length > 1 && (
                  <div style={{ fontSize: "0.72rem", color: "var(--text-hint)", marginTop: 6 }}>
                    {t("reportes.r6.costDiff", {
                      diff: Math.abs(row.proveedores[0].avg - row.proveedores[row.proveedores.length - 1].avg).toFixed(2),
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="chart-section" style={{ marginTop: 16 }}>
          <p className="text-muted">{r6.noCostData}</p>
        </div>
      )}
    </div>
  );
};

export default Reporte6;
