import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import {
  Receipt,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  FileText,
  DollarSign,
  ShoppingCart,
  Check,
} from "lucide-react";
import "../styles/hacienda.css";
import { getHaciendaApi, authCfg, calcularMetricasFiscales } from "../utils/haciendaCalculations";
import { RecordsHistoryPanel } from "./HaciendaAtoms";
import HaciendaResumenTab from "./HaciendaResumenTab";
import HaciendaGastosTab from "./HaciendaGastosTab";
import HaciendaDeclaracionTab from "./HaciendaDeclaracionTab";
import { useLanguage } from "../../../../LanguageContext";
import {
  fetchVentas,
  fetchPedidos,
  fetchProductos,
  fetchUsuarios,
  fetchHaciendas,
  invalidateHaciendas,
} from "../../../../cache";

const EMPTY_FORM = (mes, anio) => ({
  rfc: "",
  periodo_mes: mes,
  periodo_anio: anio,
  gasto_agua: "",
  gasto_luz: "",
  gasto_internet: "",
  gasto_gas: "",
  gasto_gasolina: "",
  gasto_coche_mantenimiento: "",
  gasto_renta: "",
  gasto_papeleria: "",
  salario_por_empleado: 0,
  cuotas_imss: "",
});

/**
 * Panel principal del módulo de Hacienda: gestiona períodos fiscales, gastos deducibles y declaración SAT.
 */
