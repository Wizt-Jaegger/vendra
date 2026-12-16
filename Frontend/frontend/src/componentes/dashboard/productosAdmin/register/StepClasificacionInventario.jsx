import React from "react";
import {
  Tag, Building2, DollarSign, Ruler, ShoppingCart,
  ChevronLeft, ChevronRight, Loader2,
} from "lucide-react";
import ComboSelect from "./ComboSelect";
import ProveedorComboSelect from "./ProveedorComboSelect";
import { QuantityStepper } from "./StepBar";
import { useLanguage } from "../../../../LanguageContext";

const UNIT_KEYS = ["Pza", "Caja", "Paquete", "Kg", "Gr", "Lts", "Ml", "Mts"];

/**
 * Pasos 5 y 6 del asistente: clasificación (categoría, marca, proveedor) e inventario/precios.
 */
function StepClasificacionInventario({
  pasoActual,
  form,
  loadingData,
  existingCategorias,
  existingMarcas,
  proveedores,
  productProvNames,
  onFieldChange,
  onInputChange,
  onValidateStep5,
  onSubmit,
  onBack,
}) {
  const { dict } = useLanguage();
  const r = dict.productos.register;
  const cm = dict.common;

  if (pasoActual === 5) {
    return (
      <div className="rp-step-body">
        <div className="rp-step-hero">
          <Tag size={32} className="rp-step-hero-icon" />
          <h2 className="rp-step-title">{r.step5Title}</h2>
          <p className="rp-step-sub">{r.step5Sub}</p>
        </div>

        {loadingData && (
          <div className="rp-loading-hint">
            <Loader2 size={13} className="rp-spin" /> {r.loadingOptions}
          </div>
        )}

        <div className="rp-fields-grid">
          <div className="rp-field-group">
            <label className="rp-label">
              {r.categoryLabel} <span className="rp-required">*</span>
            </label>
            <ComboSelect
              value={form.categoria}
              onChange={(val) => onFieldChange("categoria", val)}
              options={existingCategorias}
              placeholder={r.selectOrType}
              icon={Tag}
            />
          </div>

          <div className="rp-field-group">
            <label className="rp-label">
              {r.brandLabel} <span className="rp-required">*</span>
            </label>
            <ComboSelect
              value={form.marca}
              onChange={(val) => onFieldChange("marca", val)}
              options={existingMarcas}
              placeholder={r.selectOrType}
              icon={Building2}
            />
          </div>

          <div className="rp-field-group rp-field-group-full">
            <label className="rp-label">
              {r.supplierLabel} <span className="rp-required">*</span>
              <span className="rp-label-hint">{r.supplierHint}</span>
            </label>
            <ProveedorComboSelect
              value={form.proveedor}
              onChange={(val) => onFieldChange("proveedor", val)}
              proveedores={proveedores}
              productNames={productProvNames}
            />
          </div>
        </div>

        <div className="rp-step-actions">
          <button type="button" className="rp-btn rp-btn-outline" onClick={onBack}>
            <ChevronLeft size={14} /> {cm.back}
          </button>
          <button type="button" className="rp-btn rp-btn-primary" onClick={onValidateStep5}>
            {cm.continue} <ChevronRight size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rp-step-body">
      <div className="rp-step-hero">
        <DollarSign size={32} className="rp-step-hero-icon" />
        <h2 className="rp-step-title">{r.step6Title}</h2>
        <p className="rp-step-sub">{r.step6Sub}</p>
      </div>

      <div className="rp-fields-grid">
        <div className="rp-field-group">
          <label className="rp-label">{r.initialQty}</label>
          <QuantityStepper value={form.cantidad} onChange={(val) => onFieldChange("cantidad", val)} />
        </div>

        <div className="rp-field-group">
          <label className="rp-label">
            {r.measureUnit} <span className="rp-required">*</span>
          </label>
          <div className="rp-field-wrap">
            <Ruler size={15} className="rp-field-prefix-icon" />
            <select
              className="rp-field rp-field-select rp-field-padded"
              name="unidad_medida"
              value={form.unidad_medida}
              onChange={onInputChange}
            >
              <option value="">{r.selectUnitPlaceholder}</option>
              {UNIT_KEYS.map((u) => (
                <option key={u} value={u}>
                  {cm.units[u]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rp-field-group">
          <label className="rp-label">
            {r.purchasePrice} <span className="rp-required">*</span>
          </label>
          <div className="rp-field-wrap">
            <span className="rp-field-prefix-text">$</span>
            <input
              type="number"
              step="0.01"
              className="rp-field rp-field-padded"
              name="precio_compra"
              value={form.precio_compra}
              onChange={onInputChange}
              placeholder="0.00"
              required
            />
          </div>
        </div>

        <div className="rp-field-group">
          <label className="rp-label">
            {r.salePrice} <span className="rp-required">*</span>
          </label>
          <div className="rp-field-wrap">
            <span className="rp-field-prefix-text">$</span>
            <input
              type="number"
              step="0.01"
              className="rp-field rp-field-padded"
              name="precio_venta"
              value={form.precio_venta}
              onChange={onInputChange}
              placeholder="0.00"
              required
            />
          </div>
        </div>
      </div>

      <div className="rp-step-actions">
        <button type="button" className="rp-btn rp-btn-outline" onClick={onBack}>
          <ChevronLeft size={14} /> {cm.back}
        </button>
        <button type="submit" className="rp-btn rp-btn-save">
          <ShoppingCart size={14} /> {r.saveProduct}
        </button>
      </div>
    </form>
  );
}

export default StepClasificacionInventario;
