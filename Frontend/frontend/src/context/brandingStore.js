import { createContext, useContext } from "react";
import { APP_IDENTITY } from "../config/appIdentity";

/**
 * Configuración neutra predeterminada mientras se conecta al servidor o sin personalización.
 */
export const DEFAULT_BRANDING = {
  server_name: `${APP_IDENTITY.suiteName} Server`,
  store_name: APP_IDENTITY.suiteName,
  short_name: APP_IDENTITY.suiteName,
  tagline: "",
  logo_path: null,
  icon_path: null,
  theme_mode: "dark",
  theme_preset: "dracula",
  accent_color: "#06b6d4",
  secondary_color: "#06b6d4",
  currency_code: "MXN",
  currency_symbol: "$",
  currency_locale: "es-MX",
  currency_decimals: 2,
  legal_name: "",
  owner_name: "",
  tax_regime: "",
  tax_id: "",
  address_line1: "",
  address_line2: "",
  phone: "",
  email: "",
  receipt_header: "",
  receipt_footer: "",
  updated_at: null,
};

export const BrandingContext = createContext(null);

/**
 * Hook de acceso al contexto de marca, tema y moneda.
 *
 * @returns {object}
 */
export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) {
    throw new Error("useBranding debe utilizarse dentro de BrandingProvider.");
  }
  return ctx;
}
