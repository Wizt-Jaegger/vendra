import axios from "axios";
import { getApiBaseUrl } from "../config";
import { getOrFetch, invalidateCache, setCacheData } from "./apiCacheStore";

/**
 * Claves normalizadas para los recursos cacheados del panel administrativo.
 */
export const CACHE_KEYS = {
  productos: "productos",
  ventas: "ventas",
  misVentas: "misVentas",
  paquetesActivos: "paquetesActivos",
  paquetesTodos: "paquetesTodos",
  pedidos: "pedidos",
  proveedores: "proveedores",
  haciendas: "haciendas",
  usuarios: "usuarios",
  usuariosNombres: "usuariosNombres",
};

/**
 * Política de caducidad equilibrada (ms):
 * 30s para inventario/paquetes de punto de venta y 2 min para catálogos y analítica.
 */
export const CACHE_TTL_MS = {
  productos: 30 * 1000,
  paquetesActivos: 30 * 1000,
  paquetesTodos: 120 * 1000,
  ventas: 120 * 1000,
  misVentas: 120 * 1000,
  pedidos: 120 * 1000,
  proveedores: 120 * 1000,
  haciendas: 120 * 1000,
  usuarios: 120 * 1000,
  usuariosNombres: 120 * 1000,
};

/**
 * Construye la configuración HTTP de axios con el token JWT vigente si existe.
 *
 * @returns {{ headers: Record<string, string> }}
 */
const getAuthConfig = () => {
  const token = localStorage.getItem("token");
  return {
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
};

/**
 * Normaliza el campo productos de un paquete garantizando siempre un arreglo.
 *
 * @param {object} paquete - Registro de paquete recibido del backend.
 * @returns {object}
 */
const normalizePaquete = (paquete) => {
  let parsed = paquete?.productos;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = [];
    }
  }
  return { ...paquete, productos: Array.isArray(parsed) ? parsed : [] };
};

/**
 * Obtiene el catálogo completo de productos (TTL 30s).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchProductos = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.productos,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/productos`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.productos, ...options }
  );

/**
 * Obtiene el historial general de ventas (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchVentas = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.ventas,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/ventas`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.ventas, ...options }
  );

/**
 * Obtiene las ventas del cajero o usuario autenticado actual (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchMisVentas = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.misVentas,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/ventas/mis-ventas`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.misVentas, ...options }
  );

/**
 * Obtiene únicamente los paquetes activos para el punto de venta (TTL 30s).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchPaquetesActivos = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.paquetesActivos,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/paquetes`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista.map(normalizePaquete) : [];
    },
    { ttlMs: CACHE_TTL_MS.paquetesActivos, ...options }
  );

/**
 * Obtiene todos los paquetes (activos e inactivos) para gestión y reportes (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchPaquetesTodos = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.paquetesTodos,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/paquetes?todos=1`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista.map(normalizePaquete) : [];
    },
    { ttlMs: CACHE_TTL_MS.paquetesTodos, ...options }
  );

/**
 * Obtiene la lista de pedidos a proveedores (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchPedidos = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.pedidos,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/pedidos`, getAuthConfig());
      const lista = res.data?.pedidos ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.pedidos, ...options }
  );

/**
 * Obtiene el directorio de proveedores registrados (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchProveedores = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.proveedores,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/proveedores`, getAuthConfig());
      const lista = res.data?.proveedores ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.proveedores, ...options }
  );

/**
 * Obtiene los registros fiscales de Hacienda (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchHaciendas = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.haciendas,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/haciendas?per_page=200`, getAuthConfig());
      const lista = res.data?.data ?? res.data ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.haciendas, ...options }
  );

/**
 * Obtiene el listado completo de usuarios para administración y nómina (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchUsuarios = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.usuarios,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/consultar`, getAuthConfig());
      const lista = res.data?.users ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.usuarios, ...options }
  );

/**
 * Obtiene el mapa ligero de nombres de usuarios para reportes y ventas (TTL 2 min).
 *
 * @param {object} [options] - Opciones de caché (force, ttlMs).
 * @returns {Promise<Array>}
 */
