/**
 * Paletas preestablecidas con superficies sólidas para modo oscuro (Dracula predeterminado) y claro.
 * Evitan transparencias agresivas e imágenes de fondo para garantizar legibilidad universal.
 */
export const DEFAULT_ACCENT_COLOR = "#06b6d4";

/**
 * Muestras rápidas curadas para elegir el color de marca principal en un clic.
 */
export const BRAND_COLOR_SWATCHES = [
  { id: "cyan", hex: "#06b6d4", labelEs: "Cian (Predeterminado)", labelEn: "Cyan (Default)" },
  { id: "draculaCyan", hex: "#8be9fd", labelEs: "Cian Dracula", labelEn: "Dracula Cyan" },
  { id: "emerald", hex: "#10b981", labelEs: "Esmeralda", labelEn: "Emerald" },
  { id: "draculaGreen", hex: "#50fa7b", labelEs: "Verde Dracula", labelEn: "Dracula Green" },
  { id: "draculaPurple", hex: "#bd93f9", labelEs: "Púrpura Dracula", labelEn: "Dracula Purple" },
  { id: "draculaPink", hex: "#ff79c6", labelEs: "Rosa Dracula", labelEn: "Dracula Pink" },
  { id: "amber", hex: "#f59e0b", labelEs: "Ámbar", labelEn: "Amber" },
  { id: "blue", hex: "#3b82f6", labelEs: "Azul", labelEn: "Blue" },
];