const Hacienda = () => {
  const { dict, t } = useLanguage();
  const h = dict.hacienda;
  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [anio, setAnio] = useState(now.getFullYear());

  const [ventas, setVentas] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cajeros, setCajeros] = useState([]);
  const [registros, setRegistros] = useState([]);

  const [form, setForm] = useState(() => EMPTY_FORM(now.getMonth() + 1, now.getFullYear()));
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [activeTab, setActiveTab] = useState("resumen");
  const [confirmDel, setConfirmDel] = useState(null);

  const fetchAll = useCallback(
    async ({ force = false } = {}) => {
      setLoading(true);
      setError(null);
      try {
        const [ventasData, pedidosData, prodData, usuariosData, haciendaData] = await Promise.all([
          fetchVentas({ force }),
          fetchPedidos({ force }),
          fetchProductos({ force }),
          fetchUsuarios({ force }),
          fetchHaciendas({ force }),
        ]);
        setVentas(ventasData);
        setPedidos(pedidosData);
        setProductos(prodData);
        setCajeros(usuariosData.filter((u) => u.rol === "cajero"));
        setRegistros(haciendaData);
      } catch (e) {
        setError(t("hacienda.loadError", { message: e?.response?.data?.error || e.message }));
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const existing = registros.find(
      (r) => parseInt(r.periodo_mes, 10) === mes && parseInt(r.periodo_anio, 10) === anio
    );
    if (existing) {
      setForm({ ...existing });
      setEditId(existing.id);
    } else {
      setForm(EMPTY_FORM(mes, anio));
      setEditId(null);
    }
  }, [mes, anio, registros]);

  const metricas = calcularMetricasFiscales({
    ventas,
    pedidos,
    productos,
    cajeros,
    form,
    mes,
    anio,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const cfg = authCfg();
      const numFields = [
        "gasto_agua",
        "gasto_luz",
        "gasto_internet",
        "gasto_gas",
        "gasto_gasolina",
        "gasto_coche_mantenimiento",
        "gasto_renta",
        "gasto_papeleria",
      ];
      const coerced = { ...form };
      numFields.forEach((f) => {
        coerced[f] = parseFloat(coerced[f]) || 0;
      });

      const payload = {
        ...coerced,
        periodo_mes: mes,
        periodo_anio: anio,
        salario_por_empleado: metricas.salUnitario || 0,
        cuotas_imss: parseFloat(form.cuotas_imss) || metricas.cuotasImss || 0,
      };

      if (editId) {
        await axios.put(`${getHaciendaApi()}/haciendas/${editId}`, payload, cfg);
      } else {
        await axios.post(`${getHaciendaApi()}/haciendas`, payload, cfg);
      }
      invalidateHaciendas();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      await fetchAll();
    } catch (err) {
      const laravelErrors = err?.response?.data?.errors;
      setError(
        laravelErrors
          ? t("hacienda.validationError", {
              errors: Object.values(laravelErrors).flat().join(" | "),
            })
          : t("hacienda.saveError", {
              message: err?.response?.data?.error || err?.response?.data?.message || err.message,
            })
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${getHaciendaApi()}/haciendas/${id}`, authCfg());
      invalidateHaciendas();
      setConfirmDel(null);
      if (editId === id) {
        setForm(EMPTY_FORM(mes, anio));
        setEditId(null);
      }
      await fetchAll();
    } catch (e) {
      setError(t("hacienda.deleteError", { message: e?.response?.data?.error || e.message }));
    }
  };

  const yearOptions = [];
  for (let y = now.getFullYear(); y >= now.getFullYear() - 5; y--) yearOptions.push(y);

  return (
    <div className="hacienda-wrapper">
      <div className="hacienda-header">
        <h3>
          <Receipt size={26} style={{ marginRight: 10, verticalAlign: "middle", color: "var(--brand)" }} />
          {h.headerTitle}
        </h3>
        <p>{h.headerSub}</p>
      </div>

      {error && (
        <div className="alert-banner error">
          <AlertTriangle size={16} /> {error}
          <button onClick={() => setError(null)} className="close-btn">
            ×
          </button>
        </div>
      )}

      <div className="period-bar">
        <div className="period-selects">
          <label className="period-label">{h.periodLabel}</label>
          <select value={mes} onChange={(e) => setMes(parseInt(e.target.value, 10))}>
            {h.months.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select value={anio} onChange={(e) => setAnio(parseInt(e.target.value, 10))}>
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button className="icon-btn" onClick={() => fetchAll({ force: true })} title={h.refreshTitle}>
            <RefreshCw size={15} />
          </button>
        </div>
        <div className="period-actions">
          <span className={`record-status ${editId ? "saved" : "new"}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {editId ? (
              <>
                <Check size={13} /> {t("hacienda.recordNumber", { id: editId })}
              </>
            ) : (
              h.newRecord
            )}
          </span>
          <button className="ghost-btn" onClick={() => setShowRecords((s) => !s)}>
            <FileText size={14} /> {h.historyBtn}
            {showRecords ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {showRecords && (
        <RecordsHistoryPanel
          registros={registros}
          editId={editId}
          confirmDel={confirmDel}
          onLoadRecord={(rec) => {
            setMes(parseInt(rec.periodo_mes, 10));
            setAnio(parseInt(rec.periodo_anio, 10));
            setShowRecords(false);
          }}
          onConfirmDelete={setConfirmDel}
          onCancelDelete={() => setConfirmDel(null)}
          onDelete={handleDelete}
        />
      )}

      {loading && (
        <div className="loading-bar">
          <div className="loading-fill" />
        </div>
      )}

      <div className="tab-nav">
        {[
          { id: "resumen", label: h.tabs.resumen, Icon: TrendingUp },
          { id: "gastos", label: h.tabs.gastos, Icon: ShoppingCart },
          { id: "declaracion", label: h.tabs.declaracion, Icon: DollarSign },
        ].map((tab) => {
          const IconComp = tab.Icon;
          return (
            <button key={tab.id} className={`tab-btn ${activeTab === tab.id ? "active" : ""}`} onClick={() => setActiveTab(tab.id)}>
              <IconComp size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "resumen" && <HaciendaResumenTab metricas={metricas} mes={mes} anio={anio} />}

      {activeTab === "gastos" && (
        <HaciendaGastosTab
          form={form}
          mes={mes}
          anio={anio}
          metricas={metricas}
          saving={saving}
          saved={saved}
          editId={editId}
          confirmDel={confirmDel}
          onChange={handleChange}
          onSubmit={handleSave}
          onConfirmDelete={setConfirmDel}
          onCancelDelete={() => setConfirmDel(null)}
          onDelete={handleDelete}
        />
      )}

      {activeTab === "declaracion" && (
        <HaciendaDeclaracionTab metricas={metricas} productos={productos} mes={mes} anio={anio} />
      )}
    </div>
  );
};

export default Hacienda;
