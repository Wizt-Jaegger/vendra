import React, { useState, useEffect, useCallback } from "react";
import { Search, Package } from "lucide-react";
import "../styles/Proveedores.css";
import { apiFetch } from "../utils/proveedoresApi";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { fetchProveedores, fetchProductos, invalidateProveedores } from "../../../../cache";
import ProveedorModal from "./ProveedorModal";
import ProveedorDetailModal from "./ProveedorDetailModal";
import ProveedoresListView from "./ProveedoresListView";

function Toast({ toast }) {
  if (!toast) return null;
  return <div className={`prov-toast ${toast.type}`}>{toast.message}</div>;
}

/**
 * Módulo principal de gestión de proveedores: estadísticas, registro rápido y catálogo.
 */
export default function Proveedores() {
  const { dict, t } = useLanguage();
  const { confirm } = useFeedback();
  const pvTxt = dict.proveedores;

  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vistaCards, setVistaCards] = useState(true);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [prefillNombre, setPrefillNombre] = useState("");
  const [toast, setToast] = useState(null);

  function showToast(message, type = "success") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [provData, prodData] = await Promise.all([fetchProveedores(), fetchProductos()]);
      setProveedores(provData);
      setProductos(prodData);
    } catch (e) {
      console.error("Error cargando proveedores o productos:", e);
      showToast(t("proveedores.loadErrorToast", { message: e?.response?.data?.error || e.message }), "error");
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const registeredNames = new Set(proveedores.map((p) => p.nombre?.trim().toLowerCase()));
  const IGNORED = new Set(["importacion", "importación", "generico", "genérico"]);
  const unregisteredNames = [
    ...new Set(
      productos
        .map((p) => p.proveedor?.trim())
        .filter((name) => name && !IGNORED.has(name.toLowerCase()) && !registeredNames.has(name.toLowerCase()))
    ),
  ].sort();

  async function handleDelete(id) {
    const confirmed = await confirm({ message: pvTxt.deleteConfirm, destructive: true });
    if (!confirmed) return;
    try {
      await apiFetch(`/proveedores/${id}`, { method: "DELETE" });
      invalidateProveedores();
      showToast(pvTxt.deleteSuccess, "success");
      loadData();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  function openCreate(prefill = "") {
    setPrefillNombre(prefill);
    setSelected(null);
    setModal("create");
  }

  function openEdit(pv) {
    setSelected(pv);
    setPrefillNombre("");
    setModal("edit");
  }

  function openDetail(pv) {
    setSelected(pv);
    setModal("detail");
  }

  function closeModal() {
    setModal(null);
    setSelected(null);
    setPrefillNombre("");
  }

  const filtered = proveedores.filter(
    (p) =>
      !search ||
      p.nombre?.toLowerCase().includes(search.toLowerCase()) ||
      p.mail?.toLowerCase().includes(search.toLowerCase()) ||
      p.numeroTelefono?.includes(search)
  );

  const conPedidos = proveedores.filter((p) => (p.pedidos?.length ?? 0) > 0).length;

  return (
    <div className="prov-root">
      <main className="prov-main">
        <div className="prov-wrapper">
          <div className="prov-page-header">
            <div>
              <h1 className="prov-page-title">{pvTxt.pageTitle}</h1>
              <p className="prov-page-subtitle">{pvTxt.pageSubtitle}</p>
            </div>
            <button className="prov-btn prov-btn-primary" onClick={() => openCreate()}>
              {pvTxt.newSupplierBtn}
            </button>
          </div>

          <div className="prov-stats-row">
            <div className="prov-stat-card">
              <p className="prov-stat-label">{pvTxt.statRegistered}</p>
              <p className="prov-stat-value">{proveedores.length}</p>
            </div>
            <div className="prov-stat-card">
              <p className="prov-stat-label">{pvTxt.statUnregistered}</p>
              <p className="prov-stat-value orange">{unregisteredNames.length}</p>
            </div>
            <div className="prov-stat-card">
              <p className="prov-stat-label">{pvTxt.statWithOrders}</p>
              <p className="prov-stat-value purple">{conPedidos}</p>
            </div>
          </div>

          {unregisteredNames.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <p className="prov-section-title">{pvTxt.unregisteredTitle}</p>
              <div
                style={{
                  background: "var(--pv-unregistered-bg)",
                  border: "1px solid var(--pv-unregistered-border)",
                  borderRadius: "var(--pv-radius)",
                  padding: "14px 18px",
                }}
              >
                <p
                  style={{
                    margin: "0 0 10px 0",
                    fontSize: 13,
                    color: "var(--pv-unregistered-text)",
                    fontWeight: 600,
                  }}
                >
                  {pvTxt.unregisteredDesc}
                </p>
                <div className="prov-unregistered-chips">
                  {unregisteredNames.map((name) => (
                    <button key={name} className="prov-unregistered-chip" onClick={() => openCreate(name)}>
                      <span className="prov-unregistered-chip-dot" />
                      {name}
                      <span style={{ fontSize: 10, opacity: 0.7 }}>{pvTxt.registerChip}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="prov-toolbar">
            <div className="prov-search-wrap">
              <span className="prov-search-icon">
                <Search size={14} />
              </span>
              <input
                className="prov-input with-icon"
                placeholder={pvTxt.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="prov-toggle-wrap">
              <span className="prov-toggle-label">{pvTxt.viewTable}</span>
              <label className="prov-switch">
                <input type="checkbox" checked={vistaCards} onChange={() => setVistaCards((v) => !v)} />
                <span className="prov-slider" />
              </label>
              <span className="prov-toggle-label">{pvTxt.viewCards}</span>
            </div>
          </div>

          {loading ? (
            <div className="prov-spinner" />
          ) : filtered.length === 0 ? (
            <div className="prov-empty">
              <div className="prov-empty-icon">
                <Package size={24} />
              </div>
              {search ? pvTxt.emptySearch : pvTxt.emptyNone}
            </div>
          ) : (
            <ProveedoresListView
              filtered={filtered}
              vistaCards={vistaCards}
              onView={openDetail}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
          )}
        </div>
      </main>

      {(modal === "create" || modal === "edit") && (
        <ProveedorModal
          mode={modal}
          proveedor={modal === "edit" ? selected : null}
          prefillNombre={modal === "create" ? prefillNombre : ""}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            loadData();
          }}
          showToast={showToast}
        />
      )}

      {modal === "detail" && selected && (
        <ProveedorDetailModal
          proveedor={selected}
          onClose={closeModal}
          onEdit={(pv) => {
            setSelected(pv);
            setModal("edit");
          }}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
