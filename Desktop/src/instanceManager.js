import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const VALID_HOST_MODES = ["standalone", "server"];

/**
 * Normaliza el nombre del sistema a un identificador seguro para nombres de carpeta y base de datos SQLite.
 *
 * @param {string} name - Nombre comercial o de sistema definido por el usuario.
 * @returns {string}
 */
export function slugifySystemName(name) {
  const clean = String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return clean || "tienda";
}

/**
 * Construye el nombre de archivo SQLite siguiendo la convención única por instancia:
 * vendra_<slug-sistema>_<sufijo-unico>.sqlite
 *
 * @param {string} systemName - Nombre del sistema.
 * @param {string} [shortId] - Sufijo hexadecimal único opcional.
 * @returns {{ slug: string, shortId: string, instanceId: string, dbFilename: string }}
 */
export function buildInstanceIdentifiers(systemName, shortId) {
  const slug = slugifySystemName(systemName);
  const suffix = shortId || crypto.randomBytes(3).toString("hex");
  const instanceId = `${slug}-${suffix}`;
  const dbFilename = `vendra_${slug}_${suffix}.sqlite`;
  return { slug, shortId: suffix, instanceId, dbFilename };
}

/**
 * Administra múltiples instancias aisladas (standalone y server) en la misma computadora,
 * asignando a cada una su propio directorio de datos, archivo SQLite con nombre único y puerto sugerido.
 */
export class InstanceManager {
  /**
   * @param {string} userDataDir - Directorio raíz de datos de escritorio.
   */
  constructor(userDataDir) {
    this.userDataDir = userDataDir;
    this.instancesRoot = path.join(userDataDir, "instances");
    this.registryPath = path.join(userDataDir, "instances.json");
    fs.mkdirSync(this.instancesRoot, { recursive: true });
  }

  /**
   * Lee el registro de instancias locales y el identificador de la última instancia activa.
   *
   * @returns {{ activeInstanceId: string|null, instances: Array<object> }}
   */
  readRegistry() {
    try {
      if (fs.existsSync(this.registryPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.registryPath, "utf8"));
        const list = Array.isArray(parsed.instances) ? parsed.instances : [];
        return {
          activeInstanceId: typeof parsed.activeInstanceId === "string" ? parsed.activeInstanceId : null,
          instances: list,
        };
      }
    } catch {
      // Continuar con registro vacío si el archivo estuviera dañado.
    }
    return { activeInstanceId: null, instances: [] };
  }

  /**
   * Persiste el registro de instancias en disco.
   *
   * @param {{ activeInstanceId: string|null, instances: Array<object> }} data
   */
  writeRegistry(data) {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    fs.writeFileSync(this.registryPath, JSON.stringify(data, null, 2), "utf8");
  }

  /**
   * Lista todas las instancias locales registradas ordenadas por última utilización.
   *
   * @param {{ mode?: "standalone"|"server" }} [filter] - Filtro opcional por modo.
   * @returns {Array<object>}
   */
  listInstances(filter = {}) {
    const { instances } = this.readRegistry();
    const filtered = filter.mode
      ? instances.filter((inst) => inst.mode === filter.mode)
      : instances;
    return filtered.sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0));
  }

  /**
   * Obtiene una instancia específica por ID.
   *
   * @param {string} instanceId - ID único de instancia.
   * @returns {object|null}
   */
  getInstance(instanceId) {
    if (!instanceId) return null;
    return this.readRegistry().instances.find((inst) => inst.id === instanceId) || null;
  }

  /**
   * Resuelve la instancia activa por defecto para el modo actual (o null si es el primer inicio).
   *
   * @param {"standalone"|"server"} [mode] - Modo actual si se desea filtrar.
   * @returns {object|null}
   */
  getActiveInstance(mode) {
    const registry = this.readRegistry();
    if (registry.activeInstanceId) {
      const found = registry.instances.find((i) => i.id === registry.activeInstanceId);
      if (found && (!mode || found.mode === mode)) {
        return found;
      }
    }
    const matching = this.listInstances(mode ? { mode } : {});
    return matching[0] || null;
  }

  /**
   * Asigna el siguiente puerto sugerido no ocupado por otra instancia en modo servidor.
   *
   * @param {Array<object>} existingInstances - Instancias ya registradas.
   * @returns {number}
   */
  allocateNextServerPort(existingInstances) {
    const used = new Set(
      existingInstances
        .filter((i) => i.mode === "server" && Number.isInteger(i.preferredPort))
        .map((i) => i.preferredPort)
    );
    let port = 8000;
    while (used.has(port)) {
      port++;
    }
    return port;
  }

  /**
   * Registra una nueva instancia aislada con directorio propio y base de datos SQLite única.
   *
   * @param {object} params
   * @param {string} params.systemName - Nombre del sistema o tienda.
   * @param {"standalone"|"server"} params.mode - Modo de operación de la instancia.
   * @param {string} [params.serverName] - Nombre visible en red local para modo servidor.
   * @returns {object} Metadatos completos de la instancia creada.
   */
  createInstance({ systemName, mode, serverName }) {
    const cleanName = String(systemName || "").trim();
    if (!cleanName) {
      throw new Error("El nombre del sistema es obligatorio.");
    }
    const safeMode = VALID_HOST_MODES.includes(mode) ? mode : "standalone";
    const registry = this.readRegistry();

    let ids = buildInstanceIdentifiers(cleanName);
    while (registry.instances.some((inst) => inst.id === ids.instanceId || inst.dbFilename === ids.dbFilename)) {
      ids = buildInstanceIdentifiers(cleanName);
    }

    const dataDir = path.join(this.instancesRoot, ids.instanceId);
    const dbPath = path.join(dataDir, ids.dbFilename);
    fs.mkdirSync(dataDir, { recursive: true });

    const now = Date.now();
    const record = {
      id: ids.instanceId,
      systemName: cleanName,
      serverName: String(serverName || cleanName).trim() || cleanName,
      mode: safeMode,
      dbFilename: ids.dbFilename,
      dataDir,
      dbPath,
      preferredPort: safeMode === "server" ? this.allocateNextServerPort(registry.instances) : 0,
      createdAt: now,
      lastUsedAt: now,
    };

    registry.instances.push(record);
    registry.activeInstanceId = record.id;
    this.writeRegistry(registry);

    return record;
  }

  /**
   * Marca una instancia como la activa actual y actualiza su marca de último uso.
   *
   * @param {string} instanceId - Identificador de instancia.
   * @returns {object}
   */
  setActiveInstance(instanceId) {
    const registry = this.readRegistry();
    const target = registry.instances.find((inst) => inst.id === instanceId);
    if (!target) {
      throw new Error("Instancia no encontrada.");
    }
    target.lastUsedAt = Date.now();
    registry.activeInstanceId = target.id;
    this.writeRegistry(registry);
    return target;
  }

  /**
   * Actualiza los nombres mostrados de una instancia en el registro local (por ejemplo tras editar branding).
   *
   * @param {string} instanceId - ID de instancia.
   * @param {{ systemName?: string, serverName?: string }} patch - Nuevos nombres.
   */
  syncInstanceNames(instanceId, patch) {
    const registry = this.readRegistry();
    const target = registry.instances.find((inst) => inst.id === instanceId);
    if (!target) return;
    if (patch.systemName) target.systemName = patch.systemName;
    if (patch.serverName) target.serverName = patch.serverName;
    this.writeRegistry(registry);
  }
}
