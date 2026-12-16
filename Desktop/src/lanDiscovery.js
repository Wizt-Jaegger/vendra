import crypto from "node:crypto";
import dgram from "node:dgram";
import os from "node:os";

export const DEFAULT_DISCOVERY_PORT = 41234;
const PROTOCOL_APP_ID = "vendra-pos-lan-v1";

/**
 * Obtiene las direcciones IPv4 activas de red local (excluyendo loopback) para difusión y diagnóstico.
 *
 * @returns {string[]}
 */
export function getLocalIpv4Addresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const entries of Object.values(interfaces)) {
    for (const info of entries || []) {
      if (info.family === "IPv4" && !info.internal && info.address) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

/**
 * Calcula las direcciones de broadcast IPv4 para las interfaces locales activas.
 *
 * @returns {string[]}
 */
function getBroadcastTargets() {
  const targets = new Set(["255.255.255.255"]);
  const interfaces = os.networkInterfaces();

  for (const entries of Object.values(interfaces)) {
    for (const info of entries || []) {
      if (info.family !== "IPv4" || info.internal || !info.address || !info.netmask) {
        continue;
      }
      const ipParts = info.address.split(".").map(Number);
      const maskParts = info.netmask.split(".").map(Number);
      if (ipParts.length === 4 && maskParts.length === 4) {
        const bcast = ipParts.map((oct, i) => (oct | (~maskParts[i] & 255)) & 255).join(".");
        targets.add(bcast);
      }
    }
  }

  return Array.from(targets);
}

/**
 * Anunciador UDP ejecutado en Modo Servidor para publicar el nombre del servidor en la red local
 * y responder inmediatamente a sondas de descubrimiento enviadas por terminales cliente.
 */
export class LanServerAnnouncer {
  /**
   * @param {object} options
   * @param {() => { serverName: string, storeName: string, port: number, version?: string }} options.getInfo - Callback que devuelve los metadatos actuales del servidor.
   * @param {number} [options.discoveryPort=DEFAULT_DISCOVERY_PORT] - Puerto UDP de descubrimiento.
   * @param {number} [options.intervalMs=2000] - Intervalo de difusión periódica en milisegundos.
   * @param {string} [options.broadcastHost] - Destino de difusión opcional (útil en pruebas locales).
   */
  constructor({
    getInfo,
    discoveryPort = DEFAULT_DISCOVERY_PORT,
    intervalMs = 2000,
    broadcastHost = null,
  }) {
    this.getInfo = getInfo;
    this.discoveryPort = discoveryPort;
    this.intervalMs = intervalMs;
    this.broadcastHost = broadcastHost;
    this.serverId = crypto.randomUUID();
    this.socket = null;
    this.timer = null;
  }

  /**
   * Construye el paquete JSON de anuncio con el nombre de servidor y puerto HTTP vigentes.
   *
   * @returns {Buffer}
   */
  buildBeaconBuffer() {
    const info = this.getInfo();
    return Buffer.from(
      JSON.stringify({
        app: PROTOCOL_APP_ID,
        type: "ANNOUNCE",
        serverId: this.serverId,
        serverName: info.serverName || "Vendra Server",
        storeName: info.storeName || info.serverName || "Vendra",
        port: Number(info.port),
        version: info.version || "1.0.0",
        ips: getLocalIpv4Addresses(),
        timestamp: Date.now(),
      }),
      "utf8"
    );
  }

  /**
   * Inicia la escucha de sondas DISCOVER y las difusiones periódicas UDP.
   *
   * @returns {Promise<number>} Puerto UDP enlazado.
   */
  start() {
    return new Promise((resolve, reject) => {
      const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });
      this.socket = sock;

      sock.on("error", (err) => {
        if (!this.timer) {
          reject(err);
        }
      });

      sock.on("message", (msg, rinfo) => {
        try {
          const parsed = JSON.parse(msg.toString("utf8"));
          if (parsed?.app === PROTOCOL_APP_ID && parsed.type === "DISCOVER") {
            const beacon = this.buildBeaconBuffer();
            sock.send(beacon, rinfo.port, rinfo.address, () => {});
          }
        } catch {
          // Ignorar datagramas ajenos al protocolo.
        }
      });

      sock.bind(this.discoveryPort, () => {
        try {
          sock.setBroadcast(true);
        } catch {
          // Algunos entornos restringidos no permiten SO_BROADCAST; las respuestas directas siguen operando.
        }
        this.broadcastNow();
        this.timer = setInterval(() => this.broadcastNow(), this.intervalMs);
        resolve(sock.address().port);
      });
    });
  }

  /**
   * Emite una difusión inmediata del anuncio actual en la red local.
   */
  broadcastNow() {
    if (!this.socket) return;
    const beacon = this.buildBeaconBuffer();
    const targets = this.broadcastHost ? [this.broadcastHost] : getBroadcastTargets();
    for (const target of targets) {
      this.socket.send(beacon, this.discoveryPort, target, () => {});
    }
  }

  /**
   * Detiene la difusión y cierra el socket UDP.
   *
   * @returns {Promise<void>}
   */
  stop() {
    return new Promise((resolve) => {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (!this.socket) {
        resolve();
        return;
      }
      const sock = this.socket;
      this.socket = null;
      sock.close(() => resolve());
    });
  }
}

