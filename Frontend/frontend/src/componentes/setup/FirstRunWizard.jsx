import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  Database,
  HardDrive,
  Laptop,
  Monitor,
  Moon,
  Server,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { clearApiCache } from "../../cache";
import { getApiUrl } from "../../config";
import { APP_IDENTITY } from "../../config/appIdentity";
import { useBranding } from "../../context/brandingStore";
import { useDesktop } from "../../context/desktopStore";
import { useLanguage } from "../../LanguageContext";
import {
  applyThemeToDocument,
  BRAND_COLOR_SWATCHES,
  DEFAULT_ACCENT_COLOR,
} from "../../theme/presets";
import { getDefaultAppLogoUrl } from "../../utils/assets";
import "./firstRunWizard.css";

const QUICK_CURRENCIES = [
  { code: "MXN", symbol: "$", locale: "es-MX", decimals: 2, label: "MXN ($)" },
  { code: "USD", symbol: "$", locale: "en-US", decimals: 2, label: "USD ($)" },
  { code: "EUR", symbol: "€", locale: "es-ES", decimals: 2, label: "EUR (€)" },
  { code: "COP", symbol: "$", locale: "es-CO", decimals: 0, label: "COP ($)" },
  { code: "ARS", symbol: "$", locale: "es-AR", decimals: 2, label: "ARS ($)" },
  { code: "PEN", symbol: "S/", locale: "es-PE", decimals: 2, label: "PEN (S/)" },
];

/**
 * Normaliza el nombre del sistema para previsualizar el nombre único de base de datos SQLite.
 *
 * @param {string} raw - Nombre del sistema escrito por el usuario.
 * @returns {string}
 */
function previewDbFilename(raw) {
  const slug = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "tienda";
  return `vendra_${slug}_<id>.sqlite`;
}

/**
 * Asistente de configuración inicial para primer arranque (Standalone / Servidor LAN)
 * y gestión de múltiples instancias aisladas en una misma computadora.
 *
 * @returns {JSX.Element}
 */
