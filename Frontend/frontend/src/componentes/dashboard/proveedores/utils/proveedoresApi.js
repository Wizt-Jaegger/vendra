import { getApiBaseUrl } from "../../../../config";

/**
 * Devuelve dinámicamente la URL base de la API de proveedores.
 *
 * @returns {string}
 */
export const getProveedoresApi = () => getApiBaseUrl();

/**
 * Construye los encabezados JSON con token JWT para las peticiones de proveedores.
 */
export function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * Ejecuta una petición fetch al backend verificando respuesta JSON válida y errores de Laravel.
 */
export async function apiFetch(path, options = {}) {
  const res = await fetch(`${getProveedoresApi()}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  });

  const contentType = res.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    throw new Error("El servidor respondió con HTML. Verifica API_BASE y las rutas del backend.");
  }

  const data = await res.json();

  if (!res.ok) {
    if (data.errors) {
      throw new Error(Object.values(data.errors).flat().join(" | "));
    }
    throw new Error(data.error || data.message || "Error de servidor");
  }

  return data;
}

/**
 * Obtiene las dos iniciales de un nombre para el avatar de la tarjeta.
 */
export function initials(nombre) {
  return (nombre || "?")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Crea el estado inicial del formulario de creación o edición de proveedor.
 */
export function emptyForm(proveedor, prefillNombre) {
  return {
    nombre: proveedor?.nombre ?? prefillNombre ?? "",
    direccion: proveedor?.direccion ?? "",
    mail: proveedor?.mail ?? "",
    whatsapp: proveedor?.whatsapp ?? "",
    numeroTelefono: proveedor?.numeroTelefono ?? "",
  };
}
