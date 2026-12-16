import React, { useEffect, useRef, useState } from "react";
import {
  Building2,
  Coins,
  Image as ImageIcon,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Server,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { useBranding } from "../../../../context/brandingStore";
import { useFeedback } from "../../../../context/feedbackStore";
import { useLanguage } from "../../../../LanguageContext";
import {
  applyThemeToDocument,
  BRAND_COLOR_SWATCHES,
  DEFAULT_ACCENT_COLOR,
  THEME_PRESETS,
} from "../../../../theme/presets";
import { getDefaultAppLogoUrl, handleImageFallback } from "../../../../utils/assets";
import "../styles/branding.css";

const CURRENCY_OPTIONS = [
  { code: "MXN", symbol: "$", locale: "es-MX", decimals: 2, label: "MXN ($) — Peso Mexicano" },
  { code: "USD", symbol: "$", locale: "en-US", decimals: 2, label: "USD ($) — US Dollar" },
  { code: "EUR", symbol: "€", locale: "es-ES", decimals: 2, label: "EUR (€) — Euro" },
  { code: "COP", symbol: "$", locale: "es-CO", decimals: 0, label: "COP ($) — Peso Colombiano" },
  { code: "ARS", symbol: "$", locale: "es-AR", decimals: 2, label: "ARS ($) — Peso Argentino" },
  { code: "CLP", symbol: "$", locale: "es-CL", decimals: 0, label: "CLP ($) — Peso Chileno" },
  { code: "PEN", symbol: "S/", locale: "es-PE", decimals: 2, label: "PEN (S/) — Sol Peruano" },
  { code: "GBP", symbol: "£", locale: "en-GB", decimals: 2, label: "GBP (£) — British Pound" },
];

/**
 * Panel CRUD de configuración de marca blanca: identidad, nombre de servidor LAN,
 * logotipos, tema claro/oscuro, paletas, colores de acento, moneda y datos de recibos.
 *
 * @returns {JSX.Element}
 */
const BrandingManager = () => {
  const { dict, lang } = useLanguage();
  const { confirm, notify } = useFeedback();
  const {
    branding,
    updateBranding,
    uploadBrandingAsset,
    deleteBrandingAsset,
    resetBranding,
    getAssetUrl,
  } = useBranding();

  const b = dict.branding;
  const f = b.fields;

  const [form, setForm] = useState(branding);
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [status, setStatus] = useState({ type: "", text: "" });

  const logoInputRef = useRef(null);
  const iconInputRef = useRef(null);

  useEffect(() => {
    setForm(branding);
  }, [branding]);

  useEffect(() => {
    applyThemeToDocument({
      mode: form.theme_mode || "dark",
      preset: form.theme_preset || "dracula",
      accentColor: form.accent_color || DEFAULT_ACCENT_COLOR,
      secondaryColor: form.accent_color || DEFAULT_ACCENT_COLOR,
    });
  }, [form.theme_mode, form.theme_preset, form.accent_color]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAccentChange = (hex) => {
    setForm((prev) => ({
      ...prev,
      accent_color: hex,
      secondary_color: hex,
    }));
  };

  const handleSelectPreset = (presetId) => {
    const preset = THEME_PRESETS[presetId];
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      theme_preset: presetId,
    }));
  };

  const handleApplyPresetAccents = () => {
    const preset = THEME_PRESETS[form.theme_preset] || THEME_PRESETS.dracula;
    setForm((prev) => ({
      ...prev,
      accent_color: preset.defaultAccent,
      secondary_color: preset.defaultAccent,
    }));
  };

  const handleCurrencyPreset = (code) => {
    const found = CURRENCY_OPTIONS.find((opt) => opt.code === code);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      currency_code: found.code,
      currency_symbol: found.symbol,
      currency_locale: found.locale,
      currency_decimals: found.decimals,
    }));
  };

  const previewCurrency = (amount) => {
    const decimals = Math.min(4, Math.max(0, Number(form.currency_decimals) || 0));
    try {
      const num = new Intl.NumberFormat(form.currency_locale || "es-MX", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(amount);
      return `${form.currency_symbol || "$"}${num}`;
    } catch {
      return `${form.currency_symbol || "$"}${amount.toFixed(decimals)}`;
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: "", text: "" });

    try {
      await updateBranding({
        server_name: form.server_name,
        store_name: form.store_name,
        short_name: form.short_name,
        tagline: form.tagline,
        theme_mode: form.theme_mode,
        theme_preset: form.theme_preset,
        accent_color: form.accent_color,
        secondary_color: form.accent_color,
        currency_code: form.currency_code,
        currency_symbol: form.currency_symbol,
        currency_locale: form.currency_locale,
        currency_decimals: Number(form.currency_decimals),
        legal_name: form.legal_name,
        owner_name: form.owner_name,
        tax_regime: form.tax_regime,
        tax_id: form.tax_id,
        address_line1: form.address_line1,
        address_line2: form.address_line2,
        phone: form.phone,
        email: form.email,
        receipt_header: form.receipt_header,
        receipt_footer: form.receipt_footer,
      });
      setStatus({ type: "success", text: b.savedSuccess });
    } catch (err) {
      const msg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(" ")
        : err.response?.data?.error || b.saveError;
      setStatus({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleAssetUpload = async (slot, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingSlot(slot);
    setStatus({ type: "", text: "" });
    try {
      await uploadBrandingAsset(slot, file);
      setStatus({ type: "success", text: b.uploadSuccess });
    } catch (err) {
      setStatus({
        type: "error",
        text: err.response?.data?.error || b.uploadError,
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleAssetDelete = async (slot) => {
    setUploadingSlot(slot);
    setStatus({ type: "", text: "" });
    try {
      await deleteBrandingAsset(slot);
      setStatus({ type: "success", text: b.removeSuccess });
    } catch (err) {
      setStatus({
        type: "error",
        text: err.response?.data?.error || b.uploadError,
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleReset = async () => {
    const confirmed = await confirm({ message: b.resetConfirm, destructive: true });
    if (!confirmed) return;
    setSaving(true);
    setStatus({ type: "", text: "" });
    try {
      await resetBranding();
      setStatus({ type: "success", text: b.resetSuccess });
      notify(b.resetSuccess, "success");
    } catch (err) {
      setStatus({
        type: "error",
        text: err.response?.data?.error || b.saveError,
      });
    } finally {
      setSaving(false);
    }
  };

  const logoUrl = getAssetUrl(branding.logo_path);
  const iconUrl = getAssetUrl(branding.icon_path);
  const defaultAppLogo = getDefaultAppLogoUrl();

  return (
    <div className="branding-container">
      <div className="branding-header">
        <div>
          <h1 className="branding-title">{b.pageTitle}</h1>
          <p className="branding-subtitle">{b.pageSubtitle}</p>
        </div>

        <div className="branding-header-actions">
          <button
            type="button"
            className="branding-btn-secondary"
            onClick={handleReset}
            disabled={saving}
          >
            <RotateCcw size={16} />
            <span>{b.resetBtn}</span>
          </button>
          <button
            type="submit"
            form="branding-settings-form"
            className="branding-btn-primary"
            disabled={saving}
          >
            <Save size={16} />
            <span>{saving ? b.savingBtn : b.saveBtn}</span>
          </button>
        </div>
      </div>

      {status.text && (
        <div className={`branding-status ${status.type}`}>{status.text}</div>
      )}

      <form id="branding-settings-form" onSubmit={handleSave} className="branding-grid">
        {/* Identidad y Servidor */}
        <section className="branding-card">
          <div className="branding-card-header">
            <Server size={18} />
            <h2>{b.sections.identity}</h2>
          </div>

          <div className="branding-form-grid">
            <div className="branding-field">
              <label>{f.storeName}</label>
              <input
                type="text"
                value={form.store_name || ""}
                onChange={(e) => handleFieldChange("store_name", e.target.value)}
                required
              />
            </div>

            <div className="branding-field">
              <label>{f.shortName}</label>
              <input
                type="text"
                value={form.short_name || ""}
                onChange={(e) => handleFieldChange("short_name", e.target.value)}
                required
              />
            </div>

            <div className="branding-field branding-span-2">
              <label>{f.tagline}</label>
              <input
                type="text"
                value={form.tagline || ""}
                onChange={(e) => handleFieldChange("tagline", e.target.value)}
              />
            </div>

            <div className="branding-field branding-span-2">
              <label>{f.serverName}</label>
              <input
                type="text"
                value={form.server_name || ""}
                onChange={(e) => handleFieldChange("server_name", e.target.value)}
                required
              />
              <small className="branding-help">{f.serverNameHelp}</small>
            </div>
          </div>
        </section>

        {/* Logotipo e ícono */}
        <section className="branding-card">
          <div className="branding-card-header">
            <ImageIcon size={18} />
            <h2>{b.sections.logos}</h2>
          </div>

          <div className="branding-assets-row">
            <div className="branding-asset-box">
              <span className="branding-asset-label">{f.primaryLogo}</span>
              <div className="branding-asset-preview">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo" onError={(e) => handleImageFallback(e, defaultAppLogo)} />
                ) : (
                  <div className="branding-asset-empty">
                    <img src={defaultAppLogo} alt="App Logo" className="branding-default-logo-thumb" />
                    <span>{f.noImage}</span>
                  </div>
                )}
              </div>
              <div className="branding-asset-actions">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  hidden
                  onChange={(e) => handleAssetUpload("logo", e)}
                />
                <button
                  type="button"
                  className="branding-btn-secondary"
                  disabled={uploadingSlot === "logo"}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>{f.uploadBtn}</span>
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    className="branding-btn-danger"
                    disabled={uploadingSlot === "logo"}
                    onClick={() => handleAssetDelete("logo")}
                  >
                    <Trash2 size={15} />
                    <span>{f.removeBtn}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="branding-asset-box">
              <span className="branding-asset-label">{f.compactIcon}</span>
              <div className="branding-asset-preview compact">
                {iconUrl ? (
                  <img src={iconUrl} alt="Icon" onError={(e) => handleImageFallback(e, defaultAppLogo)} />
                ) : (
                  <div className="branding-asset-empty">
                    <img src={defaultAppLogo} alt="App Icon" className="branding-default-logo-thumb compact" />
                    <span>{f.noImage}</span>
                  </div>
                )}
              </div>
              <div className="branding-asset-actions">
                <input
                  ref={iconInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
                  hidden
                  onChange={(e) => handleAssetUpload("icon", e)}
                />
                <button
                  type="button"
                  className="branding-btn-secondary"
                  disabled={uploadingSlot === "icon"}
                  onClick={() => iconInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>{f.uploadBtn}</span>
                </button>
                {iconUrl && (
                  <button
                    type="button"
                    className="branding-btn-danger"
                    disabled={uploadingSlot === "icon"}
                    onClick={() => handleAssetDelete("icon")}
                  >
                    <Trash2 size={15} />
                    <span>{f.removeBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Tema y Colores */}
        <section className="branding-card">
          <div className="branding-card-header">
            <Palette size={18} />
            <h2>{b.sections.theme}</h2>
          </div>

          <div className="branding-field">
            <label>{f.themeMode}</label>
            <div className="branding-mode-group">
              <button
                type="button"
                className={`branding-mode-btn ${form.theme_mode === "dark" ? "active" : ""}`}
                onClick={() => handleFieldChange("theme_mode", "dark")}
              >
                <Moon size={16} />
                <span>{f.modeDark}</span>
              </button>
              <button
                type="button"
                className={`branding-mode-btn ${form.theme_mode === "light" ? "active" : ""}`}
                onClick={() => handleFieldChange("theme_mode", "light")}
              >
                <Sun size={16} />
                <span>{f.modeLight}</span>
              </button>
            </div>
          </div>

          <div className="branding-field">
            <label>{f.themePreset}</label>
            <div className="branding-presets-grid">
              {Object.values(THEME_PRESETS).map((preset) => {
                const surface = preset[form.theme_mode === "light" ? "light" : "dark"];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`branding-preset-item ${form.theme_preset === preset.id ? "active" : ""}`}
                    onClick={() => handleSelectPreset(preset.id)}
                  >
                    <span className="branding-swatch-row">
                      <span className="branding-swatch" style={{ background: surface.bgApp }} />
                      <span className="branding-swatch" style={{ background: surface.bgSurface }} />
                      <span className="branding-swatch" style={{ background: preset.defaultAccent }} />
                    </span>
                    <span className="branding-preset-name">
                      {b.presets[preset.id] || preset.id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="branding-field">
            <label>{f.accentColor}</label>
            <div className="branding-quick-swatches" role="group" aria-label={f.quickColors}>
              {BRAND_COLOR_SWATCHES.map((swatch) => {
                const isSelected =
                  (form.accent_color || DEFAULT_ACCENT_COLOR).toLowerCase() ===
                  swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    className={`branding-color-chip ${isSelected ? "active" : ""}`}
                    onClick={() => handleAccentChange(swatch.hex)}
                    title={lang === "en" ? swatch.labelEn : swatch.labelEs}
                    aria-label={lang === "en" ? swatch.labelEn : swatch.labelEs}
                  >
                    <span className="branding-color-chip-dot" style={{ background: swatch.hex }} />
                  </button>
                );
              })}
            </div>
            <div className="branding-color-input">
              <input
                type="color"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(form.accent_color || "")
                    ? form.accent_color
                    : DEFAULT_ACCENT_COLOR
                }
                onChange={(e) => handleAccentChange(e.target.value)}
              />
              <input
                type="text"
                value={form.accent_color || ""}
                onChange={(e) => handleAccentChange(e.target.value)}
                maxLength={7}
              />
            </div>
            <small className="branding-help">{f.accentColorHelp}</small>
          </div>

          <button
            type="button"
            className="branding-link-btn"
            onClick={handleApplyPresetAccents}
          >
            {f.applyPresetColors}
          </button>
        </section>

        {/* Moneda */}
        <section className="branding-card">
          <div className="branding-card-header">
            <Coins size={18} />
            <h2>{b.sections.currency}</h2>
          </div>

          <div className="branding-form-grid">
            <div className="branding-field branding-span-2">
              <label>{f.currencyPreset}</label>
              <select
                value={
                  CURRENCY_OPTIONS.some((c) => c.code === form.currency_code)
                    ? form.currency_code
                    : ""
                }
                onChange={(e) => handleCurrencyPreset(e.target.value)}
              >
                <option value="">--</option>
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="branding-field">
              <label>{f.currencyCode}</label>
              <input
                type="text"
                value={form.currency_code || ""}
                onChange={(e) => handleFieldChange("currency_code", e.target.value.toUpperCase())}
                maxLength={5}
                required
              />
            </div>

            <div className="branding-field">
              <label>{f.currencySymbol}</label>
              <input
                type="text"
                value={form.currency_symbol || ""}
                onChange={(e) => handleFieldChange("currency_symbol", e.target.value)}
                maxLength={6}
                required
              />
            </div>

            <div className="branding-field">
              <label>{f.currencyLocale}</label>
              <input
                type="text"
                value={form.currency_locale || ""}
                onChange={(e) => handleFieldChange("currency_locale", e.target.value)}
                maxLength={15}
                required
              />
            </div>

            <div className="branding-field">
              <label>{f.currencyDecimals}</label>
              <input
                type="number"
                min={0}
                max={4}
                value={form.currency_decimals ?? 2}
                onChange={(e) => handleFieldChange("currency_decimals", e.target.value)}
              />
            </div>
          </div>

          <div className="branding-currency-preview">
            <span>{f.currencyPreview}:</span>
            <strong>{previewCurrency(1234.56)}</strong>
          </div>
        </section>

        {/* Datos fiscales y recibos */}
        <section className="branding-card branding-span-full">
          <div className="branding-card-header">
            <Building2 size={18} />
            <h2>{b.sections.business}</h2>
          </div>

          <div className="branding-form-grid three-cols">
            <div className="branding-field">
              <label>{f.legalName}</label>
              <input
                type="text"
                value={form.legal_name || ""}
                onChange={(e) => handleFieldChange("legal_name", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.ownerName}</label>
              <input
                type="text"
                value={form.owner_name || ""}
                onChange={(e) => handleFieldChange("owner_name", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.taxId}</label>
              <input
                type="text"
                value={form.tax_id || ""}
                onChange={(e) => handleFieldChange("tax_id", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.taxRegime}</label>
              <input
                type="text"
                value={form.tax_regime || ""}
                onChange={(e) => handleFieldChange("tax_regime", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.phone}</label>
              <input
                type="text"
                value={form.phone || ""}
                onChange={(e) => handleFieldChange("phone", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.email}</label>
              <input
                type="email"
                value={form.email || ""}
                onChange={(e) => handleFieldChange("email", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.addressLine1}</label>
              <input
                type="text"
                value={form.address_line1 || ""}
                onChange={(e) => handleFieldChange("address_line1", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.addressLine2}</label>
              <input
                type="text"
                value={form.address_line2 || ""}
                onChange={(e) => handleFieldChange("address_line2", e.target.value)}
              />
            </div>

            <div className="branding-field">
              <label>{f.receiptHeader}</label>
              <input
                type="text"
                value={form.receipt_header || ""}
                onChange={(e) => handleFieldChange("receipt_header", e.target.value)}
              />
            </div>

            <div className="branding-field branding-span-3">
              <label>{f.receiptFooter}</label>
              <input
                type="text"
                value={form.receipt_footer || ""}
                onChange={(e) => handleFieldChange("receipt_footer", e.target.value)}
              />
            </div>
          </div>
        </section>
      </form>
    </div>
  );
};

export default BrandingManager;
