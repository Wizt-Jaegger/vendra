import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { startServer } from "../../Backend/server/src/index.js";
import { DesktopConfigStore } from "../src/configStore.js";
import {
  LanClientBrowser,
  LanServerAnnouncer,
  ServerHeartbeatMonitor,
} from "../src/lanDiscovery.js";

describe("Desktop LAN Discovery, ConfigStore y Heartbeat de Desconexión", () => {
  let tmpRoot;
  let serverInstance;
  let announcer;
  let browser;

  before(async () => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vendra-desktop-test-"));
    serverInstance = await startServer({
      port: 0,
      host: "127.0.0.1",
      dataDir: path.join(tmpRoot, "server-data"),
      jwtSecret: "desktop-test-jwt-secret-1234567890",
    });

    serverInstance.dbManager.connection
      .prepare("UPDATE store_settings SET server_name = ?, store_name = ? WHERE id = 1")
      .run("Caja Principal Demo", "Tienda Demo Norte");
  });

  after(async () => {
    if (browser) await browser.stop();
    if (announcer) await announcer.stop();
    if (serverInstance) await serverInstance.close();
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("1. DesktopConfigStore persiste y valida modos standalone, server y client", () => {
    const store = new DesktopConfigStore(path.join(tmpRoot, "cfg"));
    assert.deepEqual(store.load(), { mode: "standalone", port: 8000 });

    store.save({ mode: "server", port: 8123 });
    assert.deepEqual(store.load(), { mode: "server", port: 8123 });

    store.save({ mode: "invalido", port: -5 });
    assert.deepEqual(store.load(), { mode: "server", port: 8123 });
  });

  it("2. Descubrimiento UDP LAN por nombre de servidor y poda al apagar servidor", async () => {
    const discoveryPort = 45234;

    announcer = new LanServerAnnouncer({
      discoveryPort,
      intervalMs: 400,
      broadcastHost: "127.0.0.1",
      getInfo: () => {
        const row = serverInstance.dbManager.connection
          .prepare("SELECT server_name, store_name FROM store_settings WHERE id = 1")
          .get();
        return {
          serverName: row.server_name,
          storeName: row.store_name,
          port: serverInstance.port,
        };
      },
    });
    await announcer.start();

    let discoveredList = [];
    browser = new LanClientBrowser({
      discoveryPort,
      probeIntervalMs: 300,
      staleMs: 900,
      probeHost: "127.0.0.1",
      onChange: (servers) => {
        discoveredList = servers;
      },
    });
    await browser.start();

    // Esperar a que el cliente reciba el anuncio UDP
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.equal(discoveredList.length, 1);
    assert.equal(discoveredList[0].serverName, "Caja Principal Demo");
    assert.equal(discoveredList[0].storeName, "Tienda Demo Norte");
    assert.equal(discoveredList[0].port, serverInstance.port);

    // Detener anunciador y verificar que pruneStale elimina el servidor inactivo
    await announcer.stop();
    announcer = null;
    await new Promise((resolve) => setTimeout(resolve, 1100));
    browser.pruneStale();
    assert.equal(browser.getServers().length, 0);
  });

  it("3. ServerHeartbeatMonitor detecta caída del servidor y dispara onDisconnect inmediatamente", async () => {
    let healthyCount = 0;
    let disconnectedReason = null;

    const monitor = new ServerHeartbeatMonitor({
      serverUrl: `http://127.0.0.1:${serverInstance.port}`,
      intervalMs: 250,
      timeoutMs: 400,
      maxFailures: 2,
      onHealth: () => {
        healthyCount++;
      },
      onDisconnect: (reason) => {
        disconnectedReason = reason;
      },
    });

    monitor.start();
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.ok(healthyCount >= 1, "Debe recibir al menos un latido exitoso antes del cierre.");

    // Apagar servidor y comprobar disparo de desconexión
    await serverInstance.close();
    serverInstance = null;

    await new Promise((resolve) => setTimeout(resolve, 900));
    monitor.stop();
    assert.ok(disconnectedReason, "Debe disparar onDisconnect cuando el servidor deja de responder.");
  });
});
