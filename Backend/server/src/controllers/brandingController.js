import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { DEFAULT_BRANDING } from "../db/schema.js";
import { formatSqlDateTime } from "../utils/date.js";
import { formatZodErrors, sendValidationError } from "../utils/validation.js";

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const VALID_THEME_MODES = ["dark", "light"];
const VALID_THEME_PRESETS = ["dracula", "slate", "graphite", "ocean", "emerald", "warm", "indigo"];

const brandingUpdateSchema = z.object({
  server_name: z.string().trim().min(1).max(100).optional(),
  store_name: z.string().trim().min(1).max(150).optional(),
  short_name: z.string().trim().min(1).max(60).optional(),
  tagline: z.string().trim().max(200).optional(),
  theme_mode: z.enum(VALID_THEME_MODES).optional(),
  theme_preset: z.enum(VALID_THEME_PRESETS).optional(),
  accent_color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "El color de acento debe tener formato hexadecimal #RRGGBB.")
    .optional(),
  secondary_color: z
    .string()
    .trim()
    .regex(HEX_COLOR_REGEX, "El color secundario debe tener formato hexadecimal #RRGGBB.")
    .optional(),
  currency_code: z.string().trim().min(3).max(5).optional(),
  currency_symbol: z.string().trim().min(1).max(6).optional(),
  currency_locale: z.string().trim().min(2).max(15).optional(),
  currency_decimals: z.coerce.number().int().min(0).max(4).optional(),
  legal_name: z.string().trim().max(200).optional(),
  owner_name: z.string().trim().max(150).optional(),
  tax_regime: z.string().trim().max(150).optional(),
  tax_id: z.string().trim().max(50).optional(),
  address_line1: z.string().trim().max(200).optional(),
  address_line2: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z
    .string()
    .trim()
    .max(150)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "El correo de la tienda no tiene un formato válido.",
    })
    .optional(),
  receipt_header: z.string().trim().max(300).optional(),
  receipt_footer: z.string().trim().max(300).optional(),
});

/**
 * Elimina de disco un archivo de logotipo previo cuando reside dentro del directorio público de branding.
 *
 * @param {string} publicDir - Directorio raíz de archivos públicos.
 * @param {string|null} relPath - Ruta relativa almacenada en store_settings.
 */
