import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Search, Package } from "lucide-react";
import "../styles/Pedidos.css";
import { apiFetch, scoreProveedores } from "../utils/pedidosUtils";
import { StatusChip, Toast } from "./PedidosAtoms";
import SupplierPanel from "./SupplierPanel";
import PedidoModal from "./PedidoModal";
import PedidoDetailModal from "./PedidoDetailModal";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import {
  fetchPedidos,
  fetchProductos,
  fetchProveedores,
  fetchVentas,
  invalidatePedidos,
} from "../../../../cache";

/**
 * Módulo principal de pedidos a proveedores: estadísticas, tabla de seguimiento y sugerencias inteligentes.
 */
export default function Pedidos() {
  const { dict, t, locale } = useLanguage();
  const { confirm } = useFeedback();
  const pd = dict.pedidos;

  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [preselectedProv, setPreselectedProv] = useState(null);

  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState(null);

  function showToast(message, type = "success") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  const loadData = useCallback(
    async ({ force = false } = {}) => {
      setLoading(true);
      try {
        const [pedData, prodData, provData, venData] = await Promise.all([
          fetchPedidos({ force }),
          fetchProductos({ force }),
          fetchProveedores({ force }),
          fetchVentas({ force }).catch(() => []),
        ]);
        setPedidos(pedData);
        setProductos(prodData);
        setProveedores(provData);
        setVentas(venData);
      } catch (e) {
        showToast(t("pedidos.loadError", { message: e?.response?.data?.error || e.message }), "error");
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const scoredProveedores = useMemo(
    () => scoreProveedores(proveedores, productos, ventas),
    [proveedores, productos, ventas]
  );

  async function handleDelete(id) {
    const confirmed = await confirm({ message: pd.deleteConfirm, destructive: true });
    if (!confirmed) return;
    try {
      await apiFetch(`/pedidos/${id}`, { method: "DELETE" }, pd);
      invalidatePedidos();
      showToast(pd.deleteSuccess, "success");
      loadData();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  function openCreateFromSupplier(scoredProv) {
    setPreselectedProv(scoredProv);
    setModal("create");
  }

  function closeModal() {
    setModal(null);
    setSelected(null);
    setPreselectedProv(null);
  }

  const stats = {
    total: pedidos.length,
    pendiente: pedidos.filter((p) => p.statusPedido === "pendiente").length,
    enviado: pedidos.filter((p) => p.statusPedido === "enviado").length,
    recibido: pedidos.filter((p) => p.statusPedido === "recibido").length,
  };

  const filtered = pedidos.filter((p) => {
    const matchStatus = filterStatus ? p.statusPedido === filterStatus : true;
    const matchSearch = search
      ? (p.proveedor?.nombre ?? "").toLowerCase().includes(search.toLowerCase()) ||
        String(p.id).includes(search)
      : true;
    return matchStatus && matchSearch;
  });

  const initialItems = preselectedProv
    ? preselectedProv.myProducts
        .filter((p) => parseInt(p.cantidad, 10) <= 5)
        .map((p) => ({
          idProducto: p.id,
          cantidad: Math.max(1, 20 - parseInt(p.cantidad, 10)),
          nombre: p.nombre,
        }))
    : [];

  return (
    <div className="pedidos-root">
      <main className="pedidos-main">
        <div className="pedidos-wrapper">
          <div className="pedidos-page-header">
            <div>
              <h1 className="pedidos-page-title">{pd.title}</h1>
              <p className="pedidos-page-subtitle">{pd.subtitle}</p>
            </div>
            <button
              className="pedidos-btn pedidos-btn-primary"
              onClick={() => {
                setPreselectedProv(null);
                setModal("create");
              }}
            >
              {pd.newOrderBtn}
            </button>
          </div>

          <div className="pedidos-stats-row">
            {[
              { label: pd.statsTotal, value: stats.total, cls: "" },
              { label: pd.statsPending, value: stats.pendiente, cls: "orange" },
              { label: pd.statsSent, value: stats.enviado, cls: "blue" },
              { label: pd.statsReceived, value: stats.recibido, cls: "green" },
              {
                label: pd.statsLowStock,
                value: productos.filter((p) => parseInt(p.cantidad, 10) <= 5).length,
                cls: "accent",
              },
            ].map((s) => (
              <div key={s.label} className="pedidos-stat-card">
                <p className="pedidos-stat-label">{s.label}</p>
                <p className={`pedidos-stat-value ${s.cls}`}>{s.value}</p>
              </div>
            ))}
          </div>

          <div className="pedidos-grid">
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <div className="pedidos-search-wrap" style={{ flex: 1, minWidth: 180 }}>
                  <span className="pedidos-search-icon">
                    <Search size={14} />
                  </span>
                  <input
                    className="pedidos-input with-icon"
                    placeholder={pd.searchPlaceholder}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ width: "100%" }}
                  />
                </div>
                <select
                  className="pedidos-select"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={{ minWidth: 150 }}
                >
                  <option value="">{pd.allStatuses}</option>
                  <option value="pendiente">{pd.statuses.pendiente}</option>
                  <option value="enviado">{pd.statuses.enviado}</option>
                  <option value="recibido">{pd.statuses.recibido}</option>
                  <option value="cancelado">{pd.statuses.cancelado}</option>
                </select>
              </div>

              <div className="pedidos-card">
                <div className="pedidos-card-header">
                  <h3 className="pedidos-card-title">{pd.tableTitle}</h3>
                  <span style={{ fontSize: 11, color: "#aaa", fontFamily: "'IBM Plex Mono',monospace" }}>
                    {t("pedidos.resultsCount", {
                      count: filtered.length,
                      plural: filtered.length !== 1 ? "s" : "",
                    })}
                  </span>
                </div>

                {loading ? (
                  <div style={{ padding: 40, display: "flex", justifyContent: "center" }}>
                    <div className="pedidos-spinner" />
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="pedidos-empty">
                    <div className="pedidos-empty-icon">
                      <Package size={24} />
                    </div>
                    {pd.emptyList}
                  </div>
                ) : (
                  <div className="pedidos-table-wrap">
                    <table className="pedidos-table">
                      <thead>
                        <tr>
                          <th>{pd.colHash}</th>
                          <th>{pd.colSupplier}</th>
                          <th>{pd.colProducts}</th>
                          <th>{pd.colContact}</th>
                          <th>{pd.colStatus}</th>
                          <th>{pd.colDate}</th>
                          <th>{pd.colActions}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((p) => {
                          const lineItems = Array.isArray(p.productos) ? p.productos : [];
                          const totalUnits = lineItems.reduce((s, i) => s + (i.cantidad || 0), 0);
                          const isPending = p.statusPedido === "pendiente";
                          return (
                            <tr key={p.id}>
                              <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "#7f7368" }}>
                                #{p.id}
                              </td>
                              <td style={{ fontWeight: 600 }}>
                                {p.proveedor?.nombre ??
                                  t("pedidos.supplierFallback", { id: p.idProveedor })}
                              </td>
                              <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12 }}>
                                {t("pedidos.skuUnits", { skus: lineItems.length, units: totalUnits })}
                              </td>
                              <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11 }}>
                                {pd.contactOptions[p.tipoContacto] ?? p.tipoContacto}
                              </td>
                              <td>
                                <StatusChip status={p.statusPedido} />
                              </td>
                              <td style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, color: "#7f7368" }}>
                                {new Date(p.created_at).toLocaleDateString(locale, {
                                  day: "2-digit",
                                  month: "short",
                                })}
                              </td>
                              <td>
                                <div className="pedidos-action-row">
                                  <button
                                    className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                                    onClick={() => {
                                      setSelected(p);
                                      setModal("detail");
                                    }}
                                  >
                                    {pd.viewBtn}
                                  </button>
                                  {isPending && (
                                    <>
                                      <button
                                        className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                                        onClick={() => {
                                          setSelected(p);
                                          setModal("edit");
                                        }}
                                      >
                                        {pd.editBtn}
                                      </button>
                                      <button
                                        className="pedidos-btn pedidos-btn-danger pedidos-btn-sm"
                                        onClick={() => handleDelete(p.id)}
                                      >
                                        {pd.deleteBtn}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <SupplierPanel scoredProveedores={scoredProveedores} onSelectProvider={openCreateFromSupplier} />
          </div>
        </div>
      </main>

      {modal === "create" && (
        <PedidoModal
          mode="create"
          productos={productos}
          proveedores={proveedores}
          initialItems={initialItems}
          initialProveedor={preselectedProv}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            loadData();
          }}
          showToast={showToast}
        />
      )}

      {modal === "edit" && selected && (
        <PedidoModal
          mode="edit"
          pedido={selected}
          productos={productos}
          proveedores={proveedores}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            loadData();
          }}
          showToast={showToast}
        />
      )}

      {modal === "detail" && selected && (
        <PedidoDetailModal
          pedido={selected}
          productos={productos}
          proveedores={proveedores}
          onClose={closeModal}
          onUpdated={() => {
            closeModal();
            loadData();
          }}
          showToast={showToast}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