export const THEME_PRESETS = {
  dracula: {
    id: "dracula",
    defaultAccent: DEFAULT_ACCENT_COLOR,
    defaultSecondary: DEFAULT_ACCENT_COLOR,
    dark: {
      bgApp: "#1e1f29",
      bgSurface: "#282a36",
      bgElevated: "#343746",
      bgInput: "#21222c",
      bgHover: "#44475a",
      borderSubtle: "#44475a",
      borderStrong: "#6272a4",
      textPrimary: "#f8f8f2",
      textSecondary: "#d6d9e6",
      textMuted: "#9aa2c1",
    },
    light: {
      bgApp: "#f4f5f9",
      bgSurface: "#ffffff",
      bgElevated: "#eef0f6",
      bgInput: "#ffffff",
      bgHover: "#e2e6f0",
      borderSubtle: "#d4d9e6",
      borderStrong: "#aeb7cf",
      textPrimary: "#1e1f29",
      textSecondary: "#3d4154",
      textMuted: "#646b85",
    },
  },
  slate: {
    id: "slate",
    defaultAccent: DEFAULT_ACCENT_COLOR,
    defaultSecondary: DEFAULT_ACCENT_COLOR,
    dark: {
      bgApp: "#0f172a",
      bgSurface: "#1e293b",
      bgElevated: "#273549",
      bgInput: "#162033",
      bgHover: "#334155",
      borderSubtle: "#334155",
      borderStrong: "#475569",
      textPrimary: "#f8fafc",
      textSecondary: "#cbd5e1",
      textMuted: "#94a3b8",
    },
    light: {
      bgApp: "#f1f5f9",
      bgSurface: "#ffffff",
      bgElevated: "#f8fafc",
      bgInput: "#ffffff",
      bgHover: "#e2e8f0",
      borderSubtle: "#cbd5e1",
      borderStrong: "#94a3b8",
      textPrimary: "#0f172a",
      textSecondary: "#334155",
      textMuted: "#64748b",
    },
  },
  graphite: {
    id: "graphite",
    defaultAccent: DEFAULT_ACCENT_COLOR,
    defaultSecondary: DEFAULT_ACCENT_COLOR,
    dark: {
      bgApp: "#121215",
      bgSurface: "#1c1c21",
      bgElevated: "#26262d",
      bgInput: "#16161a",
      bgHover: "#2f2f38",
      borderSubtle: "#2e2e36",
      borderStrong: "#44444f",
      textPrimary: "#fafafa",
      textSecondary: "#d4d4d8",
      textMuted: "#a1a1aa",
    },
    light: {
      bgApp: "#f4f4f5",
      bgSurface: "#ffffff",
      bgElevated: "#fafafa",
      bgInput: "#ffffff",
      bgHover: "#e4e4e7",
      borderSubtle: "#d4d4d8",
      borderStrong: "#a1a1aa",
      textPrimary: "#18181b",
      textSecondary: "#3f3f46",
      textMuted: "#71717a",
    },
  },
  ocean: {
    id: "ocean",
    defaultAccent: "#06b6d4",
    defaultSecondary: "#06b6d4",
    dark: {
      bgApp: "#0b1622",
      bgSurface: "#132336",
      bgElevated: "#1b314a",
      bgInput: "#0f1d2e",
      bgHover: "#234060",
      borderSubtle: "#243b55",
      borderStrong: "#38587a",
      textPrimary: "#f0f9ff",
      textSecondary: "#bae6fd",
      textMuted: "#7dd3fc",
    },
    light: {
      bgApp: "#f0f9ff",
      bgSurface: "#ffffff",
      bgElevated: "#f8fcff",
      bgInput: "#ffffff",
      bgHover: "#e0f2fe",
      borderSubtle: "#bae6fd",
      borderStrong: "#7dd3fc",
      textPrimary: "#0c4a6e",
      textSecondary: "#0369a1",
      textMuted: "#475569",
    },
  },
  emerald: {
    id: "emerald",
    defaultAccent: "#10b981",
    defaultSecondary: "#10b981",
    dark: {
      bgApp: "#0c1915",
      bgSurface: "#132620",
      bgElevated: "#1b352d",
      bgInput: "#0f1f1a",
      bgHover: "#23453a",
      borderSubtle: "#25453b",
      borderStrong: "#356355",
      textPrimary: "#ecfdf5",
      textSecondary: "#a7f3d0",
      textMuted: "#6ee7b7",
    },
    light: {
      bgApp: "#ecfdf5",
      bgSurface: "#ffffff",
      bgElevated: "#f4fbf7",
      bgInput: "#ffffff",
      bgHover: "#d1fae5",
      borderSubtle: "#a7f3d0",
      borderStrong: "#6ee7b7",
      textPrimary: "#064e3b",
      textSecondary: "#047857",
      textMuted: "#475569",
    },
  },
  warm: {
    id: "warm",
    defaultAccent: "#f59e0b",
    defaultSecondary: "#f59e0b",
    dark: {
      bgApp: "#1c1917",
      bgSurface: "#292524",
      bgElevated: "#35302e",
      bgInput: "#211e1c",
      bgHover: "#44403c",
      borderSubtle: "#44403c",
      borderStrong: "#57534e",
      textPrimary: "#fafaf9",
      textSecondary: "#d6d3d1",
      textMuted: "#a8a29e",
    },
    light: {
      bgApp: "#f5f5f4",
      bgSurface: "#ffffff",
      bgElevated: "#fafaf9",
      bgInput: "#ffffff",
      bgHover: "#e7e5e4",
      borderSubtle: "#d6d3d1",
      borderStrong: "#a8a29e",
      textPrimary: "#1c1917",
      textSecondary: "#44403c",
      textMuted: "#78716c",
    },
  },
  indigo: {
    id: "indigo",
    defaultAccent: "#818cf8",
    defaultSecondary: "#818cf8",
    dark: {
      bgApp: "#111226",
      bgSurface: "#1b1d38",
      bgElevated: "#25284c",
      bgInput: "#15172e",
      bgHover: "#2f3360",
      borderSubtle: "#313566",
      borderStrong: "#464b8a",
      textPrimary: "#eef2ff",
      textSecondary: "#c7d2fe",
      textMuted: "#a5b4fc",
    },
    light: {
      bgApp: "#eef2ff",
      bgSurface: "#ffffff",
      bgElevated: "#f7f8ff",
      bgInput: "#ffffff",
      bgHover: "#e0e7ff",
      borderSubtle: "#c7d2fe",
      borderStrong: "#a5b4fc",
      textPrimary: "#1e1b4b",
      textSecondary: "#3730a3",
      textMuted: "#475569",
    },
  },
};

/**
 * Convierte un color hexadecimal #RRGGBB en componentes RGB.
 *
 * @param {string} hex - Color hexadecimal.
 * @returns {{ r: number, g: number, b: number }}
 */
