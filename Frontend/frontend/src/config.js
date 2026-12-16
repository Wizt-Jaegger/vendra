const DEFAULT_API_URL = "http://127.0.0.1:8000";

/**
 * Obtiene dinámicamente la URL base activa del servidor backend
 * (compatible con modo local con puerto efímero y terminales cliente LAN).
 *
 * @returns {string}
 */
export function getApiUrl() {
  try {
    const stored = localStorage.getItem("vendra_server_url");
    if (stored && /^https?:\/\//i.test(stored.trim())) {
      return stored.trim().replace(/\/+$/, "");
    }
  } catch {
    // Ignorar cuando localStorage no está disponible.
  }
  return DEFAULT_API_URL;
}

/**
 * Devuelve la URL base del prefijo /api evaluada dinámicamente en cada llamada.
 *
 * @returns {string}
 */
export function getApiBaseUrl() {
  return `${getApiUrl()}/api`;
}

/**
 * Guarda o limpia la URL del servidor LAN o local activo.
 *
 * @param {string|null} url - Dirección base http(s)://host:puerto del servidor.
 */
export function setApiUrl(url) {
  if (!url) {
    localStorage.removeItem("vendra_server_url");
    return;
  }
  localStorage.setItem("vendra_server_url", String(url).trim().replace(/\/+$/, ""));
}
