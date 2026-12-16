import React, { useEffect, useState } from "react";
import { Users, Star } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchVentas, fetchUsuariosNombres } from "../../../../cache";
import "../styles/Reporte.css";

/**
 * Reporte comparativo de ventas e ingresos generados por cada cajero.
 */
const Reporte4 = () => {
  const { dict, t, locale } = useLanguage();
  const r4 = dict.reportes.r4;
  const [ventas, setVentas] = useState([]);
  const [mapaNombres, setMapaNombres] = useState({});
  const [userRol, setUserRol] = useState("cajero");
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    if (userData) {
      const p = JSON.parse(userData);
      setUserRol(p.rol);
      setUserId(p.id);
    }

    Promise.all([fetchVentas(), fetchUsuariosNombres()])
      .then(([ventasData, nombresArr]) => {
        if (!active) return;
        const mapa = {};
        nombresArr.forEach((u) => {
          mapa[u.id] = u.name;
        });
        setMapaNombres(mapa);
        setVentas(ventasData);
      })
      .catch(console.error);

    return () => {
      active = false;
    };
  }, []);

  const isCajero = userRol === "cajero";
  const conteoCajeros = {};
  ventas.forEach((v) => {
    const nombre = mapaNombres[v.idCajero] || `ID ${v.idCajero}`;
    const prods = typeof v.Productos === "string" ? JSON.parse(v.Productos || "[]") : v.Productos || [];
    const total = prods.reduce((s, p) => s + parseFloat(p.precio) * parseInt(p.cantidad, 10), 0);

    if (!conteoCajeros[v.idCajero]) {
      conteoCajeros[v.idCajero] = { id: v.idCajero, nombre, ventas: 0, ingresos: 0 };
    }
    conteoCajeros[v.idCajero].ventas++;
    conteoCajeros[v.idCajero].ingresos += total;
  });

  const ranking = Object.values(conteoCajeros).sort((a, b) => b.ventas - a.ventas);
  const maxVentas = ranking[0]?.ventas || 1;
  const maxIngresos = Math.max(...ranking.map((c) => c.ingresos), 1);

  const misVentas = ventas.filter((v) => v.idCajero === userId);
  let totalMisArticulos = 0;
  let totalMisIngresos = 0;
  misVentas.forEach((v) => {
    const prods = typeof v.Productos === "string" ? JSON.parse(v.Productos || "[]") : v.Productos || [];
    prods.forEach((p) => {
      totalMisArticulos += parseInt(p.cantidad, 10) || 0;
      totalMisIngresos += parseFloat(p.precio) * parseInt(p.cantidad, 10);
    });
  });

  return (
    <div className="reporte-container">
      <div className="reporte-header">
        <h3>
          <Users size={24} /> {isCajero ? r4.titleCashier : r4.titleAdmin}
        </h3>
        <p>{isCajero ? r4.subCashier : r4.subAdmin}</p>
      </div>

      {isCajero ? (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-title">{r4.kpiCashierSales}</div>
            <div className="kpi-value">{misVentas.length}</div>
            <div className="kpi-sub">{r4.kpiCashierSalesSub}</div>
          </div>
          <div className="kpi-card green-border">
            <div className="kpi-title">{r4.kpiCashierItems}</div>
            <div className="kpi-value">{totalMisArticulos.toLocaleString(locale)}</div>
            <div className="kpi-sub">{r4.kpiCashierItemsSub}</div>
          </div>
          <div className="kpi-card amber-border">
            <div className="kpi-title">{r4.kpiCashierRevenue}</div>
            <div className="kpi-value" style={{ fontSize: "1.6rem" }}>
              ${totalMisIngresos.toLocaleString(locale, { minimumFractionDigits: 0 })}
            </div>
            <div className="kpi-sub">{r4.kpiCashierRevenueSub}</div>
          </div>
        </div>
      ) : (
        <>
          {ranking[0] && (
            <div className="kpi-grid">
              <div className="kpi-card green-border">
                <div className="kpi-title">{r4.kpiBestSeller}</div>
                <div className="kpi-value" style={{ fontSize: "1.4rem" }}>
                  <Star size={16} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 6, verticalAlign: "middle" }} />
                  {ranking[0].nombre}
                </div>
                <div className="kpi-sub">{t("reportes.r4.kpiBestSellerSub", { count: ranking[0].ventas })}</div>
              </div>
              <div className="kpi-card amber-border">
                <div className="kpi-title">{r4.kpiTopBilling}</div>
                <div className="kpi-value" style={{ fontSize: "1.4rem" }}>
                  {[...ranking].sort((a, b) => b.ingresos - a.ingresos)[0]?.nombre}
                </div>
                <div className="kpi-sub">
                  ${([...ranking].sort((a, b) => b.ingresos - a.ingresos)[0]?.ingresos || 0).toLocaleString(locale, {
                    minimumFractionDigits: 0,
                  })}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-title">{r4.kpiTotalCashiers}</div>
                <div className="kpi-value">{ranking.length}</div>
                <div className="kpi-sub">{r4.kpiTotalCashiersSub}</div>
              </div>
            </div>
          )}

          <div className="chart-section">
            <div className="chart-title">{r4.chartTx}</div>
            {ranking.length === 0 ? (
              <p className="text-muted">{r4.noData}</p>
            ) : (
              ranking.map((c, i) => (
                <div className="bar-row" key={c.id}>
                  <div className="bar-label">
                    {i === 0 && (
                      <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 4, verticalAlign: "middle" }} />
                    )}
                    {c.nombre}
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill green" style={{ width: `${(c.ventas / maxVentas) * 100}%` }} />
                  </div>
                  <div className="bar-value">{c.ventas}</div>
                </div>
              ))
            )}
          </div>

          <div className="section-divider">{r4.revenueDivider}</div>
          <div className="chart-section">
            <div className="chart-title">{r4.chartRevenue}</div>
            {[...ranking]
              .sort((a, b) => b.ingresos - a.ingresos)
              .map((c, i) => (
                <div className="bar-row" key={`ing-${c.id}`}>
                  <div className="bar-label">
                    {i === 0 && (
                      <Star size={13} color="#f59e0b" fill="#f59e0b" style={{ marginRight: 4, verticalAlign: "middle" }} />
                    )}
                    {c.nombre}
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill amber" style={{ width: `${(c.ingresos / maxIngresos) * 100}%` }} />
                  </div>
                  <div className="bar-value" style={{ width: 100 }}>
                    ${(c.ingresos / 1000).toFixed(1)}k
                  </div>
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Reporte4;