export function hexToRgb(hex) {
  const clean = String(hex || "").replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 6, g: 182, b: 212 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * Calcula si el texto sobre un color de acento debe ser blanco o oscuro según luminancia relativa.
 *
 * @param {string} hex - Color hexadecimal de fondo.
 * @returns {"#ffffff"|"#1e1f29"}
 */
export function getContrastText(hex) {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? "#1e1f29" : "#ffffff";
}

/**
 * Oscurece o aclara ligeramente un color hexadecimal para estados hover.
 *
 * @param {string} hex - Color origen.
 * @param {number} amount - Factor negativo para oscurecer o positivo para aclarar.
 * @returns {string}
 */
export function shiftHexColor(hex, amount = -18) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n) => Math.max(0, Math.min(255, n + amount));
  const toHex = (n) => clamp(n).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Aplica los tokens de tema, modo y color de acento único sobre document.documentElement.
 *
 * @param {{ mode: "dark"|"light", preset: string, accentColor: string, secondaryColor?: string }} options
 */
export function applyThemeToDocument({ mode, preset, accentColor, secondaryColor }) {
  const root = document.documentElement;
  const safeMode = mode === "light" ? "light" : "dark";
  const presetObj = THEME_PRESETS[preset] || THEME_PRESETS.dracula;
  const surface = presetObj[safeMode];

  const accent = /^#[0-9a-fA-F]{6}$/.test(accentColor || "")
    ? accentColor
    : presetObj.defaultAccent;
  const secondary = /^#[0-9a-fA-F]{6}$/.test(secondaryColor || "")
    ? secondaryColor
    : accent;

  const accentRgb = hexToRgb(accent);
  const secondaryRgb = hexToRgb(secondary);
  const accentContrast = getContrastText(accent);

  root.setAttribute("data-theme", safeMode);
  root.setAttribute("data-preset", presetObj.id);
  root.style.colorScheme = safeMode;

  root.style.setProperty("--bg-app", surface.bgApp);
  root.style.setProperty("--bg-surface", surface.bgSurface);
  root.style.setProperty("--bg-elevated", surface.bgElevated);
  root.style.setProperty("--bg-input", surface.bgInput);
  root.style.setProperty("--bg-hover", surface.bgHover);
  root.style.setProperty("--border-subtle", surface.borderSubtle);
  root.style.setProperty("--border-strong", surface.borderStrong);
  root.style.setProperty("--text-primary", surface.textPrimary);
  root.style.setProperty("--text-secondary", surface.textSecondary);
  root.style.setProperty("--text-muted", surface.textMuted);

  root.style.setProperty("--accent", accent);
  root.style.setProperty("--accent-hover", shiftHexColor(accent, safeMode === "dark" ? 16 : -18));
  root.style.setProperty("--accent-rgb", `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`);
  root.style.setProperty(
    "--accent-soft",
    `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${safeMode === "dark" ? 0.18 : 0.12})`
  );
  root.style.setProperty(
    "--accent-border",
    `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, ${safeMode === "dark" ? 0.45 : 0.35})`
  );
  root.style.setProperty("--accent-contrast", accentContrast);

  root.style.setProperty("--secondary", secondary);
  root.style.setProperty("--secondary-rgb", `${secondaryRgb.r}, ${secondaryRgb.g}, ${secondaryRgb.b}`);
  root.style.setProperty(
    "--secondary-soft",
    `rgba(${secondaryRgb.r}, ${secondaryRgb.g}, ${secondaryRgb.b}, ${safeMode === "dark" ? 0.16 : 0.12})`
  );

  // Alias de compatibilidad para hojas CSS de módulos existentes
  root.style.setProperty("--bg-base", surface.bgApp);
  root.style.setProperty("--bg-deep", surface.bgElevated);
  root.style.setProperty("--bg-card", surface.bgSurface);
  root.style.setProperty("--bg-card-hover", surface.bgHover);
  root.style.setProperty("--border", surface.borderSubtle);
  root.style.setProperty("--border-hover", surface.borderStrong);
  root.style.setProperty("--brand", accent);
  root.style.setProperty("--brand-dark", shiftHexColor(accent, -20));
  root.style.setProperty("--cyan", accent);
  root.style.setProperty("--cyan-dim", `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.16)`);
  root.style.setProperty("--cyan-border", `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.4)`);
  root.style.setProperty("--magenta", secondary);
  root.style.setProperty("--magenta-dim", `rgba(${secondaryRgb.r}, ${secondaryRgb.g}, ${secondaryRgb.b}, 0.14)`);
  root.style.setProperty("--purple", accent);
}
