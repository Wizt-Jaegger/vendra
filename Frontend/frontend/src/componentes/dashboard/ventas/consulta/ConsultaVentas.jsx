import React, { useEffect, useState } from "react";
import { useLanguage } from "../../../../LanguageContext";
import { fetchMisVentas } from "../../../../cache";
import "../styles/consultarVentas.css";

/**
 * Consulta del historial de ventas realizadas por el usuario autenticado, con filtro por fechas.
 */
const ConsultarVentas = () => {
  const { dict, t, locale } = useLanguage();
  const cs = dict.ventas.consulta;
  const st = dict.ventas.statuses;

  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  useEffect(() => {
    let active = true;
    const cargarMisVentas = async () => {
      try {
        const dataRecibida = await fetchMisVentas();
        if (active) setVentas(dataRecibida);
      } catch (error) {
        console.error("Error al cargar el historial de ventas:", error);
      } finally {
        if (active) setLoading(false);
      }
    };
    cargarMisVentas();
    return () => {
      active = false;
    };
  }, []);

  const formatearFecha = (fechaString) => {
    if (!fechaString) return cs.unknownDate;
    const opciones = {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    };
    return new Date(fechaString).toLocaleDateString(locale, opciones);
  };

  const ventasFiltradas = ventas.filter((venta) => {
    if (!fechaInicio && !fechaFin) return true;
    const fechaVenta = new Date(venta.created_at).getTime();
    if (fechaInicio && !fechaFin) return fechaVenta >= new Date(fechaInicio).getTime();
    if (!fechaInicio && fechaFin) return fechaVenta <= new Date(fechaFin).getTime() + 86400000;
    return (
      fechaVenta >= new Date(fechaInicio).getTime() &&
      fechaVenta <= new Date(fechaFin).getTime() + 86400000
    );
  });

  return (
    <div className="dashboard-container">
      <div className="userCrud-wrapper">
        <div className="consultar-header-card">
          <div className="header-info">
            <h2 className="title-brand">{cs.title}</h2>
            <p className="subtitle">{cs.subtitle}</p>
          </div>

          <div className="date-filters">
            <div className="filter-group">
              <label>{cs.from}</label>
              <input
                type="date"
                className="date-input"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>
            <div className="filter-group">
              <label>{cs.to}</label>
              <input
                type="date"
                className="date-input"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
              />
            </div>
            <button
              className="clear-filters-btn"
              onClick={() => {
                setFechaInicio("");
                setFechaFin("");
              }}
            >
              {cs.clear}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="estado-mensaje">{cs.loading}</div>
        ) : ventasFiltradas.length === 0 ? (
          <div className="estado-mensaje">{cs.empty}</div>
        ) : (
          <div className="historial-grid">
            {ventasFiltradas.map((venta) => {
              const currentId = venta.idVenta || venta.id;
              let productos = [];
              if (typeof venta.Productos === "string") {
                try {
                  productos = JSON.parse(venta.Productos);
                } catch {
                  productos = [];
                }
              } else {
                productos = venta.Productos || [];
              }

              const totalVenta = productos.reduce(
                (sum, p) => sum + parseFloat(p.precio) * parseInt(p.cantidad, 10),
                0
              );

              return (
                <div key={currentId} className="historial-card">
                  <div className="historial-card-header">
                    <div>
                      <h3 className="folio-title">{t("ventas.consulta.saleTitle", { id: currentId })}</h3>
                      <span className="fecha-text">{formatearFecha(venta.created_at)}</span>
                    </div>
                    <div className="status-container">
                      <span
                        className={`badge-${
                          venta.statusVenta === "pagada"
                            ? "ok"
                            : venta.statusVenta === "cancelada"
                            ? "agotado"
                            : "alerta"
                        }`}
                      >
                        {(st[venta.statusVenta] || st.unknown).toUpperCase()}
                      </span>
                      <h3 className="total-text brand-color">
                        ${totalVenta.toLocaleString(locale, { minimumFractionDigits: 2 })}
                      </h3>
                    </div>
                  </div>

                  <div className="historial-productos">
                    <table className="productos-table">
                      <thead>
                        <tr>
                          <th>{cs.colQty}</th>
                          <th>{cs.colProduct}</th>
                          <th className="text-right">{cs.colPrice}</th>
                          <th className="text-right">{cs.colSubtotal}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {productos.map((prod, idx) => (
                          <tr key={idx}>
                            <td>{prod.cantidad}</td>
                            <td>{prod.nombre || `ID: ${prod.id}`}</td>
                            <td className="text-right">
                              ${parseFloat(prod.precio).toLocaleString(locale, { minimumFractionDigits: 2 })}
                            </td>
                            <td className="text-right fw-bold">
                              ${(parseFloat(prod.precio) * parseInt(prod.cantidad, 10)).toLocaleString(locale, {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ConsultarVentas;
