import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import {
  fetchPaquetesTodos,
  fetchProductos,
  invalidatePaquetes,
} from "../../../../cache";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import "../styles/gestionPaquetes.css";
import PaqueteDetailModal from "./PaqueteDetailModal";
import PaqueteFormModal from "./PaqueteFormModal";

const quitarAcentos = (s) =>
  s ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";

const authHeaders = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

const EMPTY_FORM = {
  nombre: "",
  descripcion: "",
  precio: "",
  activo: true,
  foto: null,
  fotoPreview: null,
  items: [],
};

/**
 * Gestión del catálogo de paquetes: resumen, listado, activación y creación/edición.
 */
const GestionPaquetes = () => {
  const { dict, t, locale } = useLanguage();
  const { notify, confirm } = useFeedback();
  const pq = dict.paquetes;
  const [paquetes, setPaquetes] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [userRol, setUserRol] = useState("");
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [filtroNombre, setFiltroNombre] = useState("");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busquedaProd, setBusquedaProd] = useState("");
  const [detalle, setDetalle] = useState(null);

  const cargarPaquetes = useCallback(async ({ force = false } = {}) => {
    try {
      const lista = await fetchPaquetesTodos({ force });
      setPaquetes(lista);
    } catch (err) {
      console.error("Error al cargar paquetes:", err);
    }
  }, []);

  const cargarInventario = useCallback(async () => {
    try {
      const lista = await fetchProductos();
      setInventario(lista);
    } catch (err) {
      console.error("Error al cargar inventario:", err);
    }
  }, []);

  useEffect(() => {
    cargarPaquetes();
    cargarInventario();
    const raw = localStorage.getItem("user");
    if (raw) {
      try {
        setUserRol(JSON.parse(raw).rol);
      } catch {
        // Ignorar JSON inválido en storage
      }
    }
  }, [cargarPaquetes, cargarInventario]);

  const paquetesFiltrados = paquetes.filter(
    (p) => !filtroNombre || quitarAcentos(p.nombre).includes(quitarAcentos(filtroNombre))
  );
  const paquetesMostrar = mostrarTodos ? paquetesFiltrados : paquetesFiltrados.slice(0, 6);

  const productosFiltradosModal = inventario.filter((p) => {
    if (!busquedaProd) return false;
    const texto = quitarAcentos(`${p.nombre} ${p.codigo_barra ?? ""} ${p.categoria ?? ""}`);
    return quitarAcentos(busquedaProd).split(" ").filter(Boolean).every((t) => texto.includes(t));
  });

  const abrirCrear = () => {
    setEditando(false);
    setForm(EMPTY_FORM);
    setBusquedaProd("");
    setModalAbierto(true);
  };

  const abrirEditar = (paquete) => {
    setEditando(paquete);
    setForm({
      nombre: paquete.nombre,
      descripcion: paquete.descripcion ?? "",
      precio: paquete.precio,
      activo: paquete.activo,
      foto: null,
      fotoPreview: paquete.foto ? getBackendAssetUrl(paquete.foto) : null,
      items: (paquete.productos ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        cantidad: p.cantidad,
        foto: p.foto,
        precio_venta: p.precio_venta,
      })),
    });
    setBusquedaProd("");
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEditando(false);
    setForm(EMPTY_FORM);
  };

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    if (type === "file") {
      const file = files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        notify(pq.imageTooLarge, "warning");
        return;
      }
      setForm((f) => ({ ...f, foto: file, fotoPreview: URL.createObjectURL(file) }));
    } else if (type === "checkbox") {
      setForm((f) => ({ ...f, [name]: checked }));
    } else {
      setForm((f) => ({ ...f, [name]: value }));
    }
  };

  const agregarProducto = (producto) => {
    setBusquedaProd("");
    setForm((f) => {
      const existe = f.items.find((i) => i.id === producto.id);
      if (existe) {
        return {
          ...f,
          items: f.items.map((i) => (i.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i)),
        };
      }
      return {
        ...f,
        items: [
          ...f.items,
          { id: producto.id, nombre: producto.nombre, cantidad: 1, foto: producto.foto, precio_venta: producto.precio_venta },
        ],
      };
    });
  };

  const cambiarCantidadItem = (id, delta) => {
    setForm((f) => ({
      ...f,
      items: f.items.map((i) => (i.id === id ? { ...i, cantidad: i.cantidad + delta } : i)).filter((i) => i.cantidad > 0),
    }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (form.items.length === 0) {
      notify(pq.minOneProduct, "warning");
      return;
    }
    const fd = new FormData();
    fd.append("nombre", form.nombre);
    fd.append("descripcion", form.descripcion);
    fd.append("precio", form.precio);
    fd.append("activo", form.activo ? 1 : 0);
    if (form.foto) fd.append("foto", form.foto);
    form.items.forEach((item, idx) => {
      fd.append(`productos[${idx}][id]`, item.id);
      fd.append(`productos[${idx}][cantidad]`, item.cantidad);
    });

    try {
      const hdrs = { ...authHeaders().headers, "Content-Type": "multipart/form-data" };
      if (editando) {
        fd.append("_method", "PUT");
        await axios.post(`${getApiBaseUrl()}/paquetes/${editando.id}`, fd, { headers: hdrs });
      } else {
        await axios.post(`${getApiBaseUrl()}/paquetes`, fd, { headers: hdrs });
      }
      invalidatePaquetes();
      cerrarModal();
      cargarPaquetes({ force: true });
    } catch (err) {
      notify(
        err.response?.data?.errors
          ? Object.values(err.response.data.errors).flat().join("\n")
          : err.response?.data?.message || pq.saveError,
        "error"
      );
    }
  };

  const toggleActivo = async (paquete) => {
    const accion = paquete.activo ? pq.actionDeactivate : pq.actionReactivate;
    const confirmed = await confirm({
      message: t("paquetes.toggleConfirm", { action: accion, name: paquete.nombre }),
      destructive: Boolean(paquete.activo),
    });
    if (!confirmed) return;
    try {
      if (paquete.activo) await axios.delete(`${getApiBaseUrl()}/paquetes/${paquete.id}`, authHeaders());
      else await axios.post(`${getApiBaseUrl()}/paquetes/${paquete.id}/reactivar`, {}, authHeaders());
      invalidatePaquetes();
      cargarPaquetes({ force: true });
    } catch (err) {
      notify(err.response?.data?.error || pq.toggleError, "error");
    }
  };

  const eliminarPermanente = async (paquete) => {
    const confirmed = await confirm({
      message: t("paquetes.deleteConfirm", { name: paquete.nombre }),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await axios.delete(`${getApiBaseUrl()}/paquetes/${paquete.id}?permanente=1`, authHeaders());
      invalidatePaquetes();
      cargarPaquetes({ force: true });
    } catch (err) {
      notify(err.response?.data?.error || pq.deleteError, "error");
    }
  };

  const costoCalculado = form.items.reduce((sum, i) => sum + (parseFloat(i.precio_venta) || 0) * i.cantidad, 0);

  return (
    <div className="dashboard-container">
      <div className="userCrud-wrapper">
        <div className="inventory-summary-container">
          <div>
            <h4 className="inventory-summary-title">{pq.summaryTotal}</h4>
            <p className="inventory-summary-value brand-color">{paquetes.length}</p>
          </div>
          <div className="inventory-summary-divider">
            <h4 className="inventory-summary-title">{pq.summaryActive}</h4>
            <p className="inventory-summary-value dark-color">{paquetes.filter((p) => p.activo).length}</p>
          </div>
          <div className="inventory-summary-divider">
            <h4 className="inventory-summary-title">{pq.summaryInactive}</h4>
            <p className="inventory-summary-value" style={{ color: "#fcd34d" }}>
              {paquetes.filter((p) => !p.activo).length}
            </p>
          </div>
        </div>

        <div className="userCrud-controls">
          <button className="gp-btn-primary" onClick={abrirCrear}>
            {pq.newPackageBtn}
          </button>
          <input
            type="text"
            className="gp-input"
            style={{ maxWidth: 300 }}
            placeholder={pq.searchPlaceholder}
            value={filtroNombre}
            onChange={(e) => setFiltroNombre(e.target.value)}
          />
        </div>

        <div className="paquete-grid">
          {paquetesMostrar.map((p) => (
            <div key={p.id} className={`paquete-card ${!p.activo ? "inactivo" : ""}`} onClick={() => setDetalle(p)}>
              <img
                src={getBackendAssetUrl(p.foto)}
                alt={p.nombre}
                className="paquete-img"
                onError={(e) => handleImageFallback(e)}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className={p.activo ? "badge-activo" : "badge-inactivo"}>
                  {p.activo ? pq.statusActive : pq.statusInactive}
                </span>
              </div>
              <p className="paquete-nombre">{p.nombre}</p>
              <p className="paquete-precio">${parseFloat(p.precio).toLocaleString(locale, { minimumFractionDigits: 2 })}</p>
              {p.descripcion && (
                <p className="paquete-desc">{p.descripcion.length > 60 ? p.descripcion.slice(0, 60) + "…" : p.descripcion}</p>
              )}
              <div style={{ marginBottom: 16 }}>
                {(p.productos ?? []).map((prod) => (
                  <span key={prod.id} className="item-chip">
                    {prod.nombre.length > 16 ? prod.nombre.slice(0, 16) + "…" : prod.nombre} ×{prod.cantidad}
                  </span>
                ))}
              </div>
              <div className="card-buttons" onClick={(e) => e.stopPropagation()}>
                <button className="edit-btn" onClick={() => abrirEditar(p)}>
                  {pq.editBtn}
                </button>
                <button
                  className={p.activo ? "cancel-btn" : "edit-btn"}
                  style={!p.activo ? { background: "rgba(114, 224, 154, 0.15)", color: "#72e09a", borderColor: "rgba(114, 224, 154, 0.3)" } : {}}
                  onClick={() => toggleActivo(p)}
                >
                  {p.activo ? pq.deactivateBtn : pq.activateBtn}
                </button>
                {userRol === "superAdmin" && (
                  <button className="delete-btn" onClick={() => eliminarPermanente(p)}>
                    {pq.deleteBtn}
                  </button>
                )}
              </div>
            </div>
          ))}

          {paquetesMostrar.length === 0 && (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", marginTop: 40, color: "rgba(255,255,255,0.6)" }}>
              <h4>{pq.empty}</h4>
            </div>
          )}
        </div>

        {paquetesFiltrados.length > 6 && (
          <div style={{ textAlign: "center", marginTop: 30 }}>
            <button className="gp-btn-outline" onClick={() => setMostrarTodos((v) => !v)}>
              {mostrarTodos ? pq.showLess : t("paquetes.showAll", { count: paquetesFiltrados.length })}
            </button>
          </div>
        )}
      </div>

      <PaqueteDetailModal detalle={detalle} onClose={() => setDetalle(null)} />
      <PaqueteFormModal
        abierto={modalAbierto}
        editando={editando}
        form={form}
        busquedaProd={busquedaProd}
        productosFiltradosModal={productosFiltradosModal}
        costoCalculado={costoCalculado}
        onBusquedaChange={setBusquedaProd}
        onChange={handleChange}
        onAgregarProducto={agregarProducto}
        onCambiarCantidadItem={cambiarCantidadItem}
        onQuitarItem={(id) => setForm((f) => ({ ...f, items: f.items.filter((i) => i.id !== id) }))}
        onSubmit={guardar}
        onClose={cerrarModal}
      />
    </div>
  );
};

export default GestionPaquetes;