export const fetchUsuariosNombres = (options = {}) =>
  getOrFetch(
    CACHE_KEYS.usuariosNombres,
    async () => {
      const res = await axios.get(`${getApiBaseUrl()}/usuarios-nombres`, getAuthConfig());
      const lista = res.data?.users ?? [];
      return Array.isArray(lista) ? lista : [];
    },
    { ttlMs: CACHE_TTL_MS.usuariosNombres, ...options }
  );

/**
 * Actualiza un solo producto en la caché de productos sin disparar recarga completa.
 * Ideal tras escaneos de stock +1 confirmados por el backend.
 *
 * @param {object} updatedProducto - Registro actualizado del producto.
 */
export const patchProductoInCache = (updatedProducto) => {
  if (!updatedProducto || updatedProducto.id === undefined) return;
  setCacheData(
    CACHE_KEYS.productos,
    (prev) =>
      Array.isArray(prev)
        ? prev.map((p) => (p.id === updatedProducto.id ? updatedProducto : p))
        : prev,
    { ttlMs: CACHE_TTL_MS.productos }
  );
};

/**
 * Reemplaza por completo la lista de productos en caché tras una lectura fresca puntual.
 *
 * @param {Array} productos - Lista actualizada de productos.
 */
export const replaceProductosInCache = (productos) => {
  if (!Array.isArray(productos)) return;
  setCacheData(CACHE_KEYS.productos, productos, { ttlMs: CACHE_TTL_MS.productos });
};

/**
 * Invalida productos y paquetes derivados (los paquetes embeben nombre, foto y precios de producto).
 *
 * @param {object} [options]
 * @param {boolean} [options.includePaquetes=true] - Si es true, también invalida paquetes.
 */
export const invalidateProductos = ({ includePaquetes = true } = {}) => {
  const keys = [CACHE_KEYS.productos];
  if (includePaquetes) {
    keys.push(CACHE_KEYS.paquetesActivos, CACHE_KEYS.paquetesTodos);
  }
  invalidateCache(keys);
};

/**
 * Invalida ventas, mis ventas, productos y paquetes tras cualquier operación POS o de gestión de ventas.
 */
export const invalidateVentas = () => {
  invalidateCache([
    CACHE_KEYS.ventas,
    CACHE_KEYS.misVentas,
    CACHE_KEYS.productos,
    CACHE_KEYS.paquetesActivos,
    CACHE_KEYS.paquetesTodos,
  ]);
};

/**
 * Invalida pedidos y, cuando se confirma la recepción de mercancía, también productos.
 *
 * @param {object} [options]
 * @param {boolean} [options.received=false] - Indica si el pedido fue marcado como recibido.
 */
export const invalidatePedidos = ({ received = false } = {}) => {
  const keys = [CACHE_KEYS.pedidos];
  if (received) {
    keys.push(CACHE_KEYS.productos);
  }
  invalidateCache(keys);
};

/**
 * Invalida las vistas de paquetes activos y completos.
 */
export const invalidatePaquetes = () => {
  invalidateCache([CACHE_KEYS.paquetesActivos, CACHE_KEYS.paquetesTodos]);
};

/**
 * Invalida el catálogo de proveedores.
 */
export const invalidateProveedores = () => {
  invalidateCache(CACHE_KEYS.proveedores);
};

/**
 * Invalida los registros fiscales de Hacienda.
 */
export const invalidateHaciendas = () => {
  invalidateCache(CACHE_KEYS.haciendas);
};

/**
 * Invalida el listado completo de usuarios y el catálogo ligero de nombres.
 */
export const invalidateUsuarios = () => {
  invalidateCache([CACHE_KEYS.usuarios, CACHE_KEYS.usuariosNombres]);
};