/**
 * Escáner UDP ejecutado en Modo Cliente para descubrir servidores Vendra en la red local
 * y mantener actualizada la lista en tiempo real eliminando nodos inactivos.
 */
export class LanClientBrowser {
  /**
   * @param {object} [options]
   * @param {number} [options.discoveryPort=DEFAULT_DISCOVERY_PORT] - Puerto UDP donde anuncian los servidores.
   * @param {number} [options.staleMs=6000] - Tiempo sin señal tras el cual un servidor se marca fuera de línea.
   * @param {number} [options.probeIntervalMs=2000] - Intervalo de envío de sondas DISCOVER.
   * @param {string} [options.probeHost] - Destino de sonda opcional (útil en pruebas locales).
   * @param {(servers: Array<object>) => void} [options.onChange] - Callback disparado cuando cambia la lista.
   */
  constructor({
    discoveryPort = DEFAULT_DISCOVERY_PORT,
    staleMs = 6000,
    probeIntervalMs = 2000,
    probeHost = null,
    onChange = null,
  } = {}) {
    this.discoveryPort = discoveryPort;
    this.staleMs = staleMs;
    this.probeIntervalMs = probeIntervalMs;
    this.probeHost = probeHost;
    this.onChange = onChange;
    this.servers = new Map();
    this.socket = null;
    this.probeTimer = null;
    this.pruneTimer = null;
  }

  /**
   * Devuelve la lista ordenada de servidores LAN activos actualmente.
   *
   * @returns {Array<{ serverId: string, serverName: string, storeName: string, host: string, port: number, url: string, version: string, lastSeen: number }>}
   */
  getServers() {
    return Array.from(this.servers.values()).sort((a, b) =>
      a.serverName.localeCompare(b.serverName)
    );
  }

  /**
   * Inicia el socket UDP de descubrimiento y dispara sondas periódicas.
   *
   * @returns {Promise<void>}
   */
  start() {
    return new Promise((resolve, reject) => {
      const sock = dgram.createSocket({ type: "udp4", reuseAddr: true });
      this.socket = sock;

      sock.on("error", (err) => {
        if (!this.probeTimer) {
          reject(err);
        }
      });

      sock.on("message", (msg, rinfo) => {
        try {
          const parsed = JSON.parse(msg.toString("utf8"));
          if (parsed?.app !== PROTOCOL_APP_ID || parsed.type !== "ANNOUNCE") {
            return;
          }
          const host = rinfo.address || parsed.ips?.[0];
          const port = Number(parsed.port);
          if (!host || !port) return;

          const key = parsed.serverId || `${host}:${port}`;
          const prev = this.servers.get(key);
          const entry = {
            serverId: key,
            serverName: String(parsed.serverName || "Vendra Server"),
            storeName: String(parsed.storeName || parsed.serverName || "Vendra"),
            host,
            port,
            url: `http://${host}:${port}`,
            version: String(parsed.version || "1.0.0"),
            lastSeen: Date.now(),
          };
          this.servers.set(key, entry);

          const changed =
            !prev ||
            prev.serverName !== entry.serverName ||
            prev.storeName !== entry.storeName ||
            prev.url !== entry.url;
          if (changed) {
            this.onChange?.(this.getServers());
          }
        } catch {
          // Ignorar paquetes no válidos.
        }
      });

      sock.bind(0, () => {
        try {
          sock.setBroadcast(true);
        } catch {
          // Ignorar si SO_BROADCAST no está habilitado.
        }
        this.probeNow();
        this.probeTimer = setInterval(() => this.probeNow(), this.probeIntervalMs);
        this.pruneTimer = setInterval(() => this.pruneStale(), Math.max(1000, Math.floor(this.staleMs / 2)));
        resolve();
      });
    });
  }

