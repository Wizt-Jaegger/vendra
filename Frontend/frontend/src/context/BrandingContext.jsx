import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { getApiUrl } from "../config";
import { APP_IDENTITY } from "../config/appIdentity";
import { applyThemeToDocument } from "../theme/presets";
import { getDefaultAppLogoUrl } from "../utils/assets";
import { BrandingContext, DEFAULT_BRANDING } from "./brandingStore";

const LOCAL_THEME_OVERRIDE_KEY = "vendra_theme_mode_override";

/**
 * Lee el modo claro/oscuro local si el usuario activó un cambio rápido en esta estación.
 *
 * @returns {"dark"|"light"|null}
 */
function readLocalThemeOverride() {
  try {
    const val = localStorage.getItem(LOCAL_THEME_OVERRIDE_KEY);
    return val === "dark" || val === "light" ? val : null;
  } catch {
    return null;
  }
}

/**
 * Proveedor global de identidad de tienda, paleta de tema Claro/Oscuro y formateo de moneda.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const BrandingProvider = ({ children }) => {
  const [branding, setBranding] = useState(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);
  const [localThemeOverride, setLocalThemeOverride] = useState(() => readLocalThemeOverride());

  const activeThemeMode = localThemeOverride || branding.theme_mode || "dark";

  /**
   * Construye la URL absoluta de un recurso estático servido por el backend.
   */
  const getAssetUrl = useCallback((relPath) => {
    if (!relPath) return null;
    if (/^https?:\/\//i.test(relPath)) return relPath;
    const base = getApiUrl();
    const normalized = String(relPath).replace(/^\/+/, "");
    return `${base}/${normalized}`;
  }, []);

  /**
   * Carga la configuración pública de branding desde GET /api/branding.
   */
  const refreshBranding = useCallback(async () => {
    try {
      const res = await axios.get(`${getApiUrl()}/api/branding`);
      if (res.data?.branding) {
        setBranding({ ...DEFAULT_BRANDING, ...res.data.branding });
      }
    } catch {
      // Conservar respaldo neutro si el servidor todavía no responde.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const isElectronRuntime =
      typeof window !== "undefined" && Boolean(window.desktopBridge?.isElectron);
    if (!isElectronRuntime) {
      refreshBranding();
    } else {
      setLoading(false);
    }
  }, [refreshBranding]);

  useEffect(() => {
    applyThemeToDocument({
      mode: activeThemeMode,
      preset: branding.theme_preset,
      accentColor: branding.accent_color,
      secondaryColor: branding.secondary_color,
    });

    try {
      localStorage.setItem("theme", activeThemeMode);
    } catch {
      // Ignorar si localStorage no está disponible.
    }

    document.title = branding.store_name || APP_IDENTITY.suiteName;

    const iconHref = getAssetUrl(branding.icon_path || branding.logo_path) || getDefaultAppLogoUrl();
    const faviconEl = document.querySelector('link[rel="icon"]');
    if (faviconEl && iconHref) {
      faviconEl.setAttribute("href", iconHref);
    }
  }, [
    activeThemeMode,
    branding.theme_preset,
    branding.accent_color,
    branding.secondary_color,
    branding.store_name,
    branding.icon_path,
    branding.logo_path,
    getAssetUrl,
  ]);

  /**
   * Alterna localmente entre modo claro y oscuro de manera instantánea.
   */
  const toggleThemeMode = useCallback(() => {
    const next = activeThemeMode === "dark" ? "light" : "dark";
    setLocalThemeOverride(next);
    try {
      localStorage.setItem(LOCAL_THEME_OVERRIDE_KEY, next);
    } catch {
      // Ignorar errores de almacenamiento local.
    }
  }, [activeThemeMode]);

  /**
   * Limpia la sobrescritura local para heredar el modo configurado en el servidor.
   */
  const clearThemeOverride = useCallback(() => {
    setLocalThemeOverride(null);
    try {
      localStorage.removeItem(LOCAL_THEME_OVERRIDE_KEY);
    } catch {
      // Ignorar errores de almacenamiento local.
    }
  }, []);

  /**
   * Actualiza los campos de branding en el servidor (requiere superAdmin).
   */
  const updateBranding = useCallback(
    async (payload) => {
      const res = await axios.put(`${getApiUrl()}/api/branding`, payload);
      if (res.data?.branding) {
        setBranding({ ...DEFAULT_BRANDING, ...res.data.branding });
        if (payload.theme_mode) {
          clearThemeOverride();
        }
      }
      return res.data?.branding;
    },
    [clearThemeOverride]
  );

  /**
   * Sube el logotipo principal ('logo') o ícono ('icon') al servidor.
   */
  const uploadBrandingAsset = useCallback(async (slot, file) => {
    const fd = new FormData();
    fd.append("slot", slot);
    fd.append("file", file);
    const res = await axios.post(`${getApiUrl()}/api/branding/asset`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    if (res.data?.branding) {
      setBranding({ ...DEFAULT_BRANDING, ...res.data.branding });
    }
    return res.data?.branding;
  }, []);

  /**
   * Elimina el logotipo principal o el ícono en el servidor.
   */
  const deleteBrandingAsset = useCallback(async (slot) => {
    const res = await axios.delete(`${getApiUrl()}/api/branding/asset?slot=${slot}`);
    if (res.data?.branding) {
      setBranding({ ...DEFAULT_BRANDING, ...res.data.branding });
    }
    return res.data?.branding;
  }, []);

  /**
   * Restablece toda la configuración de branding a sus valores neutros.
   */
  const resetBranding = useCallback(async () => {
    const res = await axios.post(`${getApiUrl()}/api/branding/reset`);
    if (res.data?.branding) {
      setBranding({ ...DEFAULT_BRANDING, ...res.data.branding });
      clearThemeOverride();
    }
    return res.data?.branding;
  }, [clearThemeOverride]);

  /**
   * Restablece el estado en memoria al desconectarse de un servidor LAN.
   */
  const clearRemoteBranding = useCallback(() => {
    setBranding(DEFAULT_BRANDING);
    clearThemeOverride();
  }, [clearThemeOverride]);

  /**
   * Formatea un importe monetario respetando divisa, símbolo, locale y decimales configurados.
   */
  const formatCurrency = useCallback(
    (amount) => {
      const value = Number(amount);
      const safeValue = Number.isFinite(value) ? value : 0;
      const decimals = Number.isInteger(branding.currency_decimals)
        ? Math.min(4, Math.max(0, branding.currency_decimals))
        : 2;
      const locale = branding.currency_locale || "es-MX";
      const symbol = branding.currency_symbol || "$";

      try {
        const formattedNumber = new Intl.NumberFormat(locale, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }).format(safeValue);
        return `${symbol}${formattedNumber}`;
      } catch {
        return `${symbol}${safeValue.toFixed(decimals)}`;
      }
    },
    [branding.currency_decimals, branding.currency_locale, branding.currency_symbol]
  );

  const value = useMemo(
    () => ({
      branding,
      loading,
      themeMode: activeThemeMode,
      isDark: activeThemeMode === "dark",
      toggleThemeMode,
      clearThemeOverride,
      refreshBranding,
      updateBranding,
      uploadBrandingAsset,
      deleteBrandingAsset,
      resetBranding,
      clearRemoteBranding,
      getAssetUrl,
      formatCurrency,
    }),
    [
      branding,
      loading,
      activeThemeMode,
      toggleThemeMode,
      clearThemeOverride,
      refreshBranding,
      updateBranding,
      uploadBrandingAsset,
      deleteBrandingAsset,
      resetBranding,
      clearRemoteBranding,
      getAssetUrl,
      formatCurrency,
    ]
  );

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
};
