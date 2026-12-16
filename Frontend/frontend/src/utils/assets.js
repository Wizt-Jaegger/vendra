import { getApiUrl } from "../config";

const DEFAULT_USER_ICON = "user-icon-1.png";

/**
 * Construye una URL segura para recursos estáticos ubicados en public/
 * compatible tanto con http(s):// como con file:// en Electron empaquetado.
 *
 * @param {string} relPath - Ruta relativa dentro de public/ (sin slash inicial).
 * @returns {string}
 */
export function getPublicAssetUrl(relPath) {
  const base = import.meta.env.BASE_URL || "./";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const cleanRel = String(relPath || "").replace(/^\/+/, "");
  return `${normalizedBase}${cleanRel}`;
}

/**
 * Resuelve la ruta del avatar de usuario en public/user-icons/.
 *
 * @param {string|null|undefined} filename - Nombre del archivo de avatar.
 * @returns {string}
 */
export function getUserIconUrl(filename) {
  const safeName = String(filename || "").trim() || DEFAULT_USER_ICON;
  if (/^https?:\/\//i.test(safeName)) return safeName;
  const clean = safeName.replace(/^\/?user-icons\//i, "").replace(/^\/+/, "");
  return getPublicAssetUrl(`user-icons/${clean || DEFAULT_USER_ICON}`);
}

/**
 * Devuelve la ruta local del logotipo predeterminado de la aplicación.
 *
 * @returns {string}
 */
export function getDefaultAppLogoUrl() {
  return getPublicAssetUrl("app-logo.png");
}

/**
 * Devuelve la ruta local de la imagen de respaldo para productos y paquetes.
 *
 * @returns {string}
 */
export function getDefaultProductImageUrl() {
  return getPublicAssetUrl("default-product.svg");
}

/**
 * Resuelve la URL de una imagen de producto o paquete almacenada en el backend,
 * usando directamente el respaldo local cuando corresponde a las rutas por defecto inexistentes.
 *
 * @param {string|null|undefined} relPath - Ruta relativa guardada en SQLite.
 * @returns {string}
 */
export function getBackendAssetUrl(relPath) {
  const clean = String(relPath || "").trim();
  if (
    !clean ||
    clean === "default.png" ||
    clean === "/default.png" ||
    clean === "images/productos/default.png" ||
    clean === "/images/productos/default.png" ||
    clean === "images/paquetes/default.png" ||
    clean === "/images/paquetes/default.png"
  ) {
    return getDefaultProductImageUrl();
  }
  if (/^(https?:|blob:|data:)/i.test(clean)) {
    return clean;
  }
  const normalized = clean.replace(/^\/+/, "");
  return `${getApiUrl()}/${normalized}`;
}

/**
 * Manejador seguro de onError para imágenes que evita bucles infinitos al aplicar un respaldo.
 *
 * @param {React.SyntheticEvent<HTMLImageElement>} event - Evento de error de imagen.
 * @param {string} [fallbackUrl] - URL alternativa a asignar.
 */
export function handleImageFallback(event, fallbackUrl = getDefaultProductImageUrl()) {
  const img = event?.currentTarget;
  if (!img) return;
  img.onerror = null;
  if (img.src !== fallbackUrl) {
    img.src = fallbackUrl;
  }
}
