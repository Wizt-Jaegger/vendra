import axios from "axios";
import { getApiUrl } from "../config";

let interceptorRegistered = false;

/**
 * Registra un interceptor global de Axios que normaliza rutas relativas /api/
 * hacia la URL activa del servidor y adjunta el token JWT vigente únicamente
 * en peticiones dirigidas al backend de la aplicación (nunca a APIs externas).
 */
export function setupHttpAuthInterceptor() {
  if (interceptorRegistered) return;
  interceptorRegistered = true;

  axios.interceptors.request.use((config) => {
    const rawUrl = config.url || "";
    const activeBase = getApiUrl();

    if (rawUrl.startsWith("/api/")) {
      config.url = `${activeBase}${rawUrl}`;
    }

    const finalUrl = config.url || "";
    const isBackendRequest = finalUrl.startsWith(activeBase);

    if (isBackendRequest) {
      const token = localStorage.getItem("token");
      if (token && !config.headers?.Authorization) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  });
}
