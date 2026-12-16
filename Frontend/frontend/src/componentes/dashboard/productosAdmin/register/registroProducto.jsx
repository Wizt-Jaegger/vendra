import React, { useState, useEffect } from "react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import {
  fetchProductos,
  fetchProveedores,
  invalidateProductos,
} from "../../../../cache";
import "../shared/registroProducto.css";
import { StepBar } from "./StepBar";
import StepIdentificacion from "./StepIdentificacion";
import StepFotoDescripcion from "./StepFotoDescripcion";
import StepClasificacionInventario from "./StepClasificacionInventario";

const BLANK = {
  pasoActual: 1,
  nombre: "",
  descripcion: "",
  cantidad: 0,
  unidad_medida: "",
  foto: null,
  fotoPreview: null,
  categoria: "",
  codigo_barra: "",
  precio_compra: "",
  precio_venta: "",
  marca: "",
  proveedor: "",
};

/**
 * Asistente paso a paso para registrar un nuevo producto o sumar stock a uno existente por código de barras.
 */
export default function RegistroProducto() {
  const { dict, t } = useLanguage();
  const { notify, confirm, prompt } = useFeedback();
  const r = dict.productos.register;
  const [form, setForm] = useState(BLANK);
  const [searching, setSearching] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [searchHit, setSearchHit] = useState(false);
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [prods, provs] = await Promise.all([fetchProductos(), fetchProveedores()]);
        if (!active) return;
        setProductos(prods);
        setProveedores(provs);
      } catch (err) {
        console.error("Error cargando opciones:", err.response?.status, err.response?.data);
      } finally {
        if (active) setLoadingData(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const existingCategorias = [...new Set(productos.map((p) => p.categoria).filter(Boolean))].sort();
  const existingMarcas = [...new Set(productos.map((p) => p.marca).filter(Boolean))].sort();
  const productProvNames = [...new Set(productos.map((p) => p.proveedor?.trim()).filter(Boolean))].sort();

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));
  const handle = (e) => setField(e.target.name, e.target.value);
  const next = () => setForm((f) => ({ ...f, pasoActual: f.pasoActual + 1 }));
  const back = () => setForm((f) => ({ ...f, pasoActual: f.pasoActual - 1 }));

  async function handleBarcode(e) {
    e.preventDefault();
    const code = form.codigo_barra.trim();
    if (searchDone || !code) {
      next();
      return;
    }

    setSearching(true);
    try {
      const freshProductos = await fetchProductos({ force: true });
      setProductos(freshProductos);
      const existing = freshProductos.find((p) => String(p.codigo_barra) === code);

      if (existing) {
        const ok = await confirm({
          message: t("productos.register.existingConfirm", { name: existing.nombre, stock: existing.cantidad }),
        });
        if (ok) {
          const rawQty = await prompt(
            {
              message: t("productos.register.existingPrompt", { name: existing.nombre }),
              inputType: "number",
              defaultValue: "1",
            },
            "1"
          );
          if (rawQty !== null) {
            const qty = parseInt(rawQty, 10);
            if (qty > 0) {
              const payload = { _method: "PUT", ...existing, cantidad: existing.cantidad + qty };
              await axios.post(`${getApiBaseUrl()}/productos/${existing.id}`, payload, {
                headers: { Accept: "application/json" },
              });
              invalidateProductos({ includePaquetes: false });
              setProductos((prev) =>
                prev.map((p) => (p.id === existing.id ? { ...p, cantidad: payload.cantidad } : p))
              );
              notify(t("productos.register.stockUpdated", { total: payload.cantidad }), "success");
            } else {
              notify(r.invalidQty, "warning");
            }
          }
        }
        setForm({ ...BLANK });
        setSearchDone(false);
        setSearchHit(false);
        return;
      }

      const ext = await axios.get(`https://world.openfoodfacts.org/api/v0/product/${code}.json`);
      if (ext.data?.status === 1) {
        const p = ext.data.product;
        setForm((f) => ({
          ...f,
          nombre: p.product_name || "",
          marca: p.brands || "",
          categoria: p.categories ? p.categories.split(",")[0].trim() : "",
        }));
        setSearchHit(true);
      } else {
        setSearchHit(false);
      }
    } catch {
      setSearchHit(false);
    } finally {
      setSearching(false);
      setSearchDone(true);
    }
  }

  function handlePhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify(r.invalidPhotoType, "warning");
      e.target.value = null;
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify(r.photoTooLarge, "warning");
      e.target.value = null;
      return;
    }
    setField("foto", file);
    setField("fotoPreview", URL.createObjectURL(file));
  }

  function validateStep5() {
    if (!form.categoria.trim() || !form.marca.trim() || !form.proveedor.trim()) {
      notify(r.missingClassification, "warning");
      return;
    }
    next();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.unidad_medida) {
      notify(r.missingUnit, "warning");
      return;
    }
    if (!form.precio_compra || !form.precio_venta) {
      notify(r.missingPrices, "warning");
      return;
    }

    const fd = new FormData();
    const skip = new Set(["pasoActual", "foto", "fotoPreview"]);
    Object.entries(form).forEach(([k, v]) => {
      if (skip.has(k) || (k === "codigo_barra" && !v) || v === null || v === undefined) return;
      fd.append(k, v);
    });
    if (form.foto instanceof File) fd.append("foto", form.foto);

    try {
      await axios.post(`${getApiBaseUrl()}/productos`, fd, {
        headers: { "Content-Type": "multipart/form-data", Accept: "application/json" },
      });
      invalidateProductos({ includePaquetes: false });
      fetchProductos({ force: true }).then(setProductos).catch(() => {});
      notify(r.saveSuccess, "success");
      setForm(BLANK);
      setSearchDone(false);
      setSearchHit(false);
    } catch (err) {
      console.error("Error al guardar producto:", err.response?.status, err.response?.data);
      if (err.response?.status === 422) {
        const errors = err.response.data?.errors;
        notify(errors ? Object.values(errors).flat().join("\n") : dict.common.validationError, "error");
      } else {
        notify(r.saveError, "error");
      }
    }
  }

  return (
    <div className="registro-producto-wrapper">
      <div className="rp-card">
        <div className="rp-card-header">
          <StepBar current={form.pasoActual} />
        </div>
        <div className="rp-card-body">
          {form.pasoActual <= 2 && (
            <StepIdentificacion
              pasoActual={form.pasoActual}
              codigoBarra={form.codigo_barra}
              nombre={form.nombre}
              searching={searching}
              searchDone={searchDone}
              searchHit={searchHit}
              onBarcodeChange={(e) => {
                setSearchDone(false);
                setSearchHit(false);
                handle(e);
              }}
              onNombreChange={handle}
              onSubmitBarcode={handleBarcode}
              onNext={next}
              onBack={back}
            />
          )}
          {(form.pasoActual === 3 || form.pasoActual === 4) && (
            <StepFotoDescripcion
              pasoActual={form.pasoActual}
              fotoPreview={form.fotoPreview}
              descripcion={form.descripcion}
              onPhotoChange={handlePhoto}
              onRemovePhoto={() => {
                setField("foto", null);
                setField("fotoPreview", null);
              }}
              onDescripcionChange={handle}
              onNext={next}
              onBack={back}
            />
          )}
          {form.pasoActual >= 5 && (
            <StepClasificacionInventario
              pasoActual={form.pasoActual}
              form={form}
              loadingData={loadingData}
              existingCategorias={existingCategorias}
              existingMarcas={existingMarcas}
              proveedores={proveedores}
              productProvNames={productProvNames}
              onFieldChange={setField}
              onInputChange={handle}
              onValidateStep5={validateStep5}
              onSubmit={handleSubmit}
              onBack={back}
            />
          )}
        </div>
      </div>
    </div>
  );
}
