import React from "react";
import { ImageIcon, FileText, Info, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Pasos 3 y 4 del asistente: carga de fotografía opcional y descripción del producto.
 */
function StepFotoDescripcion({
  pasoActual,
  fotoPreview,
  descripcion,
  onPhotoChange,
  onRemovePhoto,
  onDescripcionChange,
  onNext,
  onBack,
}) {
  const { dict } = useLanguage();
  const r = dict.productos.register;
  const cm = dict.common;

  if (pasoActual === 3) {
    return (
      <div className="rp-step-body">
        <div className="rp-step-hero">
          <ImageIcon size={32} className="rp-step-hero-icon" />
          <h2 className="rp-step-title">{r.step3Title}</h2>
          <p className="rp-step-sub">{r.step3Sub}</p>
        </div>

        <div className="rp-photo-spec">
          <div className="rp-photo-spec-row">
            <Info size={12} />
            <span>
              {r.specFormats} <strong>{r.specFormatsVal}</strong>
            </span>
          </div>
          <div className="rp-photo-spec-row">
            <Info size={12} />
            <span>
              {r.specMaxSize} <strong>{r.specMaxSizeVal}</strong>
            </span>
          </div>
          <div className="rp-photo-spec-row">
            <Info size={12} />
            <span>
              {r.specRecommended} <strong>{r.specRecommendedVal}</strong>
            </span>
          </div>
        </div>

        {fotoPreview ? (
          <div className="rp-photo-preview">
            <img src={fotoPreview} alt={r.photoPreviewAlt} />
            <button type="button" className="rp-photo-remove" onClick={onRemovePhoto}>
              <X size={13} /> {r.removeImage}
            </button>
          </div>
        ) : (
          <label className="rp-photo-drop">
            <ImageIcon size={28} className="rp-photo-drop-icon" />
            <span>{r.selectImage}</span>
            <span className="rp-photo-drop-sub">{r.selectImageSub}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPhotoChange}
              hidden
            />
          </label>
        )}

        <div className="rp-step-actions">
          <button type="button" className="rp-btn rp-btn-outline" onClick={onBack}>
            <ChevronLeft size={14} /> {cm.back}
          </button>
          <button type="button" className="rp-btn rp-btn-primary" onClick={onNext}>
            {fotoPreview ? (
              <>
                {cm.continue} <ChevronRight size={14} />
              </>
            ) : (
              <>
                {cm.skip} <ChevronRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rp-step-body">
      <div className="rp-step-hero">
        <FileText size={32} className="rp-step-hero-icon" />
        <h2 className="rp-step-title">{r.step4Title}</h2>
        <p className="rp-step-sub">{r.step4Sub}</p>
      </div>
      <textarea
        className="rp-textarea"
        name="descripcion"
        value={descripcion}
        onChange={onDescripcionChange}
        placeholder={r.step4Placeholder}
      />
      <div className="rp-step-actions">
        <button type="button" className="rp-btn rp-btn-outline" onClick={onBack}>
          <ChevronLeft size={14} /> {cm.back}
        </button>
        <button type="button" className="rp-btn rp-btn-primary" onClick={onNext}>
          {cm.continue} <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default StepFotoDescripcion;
