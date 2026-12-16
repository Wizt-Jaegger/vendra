import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  Coffee,
  HardDrive,
  LogIn,
  Moon,
  Palette,
  ShoppingBag,
  Sun,
  Truck,
  UserPlus,
} from "lucide-react";
import { getApiUrl } from "../../config";
import { APP_IDENTITY } from "../../config/appIdentity";
import { useBranding } from "../../context/brandingStore";
import { useDesktop } from "../../context/desktopStore";
import { useLanguage } from "../../LanguageContext";
import { getDefaultAppLogoUrl, handleImageFallback } from "../../utils/assets";
import "./welcome.css";

const FEATURE_ICONS = [ShoppingBag, Truck, Palette];

/**
 * Pantalla inicial limpia y minimalista que presenta la suite de escritorio,
 * ofrece acceso directo al inicio de sesión y un botón reservado para donaciones.
 *
 * @returns {JSX.Element}
 */
const WelcomeScreen = () => {
  const { dict, t, toggleLanguage } = useLanguage();
  const { branding, isDark, toggleThemeMode, getAssetUrl } = useBranding();
  const { isElectron, mode, connectedServerUrl } = useDesktop();
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [donateNotice, setDonateNotice] = useState(false);

  const w = dict.welcome;
  const h = dict.layout.header;
  const logoUrl = getAssetUrl(branding.logo_path) || getDefaultAppLogoUrl();
  const displayName = branding.store_name || APP_IDENTITY.suiteName;

  useEffect(() => {
    if (isElectron && !connectedServerUrl) return;
    let active = true;
    axios
      .get(`${getApiUrl()}/api/setup/status`)
      .then((res) => {
        if (active && res.data?.needs_initial_setup) {
          setNeedsInitialSetup(true);
        }
      })
      .catch(() => {
        // Ignorar si el servidor aún está iniciando.
      });
    return () => {
      active = false;
    };
  }, [isElectron, connectedServerUrl]);

  const handleDonateClick = () => {
    if (APP_IDENTITY.donationUrl) {
      window.open(APP_IDENTITY.donationUrl, "_blank", "noopener,noreferrer");
      return;
    }
    setDonateNotice(true);
    setTimeout(() => setDonateNotice(false), 3000);
  };

  return (
    <div className="welcome-page">
      <header className="welcome-topbar">
        <div className="welcome-brand">
          <img
            src={logoUrl}
            alt={displayName}
            className="welcome-brand-logo"
            onError={(e) => handleImageFallback(e, getDefaultAppLogoUrl())}
          />
          <span className="welcome-brand-name">{displayName}</span>
        </div>

        <div className="welcome-topbar-actions">
          {isElectron && mode !== "client" && (
            <Link to="/configuracion-inicial" className="welcome-lang-btn" style={{ gap: 6 }}>
              <HardDrive size={15} />
              <span>{dict.setup.manageInstancesBtn}</span>
            </Link>
          )}

          <button
            type="button"
            className="welcome-icon-btn"
            onClick={toggleThemeMode}
            title={isDark ? h.themeToLight : h.themeToDark}
            aria-label={isDark ? h.themeToLight : h.themeToDark}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            className="welcome-lang-btn"
            onClick={toggleLanguage}
            title={h.toggleTitle}
          >
            {h.toggleLabel}
          </button>
        </div>
      </header>

      <main className="welcome-main">
        <section className="welcome-hero">
          <span className="welcome-badge">{w.badge}</span>
          <h1 className="welcome-title">{w.title}</h1>
          {branding.tagline && <p className="welcome-tagline">{branding.tagline}</p>}
          <p className="welcome-description">{w.description}</p>

          <div className="welcome-actions">
            <Link
              to={needsInitialSetup ? "/configuracion-inicial" : "/login"}
              className="welcome-primary-btn"
            >
              {needsInitialSetup ? <UserPlus size={18} /> : <LogIn size={18} />}
              <span>{needsInitialSetup ? w.setupButton : w.enterButton}</span>
            </Link>

            <button
              type="button"
              className="welcome-coffee-btn"
              onClick={handleDonateClick}
              title={w.donateComingSoon}
            >
              <Coffee size={18} />
              <span>{w.donateButton}</span>
            </button>
          </div>

          {donateNotice && <p className="welcome-donate-notice">{w.donateComingSoon}</p>}
        </section>

        <section className="welcome-features" aria-label={w.featuresTitle}>
          {w.features.map((item, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            return (
              <article key={item.title} className="welcome-feature-card">
                <div className="welcome-feature-icon">
                  <Icon size={20} />
                </div>
                <h2 className="welcome-feature-title">{item.title}</h2>
                <p className="welcome-feature-desc">{item.description}</p>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="welcome-footer">
        <span>{t("welcome.footerPoweredBy", { suiteName: APP_IDENTITY.suiteName })}</span>
      </footer>
    </div>
  );
};

export default WelcomeScreen;
