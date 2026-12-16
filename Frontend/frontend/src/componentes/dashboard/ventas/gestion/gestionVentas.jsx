import React, { useEffect, useState } from "react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import {
  fetchVentas,
  fetchProductos,
  fetchPaquetesTodos,
  fetchUsuariosNombres,
  invalidateVentas,
} from "../../../../cache";
import "../styles/gestionVentas.css";
import { COMISION_POR_TIPO, CHART_COLORS, TIPO_VENTA_CONFIG } from "./ventasConstants";
import VentasSummaryBar from "./VentasSummaryBar";
import VentaDetailModal from "./VentaDetailModal";
import MiniCajaModal from "./MiniCajaModal";

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
    Accept: "application/json",
  },
});

const parsearProductos = (raw) => {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return raw || [];
};

/**
 * Componente principal de gestión de ventas, filtros, resumen financiero y mini-caja.
 */
const GestionVentas = () => {
  const { dict, t, locale } = useLanguage();
  const { notify, confirm } = useFeedback();
  const gv = dict.ventas.gestion;
  const pt = dict.ventas.paymentTypes;
  const st = dict.ventas.statuses;

  const [ventas, setVentas] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userRol, setUserRol] = useState("");

  const [filtroIdVenta, setFiltroIdVenta] = useState("");
  const [filtroFolio, setFiltroFolio] = useState("");
  const [filtroNombreCajero, setFiltroNombreCajero] = useState("");
  const [filtroTipoVenta, setFiltroTipoVenta] = useState("");

  const [ventaActiva, setVentaActiva] = useState(null);
  const [miniCarrito, setMiniCarrito] = useState([]);
  const [miniPaquetes, setMiniPaquetes] = useState([]);
  const [codigoBarraMini, setCodigoBarraMini] = useState("");
  const [ventaDetalle, setVentaDetalle] = useState(null);

  const cargarVentas = async ({ force = false } = {}) => {
    try {
      setLoading(true);
      const data = await fetchVentas({ force });
      setVentas(data);
    } catch (err) {
      console.error("Error al cargar ventas:", err);
    } finally {
      setLoading(false);
    }
  };

  const recargarDespuesDeMutacion = async () => {
    invalidateVentas();
    await Promise.all([
      cargarVentas({ force: true }),
      fetchProductos({ force: true }).then(setInventario).catch(() => {}),
      fetchPaquetesTodos({ force: true }).then(setPaquetes).catch(() => {}),
    ]);
  };

  useEffect(() => {
    let active = true;
    const userData = localStorage.getItem("user");
    if (userData) setUserRol(JSON.parse(userData).rol);

    cargarVentas();
    fetchProductos().then((data) => active && setInventario(data)).catch(() => {});
    fetchPaquetesTodos().then((data) => active && setPaquetes(data)).catch(() => {});
    fetchUsuariosNombres().then((data) => active && setUsuarios(data)).catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const getNombreCajero = (idCajero) => {
    const user = usuarios.find((u) => u.id === idCajero);
    return user ? user.name : `ID ${idCajero}`;
  };

  const calcularTotalVenta = (venta) => {
    const totalProds = parsearProductos(venta.Productos).reduce((s, p) => {
      let precio = parseFloat(p.precio);
      if (isNaN(precio)) {
        const orig = inventario.find((inv) => inv.id === p.id);
        precio = orig ? parseFloat(orig.precio_venta || 0) : 0;
      }
      return s + precio * parseInt(p.cantidad || 1, 10);
    }, 0);

    const totalPkgs = parsearProductos(venta.Paquetes).reduce((s, p) => {
      let precio = parseFloat(p.precio);
      if (isNaN(precio)) {
        const orig = paquetes.find((paq) => paq.id === p.id);
        precio = orig ? parseFloat(orig.precio || 0) : 0;
      }
      return s + precio * parseInt(p.cantidad || 1, 10);
    }, 0);

    return totalProds + totalPkgs;
  };

  const handleCancelar = async (idVenta) => {
    const confirmed = await confirm({ message: gv.cancelConfirm, destructive: true });
    if (!confirmed) return;
    try {
      await axios.put(`${getApiBaseUrl()}/ventas/${idVenta}`, { action: "cancelar" }, getConfig());
      notify(gv.cancelSuccess, "success");
      await recargarDespuesDeMutacion();
    } catch (err) {
      notify(err.response?.data?.error || gv.cancelError, "error");
    }
  };

  const handleEliminar = async (idVenta) => {
    const confirmed = await confirm({ message: gv.deleteConfirm, destructive: true });
    if (!confirmed) return;
    try {
      await axios.delete(`${getApiBaseUrl()}/ventas/${idVenta}`, getConfig());
      notify(gv.deleteSuccess, "success");
      await recargarDespuesDeMutacion();
    } catch (err) {
      notify(err.response?.data?.error || gv.deleteError, "error");
    }
  };

  const mapItemsWithDetails = (venta) => ({
    prods: parsearProductos(venta.Productos).map((p) => {
      const orig = inventario.find((inv) => inv.id === p.id);
      return {
        ...p,
        nombre: orig ? orig.nombre : `Producto ID ${p.id}`,
        precio: p.precio !== undefined ? p.precio : orig ? orig.precio_venta : 0,
      };
    }),
    pkgs: parsearProductos(venta.Paquetes).map((p) => {
      const orig = paquetes.find((paq) => paq.id === p.id);
      return {
        ...p,
        nombre: orig ? orig.nombre : `Paquete ID ${p.id}`,
        precio: p.precio !== undefined ? p.precio : orig ? orig.precio : 0,
      };
    }),
  });

  const abrirMiniCaja = (venta) => {
    const { prods, pkgs } = mapItemsWithDetails(venta);
    setVentaActiva(venta);
    setMiniCarrito(prods);
    setMiniPaquetes(pkgs);
    setCodigoBarraMini("");
  };

  const abrirDetalleVenta = (venta) => {
    const { prods, pkgs } = mapItemsWithDetails(venta);
    const totalConIva = calcularTotalVenta(venta);
    const subtotal = totalConIva / 1.16;
    setVentaDetalle({ ...venta, items: prods, itemsPkgs: pkgs, totalConIva, subtotal, iva: totalConIva - subtotal });
  };

  const agregarAlMiniCarrito = (producto) => {
    if (producto.cantidad <= 0) {
      notify(t("ventas.gestion.outOfStockAlert", { name: producto.nombre }), "warning");
      return;
    }
    setMiniCarrito((prev) => {
      const existe = prev.find((i) => i.id === producto.id);
      if (existe) {
        if (existe.cantidad >= producto.cantidad) {
          notify(t("ventas.gestion.onlyAvailableAlert", { count: producto.cantidad }), "warning");
          return prev;
        }
        return prev.map((i) => (i.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i));
      }
      return [...prev, { id: producto.id, nombre: producto.nombre, precio: producto.precio_venta, cantidad: 1, status: "vendido" }];
    });
  };

  const manejarBusquedaMini = (e) => {
    e.preventDefault();
    if (!codigoBarraMini.trim()) return;
    const prod = inventario.find(
      (p) => p.codigo_barra === codigoBarraMini.trim() || p.nombre.toLowerCase().includes(codigoBarraMini.toLowerCase())
    );
    if (prod) {
      agregarAlMiniCarrito(prod);
      setCodigoBarraMini("");
    } else notify(gv.notFoundAlert, "warning");
  };

  const modificarCantidadMini = (id, delta) => {
    setMiniCarrito((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const orig = inventario.find((p) => p.id === id);
        const nueva = item.cantidad + delta;
        if (orig && nueva > orig.cantidad) {
          notify(gv.maxStockAlert, "warning");
          return item;
        }
        return { ...item, cantidad: nueva > 0 ? nueva : 1 };
      })
    );
  };

  const handleContinuarVenta = async (nuevoEstado) => {
    if (miniCarrito.length === 0 && miniPaquetes.length === 0) {
      notify(gv.emptySaleAlert, "warning");
      return;
    }
    try {
      const payload = {
        action: "continuar",
        statusVenta: nuevoEstado,
        Productos: miniCarrito.map((i) => ({ id: i.id, cantidad: i.cantidad, precio: i.precio, status: i.status || "vendido" })),
        Paquetes: miniPaquetes.map((i) => ({ id: i.id, cantidad: i.cantidad, precio: i.precio })),
      };
      await axios.put(`${getApiBaseUrl()}/ventas/${ventaActiva.idVenta || ventaActiva.id}`, payload, getConfig());
      notify(t("ventas.gestion.saleUpdatedAlert", { status: st[nuevoEstado] || nuevoEstado }), "success");
      setVentaActiva(null);
      setMiniCarrito([]);
      setMiniPaquetes([]);
      await recargarDespuesDeMutacion();
    } catch (err) {
      notify(err.response?.data?.error || gv.saleUpdateError, "error");
    }
  };

  const ventasFiltradas = ventas.filter((v) => {
    const currentId = (v.idVenta || v.id).toString();
    const folioVenta = (v.Folio || "").toLowerCase();
    const nombreCajero = getNombreCajero(v.idCajero).toLowerCase();
    return (
      (filtroIdVenta === "" || currentId.includes(filtroIdVenta)) &&
      (filtroFolio === "" || folioVenta.includes(filtroFolio.toLowerCase())) &&
      (filtroNombreCajero === "" || nombreCajero.includes(filtroNombreCajero.toLowerCase())) &&
      (filtroTipoVenta === "" || (v.tipoVenta || "") === filtroTipoVenta)
    );
  });

  const ventasPagadas = ventasFiltradas.filter((v) => v.statusVenta === "pagada");
  const ventasPendientes = ventasFiltradas.filter((v) => v.statusVenta === "pendiente");
  const totalEfectivo = ventasPagadas.filter((v) => v.tipoVenta === "efectivo").reduce((sum, v) => sum + calcularTotalVenta(v), 0);
  const totalBanco = ventasPagadas
    .filter((v) => v.tipoVenta in COMISION_POR_TIPO)
    .reduce((sum, v) => sum + calcularTotalVenta(v) * (1 - (COMISION_POR_TIPO[v.tipoVenta] || 0)), 0);

  const conteosPorTipo = Object.keys(TIPO_VENTA_CONFIG).map((key) => ({
    key,
    label: pt[key],
    color: CHART_COLORS[key],
    value: ventasFiltradas.filter((v) => v.tipoVenta === key).length,
  }));

  const totalMiniCaja =
    miniCarrito.reduce((s, p) => s + parseFloat(p.precio) * p.cantidad, 0) +
    miniPaquetes.reduce((s, p) => s + parseFloat(p.precio) * p.cantidad, 0);

  return (
    <div className="dashboard-container">
      <div className="userCrud-wrapper">
        <VentasSummaryBar
          totalEfectivo={totalEfectivo}
          totalBanco={totalBanco}
          ventasPagadasCount={ventasPagadas.length}
          ventasPendientesCount={ventasPendientes.length}
          conteosPorTipo={conteosPorTipo}
          filtroIdVenta={filtroIdVenta}
          onFiltroIdVentaChange={setFiltroIdVenta}
          filtroFolio={filtroFolio}
          onFiltroFolioChange={setFiltroFolio}
          filtroNombreCajero={filtroNombreCajero}
          onFiltroNombreCajeroChange={setFiltroNombreCajero}
          usuarios={usuarios}
          filtroTipoVenta={filtroTipoVenta}
          onFiltroTipoVentaChange={setFiltroTipoVenta}
        />

        <div className="user-grid mt-4">
          {loading ? (
            <div className="col-12 text-center mt-5 text-muted"><h4>{gv.loadingSales}</h4></div>
          ) : ventasFiltradas.length === 0 ? (
            <div className="col-12 text-center mt-5 text-muted"><h4>{gv.noSalesFound}</h4></div>
          ) : (
            ventasFiltradas.map((venta) => {
              const currentId = venta.idVenta || venta.id;
              const prods = parsearProductos(venta.Productos);
              const pkgs = parsearProductos(venta.Paquetes);
              const tipoCfg = venta.tipoVenta ? TIPO_VENTA_CONFIG[venta.tipoVenta] : null;
              const TipoIcon = tipoCfg?.Icon;

              return (
                <div key={currentId} className="user-card" style={{ cursor: "pointer" }} onClick={() => abrirDetalleVenta(venta)} title={gv.cardClickTitle}>
                  <div className="stock-badges mb-2" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>
                      {venta.statusVenta === "pagada" && <span className="badge-ok" style={{ backgroundColor: "#5AAF63", color: "white" }}>{st.pagada}</span>}
                      {venta.statusVenta === "pendiente" && <span className="badge-alerta">{st.pendiente}</span>}
                      {venta.statusVenta === "cancelada" && <span className="badge-agotado">{st.cancelada}</span>}
                    </span>
                    {TipoIcon && (
                      <span className="gv-tipo-badge">
                        <TipoIcon size={13} strokeWidth={2} /> {pt[venta.tipoVenta]}
                      </span>
                    )}
                  </div>
                  <h3>{t("ventas.gestion.cardTitle", { id: currentId })}</h3>
                  {venta.Folio && <p className="gv-folio-tag">{venta.Folio}</p>}
                  <p className="user-role">{gv.totalLabel} ${calcularTotalVenta(venta).toLocaleString(locale, { minimumFractionDigits: 2 })}</p>
                  <p className="text-muted small mb-1"><strong>{gv.cashierLabel}</strong> {getNombreCajero(venta.idCajero)}</p>
                  <p className="text-muted small">
                    <strong>{gv.itemsLabel}</strong> {prods.length} {prods.length !== 1 ? gv.productsWord : gv.productWord}
                    {pkgs.length > 0 && <span style={{ color: "var(--accent)", marginLeft: 6 }}>+ {pkgs.length} {pkgs.length !== 1 ? gv.packagesWord : gv.packageWord}</span>}
                  </p>
                  <div className="card-buttons" onClick={(e) => e.stopPropagation()}>
                    {venta.statusVenta === "pendiente" && <button className="edit-btn" onClick={() => abrirMiniCaja(venta)}>{gv.continueBtn}</button>}
                    {venta.statusVenta !== "cancelada" && <button className="cancel-btn" onClick={() => handleCancelar(currentId)}>{gv.cancelBtn}</button>}
                    {userRol === "superAdmin" && <button className="delete-btn" onClick={() => handleEliminar(currentId)}>{gv.deleteBtn}</button>}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <VentaDetailModal ventaDetalle={ventaDetalle} nombreCajero={ventaDetalle ? getNombreCajero(ventaDetalle.idCajero) : ""} onClose={() => setVentaDetalle(null)} />

      <MiniCajaModal
        ventaActiva={ventaActiva}
        codigoBarraMini={codigoBarraMini}
        onCodigoChange={setCodigoBarraMini}
        onBuscarSubmit={manejarBusquedaMini}
        miniCarrito={miniCarrito}
        miniPaquetes={miniPaquetes}
        onModificarCantidad={modificarCantidadMini}
        onQuitarProducto={(id) => setMiniCarrito((p) => p.filter((i) => i.id !== id))}
        onModificarCantidadPaquete={(id, d) => setMiniPaquetes((p) => p.map((i) => (i.id === id ? { ...i, cantidad: Math.max(1, i.cantidad + d) } : i)))}
        onQuitarPaquete={(id) => setMiniPaquetes((p) => p.filter((i) => i.id !== id))}
        totalMiniCaja={totalMiniCaja}
        onClose={() => setVentaActiva(null)}
        onContinuarVenta={handleContinuarVenta}
      />
    </div>
  );
};

export default GestionVentas;
