/**
 * Almacén en memoria para respuestas GET de la API con deduplicación de peticiones en curso,
 * caducidad por clave (TTL) y control de versiones para evitar sobrescrituras obsoletas.
 */

const cacheEntries = new Map();
const inFlightRequests = new Map();
const keyVersions = new Map();

const getVersion = (key) => keyVersions.get(key) ?? 0;

const bumpVersion = (key) => {
  const next = getVersion(key) + 1;
  keyVersions.set(key, next);
  return next;
};

/**
 * Obtiene un recurso desde caché si sigue vigente o ejecuta la función de carga compartiendo
 * una sola promesa cuando existen múltiples llamadas concurrentes para la misma clave.
 *
 * @template T
 * @param {string} key - Clave única del recurso en caché.
 * @param {() => Promise<T>} fetcher - Función asíncrona que obtiene el recurso del servidor.
 * @param {object} [options]
 * @param {number} [options.ttlMs=120000] - Tiempo de vigencia en milisegundos.
 * @param {boolean} [options.force=false] - Si es true, omite la caché y solicita datos frescos.
 * @returns {Promise<T>}
 */
export const getOrFetch = async (key, fetcher, { ttlMs = 120000, force = false } = {}) => {
  if (!force) {
    const existing = cacheEntries.get(key);
    if (existing) {
      const effectiveTtl = ttlMs ?? existing.ttlMs;
      if (Date.now() - existing.fetchedAt < effectiveTtl) {
        return existing.data;
      }
    }

    const pending = inFlightRequests.get(key);
    if (pending) {
      return pending.promise;
    }
  }

  const requestVersion = getVersion(key);
  const promise = Promise.resolve()
    .then(() => fetcher())
    .then((data) => {
      // Solo guarda en caché si la clave no fue invalidada ni modificada mientras viajaba la petición
      if (getVersion(key) === requestVersion) {
        cacheEntries.set(key, {
          data,
          fetchedAt: Date.now(),
          ttlMs,
        });
      }
      return data;
    })
    .finally(() => {
      const currentPending = inFlightRequests.get(key);
      if (currentPending && currentPending.promise === promise) {
        inFlightRequests.delete(key);
      }
    });

  inFlightRequests.set(key, { promise, version: requestVersion });
  return promise;
};

/**
 * Consulta síncronamente el valor vigente en caché sin disparar peticiones de red.
 *
 * @template T
 * @param {string} key - Clave del recurso.
 * @param {number} [ttlMs] - Vigencia opcional a validar.
 * @returns {T|undefined}
 */
export const peekCache = (key, ttlMs) => {
  const entry = cacheEntries.get(key);
  if (!entry) return undefined;
  const effectiveTtl = ttlMs ?? entry.ttlMs;
  if (Date.now() - entry.fetchedAt >= effectiveTtl) {
    return undefined;
  }
  return entry.data;
};

/**
 * Actualiza directamente una entrada en caché tras una mutación confirmada por el servidor.
 * Incrementa la versión de la clave para descartar respuestas previas aún en vuelo.
 *
 * @template T
 * @param {string} key - Clave del recurso.
 * @param {T | ((prev: T) => T)} dataOrUpdater - Nuevo valor o función transformadora.
 * @param {object} [options]
 * @param {number} [options.ttlMs=120000] - Vigencia en milisegundos si se crea una entrada nueva.
 */
export const setCacheData = (key, dataOrUpdater, { ttlMs = 120000 } = {}) => {
  const existing = cacheEntries.get(key);
  bumpVersion(key);
  inFlightRequests.delete(key);

  if (typeof dataOrUpdater === "function") {
    if (!existing) return;
    const nextData = dataOrUpdater(existing.data);
    cacheEntries.set(key, {
      data: nextData,
      fetchedAt: Date.now(),
      ttlMs: existing.ttlMs ?? ttlMs,
    });
    return;
  }

  cacheEntries.set(key, {
    data: dataOrUpdater,
    fetchedAt: Date.now(),
    ttlMs: existing?.ttlMs ?? ttlMs,
  });
};

/**
 * Invalida una o varias claves de caché descartando tanto sus datos almacenados como
 * cualquier petición en curso asociada.
 *
 * @param {string|string[]} keys - Clave o arreglo de claves a invalidar.
 */
export const invalidateCache = (keys) => {
  const list = Array.isArray(keys) ? keys : [keys];
  list.forEach((key) => {
    bumpVersion(key);
    cacheEntries.delete(key);
    inFlightRequests.delete(key);
  });
};

/**
 * Limpia por completo toda la caché de API (útil al cerrar sesión, iniciar sesión o restaurar respaldos).
 */
export const clearApiCache = () => {
  const allKeys = new Set([
    ...cacheEntries.keys(),
    ...inFlightRequests.keys(),
    ...keyVersions.keys(),
  ]);
  allKeys.forEach((key) => bumpVersion(key));
  cacheEntries.clear();
  inFlightRequests.clear();
};