const FirstRunWizard = () => {
  const navigate = useNavigate();
  const { dict, lang, toggleLanguage } = useLanguage();
  const { isDark, toggleThemeMode, refreshBranding } = useBranding();
  const {
    isElectron,
    serverInfo,
    instances,
    createAndStartInstance,
    selectInstance,
    enterClientMode,
  } = useDesktop();

  const s = dict.setup;
  const h = dict.layout.header;

  const initialMode =
    serverInfo?.mode === "server" || serverInfo?.mode === "standalone"
      ? serverInfo.mode
      : "standalone";
  const modePinned = Boolean(serverInfo?.modePinned);

  const [selectedMode, setSelectedMode] = useState(initialMode);
  const [systemName, setSystemName] = useState("");
  const [serverName, setServerName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminConfirm, setAdminConfirm] = useState("");
  const [currencyCode, setCurrencyCode] = useState("MXN");
  const [themeMode, setThemeMode] = useState(isDark ? "dark" : "light");
  const [accentColor, setAccentColor] = useState(DEFAULT_ACCENT_COLOR);

  const [submitting, setSubmitting] = useState(false);
  const [openingId, setOpeningId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    applyThemeToDocument({
      mode: themeMode,
      preset: "dracula",
      accentColor,
      secondaryColor: accentColor,
    });
  }, [themeMode, accentColor]);

  const dbPreview = useMemo(() => previewDbFilename(systemName), [systemName]);

  const handleOpenExisting = async (instanceId) => {
    setOpeningId(instanceId);
    setError("");
    try {
      await selectInstance(instanceId);
    } catch (err) {
      setError(err?.message || s.genericError);
      setOpeningId("");
    }
  };

  const handleSwitchToClient = async () => {
    setError("");
    try {
      await enterClientMode();
    } catch (err) {
      setError(err?.message || s.genericError);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (adminPassword !== adminConfirm) {
      setError(s.passwordMismatch);
      return;
    }

    const currency =
      QUICK_CURRENCIES.find((c) => c.code === currencyCode) || QUICK_CURRENCIES[0];

    setSubmitting(true);
    try {
      if (isElectron) {
        await createAndStartInstance({
          mode: selectedMode === "server" ? "server" : "standalone",
          systemName: systemName.trim(),
          serverName:
            selectedMode === "server"
              ? (serverName.trim() || systemName.trim())
              : systemName.trim(),
          adminName: adminName.trim(),
          adminEmail: adminEmail.trim(),
          adminPassword,
          adminPasswordConfirmation: adminConfirm,
          currencyCode: currency.code,
          currencySymbol: currency.symbol,
          currencyLocale: currency.locale,
          currencyDecimals: currency.decimals,
          themeMode,
          themePreset: "dracula",
          accentColor,
        });
      } else {
        const res = await axios.post(`${getApiUrl()}/api/setup/initial-admin`, {
          name: adminName.trim(),
          email: adminEmail.trim(),
          password: adminPassword,
          password_confirmation: adminConfirm,
          imagen: "user-icon-1.png",
          store_name: systemName.trim(),
          short_name: systemName.trim().slice(0, 60),
          server_name: serverName.trim() || systemName.trim(),
          theme_mode: themeMode,
          theme_preset: "dracula",
          accent_color: accentColor,
          secondary_color: accentColor,
          currency_code: currency.code,
          currency_symbol: currency.symbol,
          currency_locale: currency.locale,
          currency_decimals: currency.decimals,
        });

        clearApiCache();
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("user", JSON.stringify(res.data.user));
        await refreshBranding();
        navigate("/reportes", { replace: true });
      }
    } catch (err) {
      const apiErr = err?.response?.data;
      const msg = apiErr?.errors
        ? Object.values(apiErr.errors).flat().join(" ")
        : apiErr?.error || err?.message || s.genericError;
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="wizard-page">
      <header className="wizard-topbar">
        <div className="wizard-brand">
          <img
            src={getDefaultAppLogoUrl()}
            alt={APP_IDENTITY.suiteName}
            className="wizard-brand-logo"
          />
          <span className="wizard-brand-name">{APP_IDENTITY.suiteName}</span>
        </div>

        <div className="wizard-topbar-actions">
          <button
            type="button"
            className="wizard-utility-btn"
            onClick={toggleThemeMode}
            title={isDark ? h.themeToLight : h.themeToDark}
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="wizard-utility-btn"
            onClick={toggleLanguage}
            title={h.toggleTitle}
          >
            {h.toggleLabel}
          </button>
        </div>
      </header>

      <main className="wizard-main">
        <div className="wizard-header">
          <span className="wizard-badge">{s.badge}</span>
          <h1>{s.title}</h1>
          <p>{s.subtitle}</p>
        </div>

        {isElectron && instances.length > 0 && (
          <section className="wizard-card">
            <div className="wizard-section-title">
              <HardDrive size={18} />
              <div>
                <h2>{s.existingTitle}</h2>
                <p>{s.existingSubtitle}</p>
              </div>
            </div>

            <div className="wizard-instance-list">
              {instances.map((inst) => (
                <div key={inst.id} className="wizard-instance-item">
                  <div className="wizard-instance-meta">
                    <div className="wizard-instance-name">
                      {inst.systemName}
                      <span className="wizard-mode-pill">
                        {inst.mode === "server" ? s.modeTagServer : s.modeTagStandalone}
                      </span>
                    </div>
                    <div className="wizard-instance-db">
                      <Database size={13} />
                      <span>{inst.dbFilename}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="wizard-secondary-btn"
                    disabled={Boolean(openingId) || submitting}
                    onClick={() => handleOpenExisting(inst.id)}
                  >
                    {openingId === inst.id ? s.openingInstanceBtn : s.openInstanceBtn}
                  </button>
                </div>
              ))}
            </div>

            <div className="wizard-divider">
              <span>{s.createNewDivider}</span>
            </div>
          </section>
        )}

        <form onSubmit={handleSubmit} className="wizard-card wizard-form">
          {isElectron && !modePinned && (
            <div className="wizard-block">
              <h2 className="wizard-block-heading">{s.modeTitle}</h2>
              <div className="wizard-mode-grid">
                <button
                  type="button"
                  className={`wizard-mode-card ${selectedMode === "standalone" ? "active" : ""}`}
                  onClick={() => setSelectedMode("standalone")}
                >
                  <Laptop size={20} />
                  <strong>{s.modes.standalone.title}</strong>
                  <span>{s.modes.standalone.desc}</span>
                </button>

                <button
                  type="button"
                  className={`wizard-mode-card ${selectedMode === "server" ? "active" : ""}`}
                  onClick={() => setSelectedMode("server")}
                >
                  <Server size={20} />
                  <strong>{s.modes.server.title}</strong>
                  <span>{s.modes.server.desc}</span>
                </button>

                <button
                  type="button"
                  className={`wizard-mode-card ${selectedMode === "client" ? "active" : ""}`}
                  onClick={() => setSelectedMode("client")}
                >
                  <Monitor size={20} />
                  <strong>{s.modes.client.title}</strong>
                  <span>{s.modes.client.desc}</span>
                </button>
              </div>
            </div>
          )}

          {isElectron && selectedMode === "client" ? (
            <div className="wizard-client-cta">
              <p>{s.modes.client.desc}</p>
              <button
                type="button"
                className="wizard-primary-btn"
                onClick={handleSwitchToClient}
              >
                <span>{s.clientSwitchBtn}</span>
                <ArrowRight size={17} />
              </button>
            </div>
          ) : (
            <>
              <div className="wizard-block">
                <h2 className="wizard-block-heading">{s.systemTitle}</h2>

                <div className="wizard-field-grid">
                  <div className="wizard-field">
                    <label htmlFor="wizard-system-name">{s.systemNameLabel}</label>
                    <input
                      id="wizard-system-name"
                      type="text"
                      value={systemName}
                      onChange={(e) => setSystemName(e.target.value)}
                      placeholder={s.systemNamePlaceholder}
                      required
                    />
                  </div>

                  {selectedMode === "server" && (
                    <div className="wizard-field">
                      <label htmlFor="wizard-server-name">{s.serverNameLabel}</label>
                      <input
                        id="wizard-server-name"
                        type="text"
                        value={serverName}
                        onChange={(e) => setServerName(e.target.value)}
                        placeholder={s.serverNamePlaceholder}
                      />
                    </div>
                  )}
                </div>

                {isElectron && (
                  <div className="wizard-db-preview">
                    <Database size={16} />
                    <div>
                      <div className="wizard-db-preview-line">
                        <span>{s.dbPreviewLabel}</span>
                        <code>{dbPreview}</code>
                      </div>
                      <small>{s.dbPreviewHint}</small>
                    </div>
                  </div>
                )}

                <div className="wizard-field-grid">
                  <div className="wizard-field">
                    <label htmlFor="wizard-currency">{s.currencyLabel}</label>
                    <select
                      id="wizard-currency"
                      value={currencyCode}
                      onChange={(e) => setCurrencyCode(e.target.value)}
                    >
                      {QUICK_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="wizard-field">
                    <label>{s.themeLabel}</label>
                    <div className="wizard-theme-toggle">
                      <button
                        type="button"
                        className={themeMode === "dark" ? "active" : ""}
                        onClick={() => setThemeMode("dark")}
                      >
                        <Moon size={15} />
                        <span>{s.themeDark}</span>
                      </button>
                      <button
                        type="button"
                        className={themeMode === "light" ? "active" : ""}
                        onClick={() => setThemeMode("light")}
                      >
                        <Sun size={15} />
                        <span>{s.themeLight}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="wizard-field">
                  <label>{s.accentColorLabel}</label>
                  <div className="wizard-color-row">
                    {BRAND_COLOR_SWATCHES.map((swatch) => {
                      const active = accentColor.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          className={`wizard-color-chip ${active ? "active" : ""}`}
                          onClick={() => setAccentColor(swatch.hex)}
                          title={lang === "en" ? swatch.labelEn : swatch.labelEs}
                          aria-label={lang === "en" ? swatch.labelEn : swatch.labelEs}
                        >
                          <span className="wizard-color-dot" style={{ background: swatch.hex }} />
                        </button>
                      );
                    })}
                    <input
                      type="color"
                      className="wizard-color-picker"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      aria-label={s.accentColorLabel}
                    />
                  </div>
                </div>
              </div>

              <div className="wizard-block">
                <h2 className="wizard-block-heading">
                  <ShieldCheck size={17} />
                  <span>{s.adminTitle}</span>
                </h2>

                <div className="wizard-field-grid">
                  <div className="wizard-field">
                    <label htmlFor="wizard-admin-name">{s.adminNameLabel}</label>
                    <input
                      id="wizard-admin-name"
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder={s.adminNamePlaceholder}
                      required
                    />
                  </div>

                  <div className="wizard-field">
                    <label htmlFor="wizard-admin-email">{s.adminEmailLabel}</label>
                    <input
                      id="wizard-admin-email"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder={s.adminEmailPlaceholder}
                      required
                    />
                  </div>

                  <div className="wizard-field">
                    <label htmlFor="wizard-admin-pass">{s.adminPasswordLabel}</label>
                    <input
                      id="wizard-admin-pass"
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      minLength={8}
                      required
                    />
                  </div>

                  <div className="wizard-field">
                    <label htmlFor="wizard-admin-confirm">{s.adminConfirmLabel}</label>
                    <input
                      id="wizard-admin-confirm"
                      type="password"
                      value={adminConfirm}
                      onChange={(e) => setAdminConfirm(e.target.value)}
                      placeholder="••••••••"
                      minLength={8}
                      required
                    />
                  </div>
                </div>
              </div>

              {error && <div className="wizard-error">{error}</div>}

              <div className="wizard-submit-row">
                <button
                  type="submit"
                  className="wizard-primary-btn"
                  disabled={submitting}
                >
                  <span>{submitting ? s.submittingBtn : s.submitBtn}</span>
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
        </form>
      </main>
    </div>
  );
};

export default FirstRunWizard;