function removeStoredBrandingAsset(publicDir, relPath) {
  if (!relPath || !relPath.startsWith("images/branding/")) {
    return;
  }
  const fullPath = path.resolve(publicDir, relPath);
  const brandingRoot = path.resolve(publicDir, "images", "branding");
  if (fullPath.startsWith(brandingRoot) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

/**
 * Crea el controlador CRUD de configuración de marca, tema, moneda y datos fiscales de la tienda.
 *
 * @param {{ config: object, dbManager: import("../db/connection.js").DatabaseManager }} ctx - Contexto del servidor.
 * @returns {object}
 */
export function createBrandingController({ config, dbManager }) {
  /**
   * Lee el registro único de configuración aplicando respaldo por defecto si falta algún campo.
   */
  function readBranding() {
    const db = dbManager.connection;
    const row = db.prepare("SELECT * FROM store_settings WHERE id = 1").get();
    if (!row) {
      return { id: 1, ...DEFAULT_BRANDING, updated_at: null };
    }
    return row;
  }

  return {
    /**
     * Devuelve la configuración pública de branding y moneda para pantalla de acceso y terminales LAN.
     */
    show(_req, res) {
      return res.status(200).json({
        branding: readBranding(),
      });
    },

    /**
     * Actualiza la configuración general de marca, tema, moneda y metadatos de recibo (superAdmin).
     */
    update(req, res) {
      const parsed = brandingUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return sendValidationError(res, formatZodErrors(parsed.error).errors);
      }

      const current = readBranding();
      const next = {
        ...current,
        ...parsed.data,
        currency_code: (parsed.data.currency_code ?? current.currency_code).toUpperCase(),
        updated_at: formatSqlDateTime(),
      };

      const db = dbManager.connection;
      db.prepare(`
        UPDATE store_settings
        SET server_name = ?,
            store_name = ?,
            short_name = ?,
            tagline = ?,
            theme_mode = ?,
            theme_preset = ?,
            accent_color = ?,
            secondary_color = ?,
            currency_code = ?,
            currency_symbol = ?,
            currency_locale = ?,
            currency_decimals = ?,
            legal_name = ?,
            owner_name = ?,
            tax_regime = ?,
            tax_id = ?,
            address_line1 = ?,
            address_line2 = ?,
            phone = ?,
            email = ?,
            receipt_header = ?,
            receipt_footer = ?,
            updated_at = ?
        WHERE id = 1
      `).run(
        next.server_name,
        next.store_name,
        next.short_name,
        next.tagline,
        next.theme_mode,
        next.theme_preset,
        next.accent_color,
        next.secondary_color,
        next.currency_code,
        next.currency_symbol,
        next.currency_locale,
        next.currency_decimals,
        next.legal_name,
        next.owner_name,
        next.tax_regime,
        next.tax_id,
        next.address_line1,
        next.address_line2,
        next.phone,
        next.email,
        next.receipt_header,
        next.receipt_footer,
        next.updated_at
      );

      return res.status(200).json({
        message: "Configuración de marca actualizada exitosamente.",
        branding: readBranding(),
      });
    },

    /**
     * Sube o reemplaza el logotipo principal ('logo') o el ícono compacto ('icon') de la tienda.
     */
    uploadAsset(req, res) {
      const slot = req.body?.slot === "icon" || req.query?.slot === "icon" ? "icon" : "logo";
      const file = req.file;

      if (!file) {
        return sendValidationError(res, {
          file: ["Debes seleccionar una imagen válida (PNG, JPG, WEBP o SVG)."],
        });
      }

      const ext = (path.extname(file.originalname || "").toLowerCase() || ".png").replace(/[^.a-z0-9]/g, "");
      const filename = `${slot}_${Date.now()}${ext}`;
      const relPath = `images/branding/${filename}`;
      const destPath = path.join(config.publicDir, relPath);

      const current = readBranding();
      const column = slot === "icon" ? "icon_path" : "logo_path";
      const previousPath = current[column];

      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.renameSync(file.path, destPath);
      removeStoredBrandingAsset(config.publicDir, previousPath);

      const now = formatSqlDateTime();
      dbManager.connection
        .prepare(`UPDATE store_settings SET ${column} = ?, updated_at = ? WHERE id = 1`)
        .run(relPath, now);

      return res.status(200).json({
        message: "Imagen de marca actualizada exitosamente.",
        branding: readBranding(),
      });
    },

    /**
     * Elimina el logotipo principal o el ícono compacto restaurando el estado sin imagen.
     */
    deleteAsset(req, res) {
      const slot = req.query?.slot === "icon" || req.body?.slot === "icon" ? "icon" : "logo";
      const column = slot === "icon" ? "icon_path" : "logo_path";
      const current = readBranding();

      removeStoredBrandingAsset(config.publicDir, current[column]);

      const now = formatSqlDateTime();
      dbManager.connection
        .prepare(`UPDATE store_settings SET ${column} = NULL, updated_at = ? WHERE id = 1`)
        .run(now);

      return res.status(200).json({
        message: "Imagen de marca eliminada.",
        branding: readBranding(),
      });
    },

    /**
     * Restablece toda la configuración de branding a los valores neutros predeterminados.
     */
    reset(_req, res) {
      const current = readBranding();
      removeStoredBrandingAsset(config.publicDir, current.logo_path);
      removeStoredBrandingAsset(config.publicDir, current.icon_path);

      const now = formatSqlDateTime();
      dbManager.connection
        .prepare(`
          UPDATE store_settings
          SET server_name = ?,
              store_name = ?,
              short_name = ?,
              tagline = ?,
              logo_path = NULL,
              icon_path = NULL,
              theme_mode = ?,
              theme_preset = ?,
              accent_color = ?,
              secondary_color = ?,
              currency_code = ?,
              currency_symbol = ?,
              currency_locale = ?,
              currency_decimals = ?,
              legal_name = ?,
              owner_name = ?,
              tax_regime = ?,
              tax_id = ?,
              address_line1 = ?,
              address_line2 = ?,
              phone = ?,
              email = ?,
              receipt_header = ?,
              receipt_footer = ?,
              updated_at = ?
          WHERE id = 1
        `)
        .run(
          DEFAULT_BRANDING.server_name,
          DEFAULT_BRANDING.store_name,
          DEFAULT_BRANDING.short_name,
          DEFAULT_BRANDING.tagline,
          DEFAULT_BRANDING.theme_mode,
          DEFAULT_BRANDING.theme_preset,
          DEFAULT_BRANDING.accent_color,
          DEFAULT_BRANDING.secondary_color,
          DEFAULT_BRANDING.currency_code,
          DEFAULT_BRANDING.currency_symbol,
          DEFAULT_BRANDING.currency_locale,
          DEFAULT_BRANDING.currency_decimals,
          DEFAULT_BRANDING.legal_name,
          DEFAULT_BRANDING.owner_name,
          DEFAULT_BRANDING.tax_regime,
          DEFAULT_BRANDING.tax_id,
          DEFAULT_BRANDING.address_line1,
          DEFAULT_BRANDING.address_line2,
          DEFAULT_BRANDING.phone,
          DEFAULT_BRANDING.email,
          DEFAULT_BRANDING.receipt_header,
          DEFAULT_BRANDING.receipt_footer,
          now
        );

      return res.status(200).json({
        message: "Configuración de marca restablecida a valores predeterminados.",
        branding: readBranding(),
      });
    },
  };
}
