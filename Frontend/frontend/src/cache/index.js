/**
 * Punto de entrada público de la capa de caché de API del cliente.
 */
export {
  getOrFetch,
  peekCache,
  setCacheData,
  invalidateCache,
  clearApiCache,
} from "./apiCacheStore";

export {
  CACHE_KEYS,
  CACHE_TTL_MS,
  fetchProductos,
  fetchVentas,
  fetchMisVentas,
  fetchPaquetesActivos,
  fetchPaquetesTodos,
  fetchPedidos,
  fetchProveedores,
  fetchHaciendas,
  fetchUsuarios,
  fetchUsuariosNombres,
  patchProductoInCache,
  replaceProductosInCache,
  invalidateProductos,
  invalidateVentas,
  invalidatePedidos,
  invalidatePaquetes,
  invalidateProveedores,
  invalidateHaciendas,
  invalidateUsuarios,
} from "./apiResources";