  /**
   * Envía una sonda DISCOVER a la red local para obtener respuesta inmediata de servidores activos.
   */
  probeNow() {
    if (!this.socket) return;
    const probe = Buffer.from(
      JSON.stringify({ app: PROTOCOL_APP_ID, type: "DISCOVER", timestamp: Date.now() }),
      "utf8"
    );
    const targets = this.probeHost ? [this.probeHost] : getBroadcastTargets();
    for (const target of targets) {
      this.socket.send(probe, this.discoveryPort, target, () => {});
    }
  }

  /**
   * Elimina servidores cuya última señal excedió el umbral staleMs.
   */
  pruneStale() {
    const now = Date.now();
    let removed = false;
    for (const [key, entry] of this.servers.entries()) {
      if (now - entry.lastSeen > this.staleMs) {
        this.servers.delete(key);
        removed = true;
      }
    }
    if (removed) {
      this.onChange?.(this.getServers());
    }
  }

  /**
   * Detiene las sondas y cierra el socket UDP del cliente.
   *
   * @returns {Promise<void>}
   */
  stop() {
    return new Promise((resolve) => {
      if (this.probeTimer) {
        clearInterval(this.probeTimer);
        this.probeTimer = null;
      }
      if (this.pruneTimer) {
        clearInterval(this.pruneTimer);
        this.pruneTimer = null;
      }
      if (!this.socket) {
        resolve();
        return;
      }
      const sock = this.socket;
      this.socket = null;
      sock.close(() => resolve());
    });
  }
}

/**
 * Monitor de latido HTTP (/api/health) para terminales cliente:
 * detecta pérdida de red o apagado del servidor y dispara onDisconnect de inmediato.
 */
export class ServerHeartbeatMonitor {
  /**
   * @param {object} options
   * @param {string} options.serverUrl - URL base http://host:puerto del servidor conectado.
   * @param {number} [options.intervalMs=3000] - Frecuencia del chequeo de salud.
   * @param {number} [options.timeoutMs=2000] - Tiempo máximo por intento.
   * @param {number} [options.maxFailures=2] - Fallos consecutivos antes de cortar la sesión.
   * @param {(health: object) => void} [options.onHealth] - Callback al recibir estado válido.
   * @param {(reason: string) => void} options.onDisconnect - Callback al perder conexión con el servidor.
   */
  constructor({
    serverUrl,
    intervalMs = 3000,
    timeoutMs = 2000,
    maxFailures = 2,
    onHealth = null,
    onDisconnect,
  }) {
    this.serverUrl = String(serverUrl || "").replace(/\/+$/, "");
    this.intervalMs = intervalMs;
    this.timeoutMs = timeoutMs;
    this.maxFailures = maxFailures;
    this.onHealth = onHealth;
    this.onDisconnect = onDisconnect;
    this.failures = 0;
    this.timer = null;
    this.stopped = false;
  }

  /**
   * Inicia el monitoreo periódico contra /api/health.
   */
  start() {
    this.stopped = false;
    this.failures = 0;
    this.checkNow();
    this.timer = setInterval(() => this.checkNow(), this.intervalMs);
  }

  /**
   * Ejecuta una verificación individual contra /api/health.
   */
  async checkNow() {
    if (this.stopped || !this.serverUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.serverUrl}/api/health`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data?.status !== "ok") {
        throw new Error("Estado de servidor inválido");
      }
      this.failures = 0;
      this.onHealth?.(data);
    } catch (err) {
      if (this.stopped) return;
      this.failures++;
      if (this.failures >= this.maxFailures) {
        this.stop();
        this.onDisconnect?.(err?.message || "Conexión perdida con el servidor.");
      }
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Detiene el monitor de latido.
   */
  stop() {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
