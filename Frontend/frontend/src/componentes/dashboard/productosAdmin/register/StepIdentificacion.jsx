import React from "react";
import {
  Barcode, Package, Hash, ChevronRight, ChevronLeft,
  Search, Loader2, CheckCircle2, AlertCircle,
} from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Pasos 1 y 2 del asistente: lectura/búsqueda de código de barras y nombre del producto.
 */
function StepIdentificacion({
  pasoActual,
  codigoBarra,
  nombre,
  searching,
  searchDone,
  searchHit,
  onBarcodeChange,
  onNombreChange,
  onSubmitBarcode,
  onNext,
  onBack,
}) {
  const { dict } = useLanguage();
  const r = dict.productos.register;
  const cm = dict.common;

  if (pasoActual === 1) {
    return (
      <form onSubmit={onSubmitBarcode} className="rp-step-body">
        <div className="rp-step-hero">
          <Barcode size={32} className="rp-step-hero-icon" />
          <h2 className="rp-step-title">{r.step1Title}</h2>
          <p className="rp-step-sub">{r.step1Sub}</p>
        </div>

        <div className="rp-field-wrap rp-field-barcode-wrap">
          <Hash size={16} className="rp-field-prefix-icon" />
          <input
            autoFocus
            type="text"
            className="rp-field rp-field-barcode"
            name="codigo_barra"
            value={codigoBarra}
            onChange={onBarcodeChange}
            placeholder={r.step1Placeholder}
            disabled={searching}
          />
        </div>

        {searchDone && searchHit && (
          <div className="rp-alert rp-alert-success">
            <CheckCircle2 size={15} />
            <div>
              <strong>{r.foundTitle}</strong> — {r.foundDetail}
            </div>
          </div>
        )}
        {searchDone && !searchHit && (
          <div className="rp-alert rp-alert-warning">
            <AlertCircle size={15} />
            <div>
              <strong>{r.notFoundTitle}</strong> — {r.notFoundDetail}
            </div>
          </div>
        )}

        <div className="rp-step-actions rp-step-actions-single">
          <button type="submit" className="rp-btn rp-btn-primary" disabled={searching}>
            {searching ? (
              <>
                <Loader2 size={14} className="rp-spin" /> {r.verifying}
              </>
            ) : searchDone || !codigoBarra.trim() ? (
              <>
                <ChevronRight size={14} /> {cm.continue}
              </>
            ) : (
              <>
                <Search size={14} /> {r.searchBtn}
              </>
            )}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="rp-step-body">
      <div className="rp-step-hero">
        <Package size={32} className="rp-step-hero-icon" />
        <h2 className="rp-step-title">{r.step2Title}</h2>
        <p className="rp-step-sub">{r.step2Sub}</p>
      </div>
      <input
        autoFocus
        type="text"
        className="rp-field"
        name="nombre"
        value={nombre}
        onChange={onNombreChange}
        placeholder={r.step2Placeholder}
      />
      <div className="rp-step-actions">
        <button type="button" className="rp-btn rp-btn-outline" onClick={onBack}>
          <ChevronLeft size={14} /> {cm.back}
        </button>
        <button
          type="button"
          className="rp-btn rp-btn-primary"
          onClick={onNext}
          disabled={!nombre.trim()}
        >
          {cm.continue} <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default StepIdentificacion;
