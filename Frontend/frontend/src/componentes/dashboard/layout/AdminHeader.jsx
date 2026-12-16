import React, { useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { Moon, Palette, Server, Sun } from "lucide-react";
import { clearApiCache } from "../../../cache";
import { getApiUrl } from "../../../config";
import { APP_IDENTITY } from "../../../config/appIdentity";
import { useBranding } from "../../../context/brandingStore";
import { useDesktop } from "../../../context/desktopStore";
import { useFeedback } from "../../../context/feedbackStore";
import { useLanguage } from "../../../LanguageContext";
import { getDefaultAppLogoUrl, handleImageFallback } from "../../../utils/assets";
import "./header.css";

/**
 * Decodifica el payload de un token JWT sin librerías externas.
 *
 * @param {string} token - Token JWT almacenado en el navegador.
 * @returns {object|null} Objeto decodificado o null si el formato es inválido.
 */
const decodeJwt = (token) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

/**
 * Encabezado superior fijo del panel administrativo con marca dinámica, modo claro/oscuro,
 * selector de idioma y cierre de sesión con revocación de token.
 *
 * @returns {JSX.Element}
 */
const AdminHeader = () => {
  const navigate = useNavigate();
  const { t, toggleLanguage } = useLanguage();
  const { branding, isDark, toggleThemeMode, getAssetUrl } = useBranding();
  const { mode, serverInfo, disconnectFromServer } = useDesktop();
  const { notify } = useFeedback();

  const logoUrl = getAssetUrl(branding.logo_path) || getDefaultAppLogoUrl();
  const displayName = branding.short_name || branding.store_name || APP_IDENTITY.suiteName;
  const currentUser = (() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const handleLogout = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        await axios.post(`${getApiUrl()}/api/logout`, {}, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Continuar con la limpieza local incluso si el servidor no respondió.
      }
    }
    clearApiCache();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  }, [navigate]);

  useEffect(() => {
    const checkTokenInterval = setInterval(() => {
      const token = localStorage.getItem("token");
      if (token) {
        const decodedToken = decodeJwt(token);
        if (decodedToken && decodedToken.exp) {
          const currentTime = Date.now() / 1000;
          if (decodedToken.exp < currentTime) {
            notify(t("layout.header.sessionExpired"), "warning");
            handleLogout();
          }
        }
      }
    }, 60000);

    return () => clearInterval(checkTokenInterval);
  }, [handleLogout, notify, t]);

  return (
    <nav className="header-container">
      <div className="header-section">
        <Link to="/reportes" className="header-brand-link">
          <img
            src={logoUrl}
            alt={displayName}
            className="brand-logo"
            onError={(e) => handleImageFallback(e, getDefaultAppLogoUrl())}
          />
          <span className="header-brand-name">{displayName}</span>
        </Link>
      </div>

      <div className="header-section right-actions">
        {mode === "server" && serverInfo?.serverPort && (
          <span
            className="header-server-badge"
            title={(serverInfo.lanIps || []).join(", ")}
          >
            <Server size={14} />
            <span>
              {branding.server_name || serverInfo.serverName} ·{" "}
              {serverInfo.lanIps?.[0] || "LAN"}:{serverInfo.serverPort}
            </span>
          </span>
        )}

        {mode === "client" && (
          <button
            type="button"
            className="lang-button"
            onClick={disconnectFromServer}
          >
            {t("desktop.switchServerBtn")}
          </button>
        )}

        {currentUser?.rol === "superAdmin" && (
          <Link
            to="/configuracion-marca"
            className="theme-toggle-button"
            title={t("layout.sidebar.branding")}
            aria-label={t("layout.sidebar.branding")}
          >
            <Palette size={17} />
          </Link>
        )}

        <button
          type="button"
          className="theme-toggle-button"
          onClick={toggleThemeMode}
          title={isDark ? t("layout.header.themeToLight") : t("layout.header.themeToDark")}
          aria-label={isDark ? t("layout.header.themeToLight") : t("layout.header.themeToDark")}
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <button
          type="button"
          className="lang-button"
          onClick={toggleLanguage}
          title={t("layout.header.toggleTitle")}
        >
          {t("layout.header.toggleLabel")}
        </button>

        <button type="button" className="btn-logout" onClick={handleLogout}>
          {t("layout.header.logout")}
        </button>
      </div>
    </nav>
  );
};

export default AdminHeader;
