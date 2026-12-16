import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { startServer } from "../../Backend/server/src/index.js";
import { InstanceManager, slugifySystemName } from "../src/instanceManager.js";

describe("InstanceManager — Múltiples instancias aisladas y primer arranque sin usuarios", () => {
  let tmpRoot;
  let manager;
  let serverA;
  let serverB;

  before(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vendra-instances-test-"));
    manager = new InstanceManager(tmpRoot);
  });

  after(async () => {
    if (serverA) await serverA.close();
    if (serverB) await serverB.close();
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("1. Genera nombres de base de datos únicos incluso para instancias con el mismo nombre", () => {
    assert.equal(slugifySystemName("Abarrotes Doña María #1"), "abarrotes-dona-maria-1");

    const inst1 = manager.createInstance({
      systemName: "Mi Tienda",
      serverName: "Caja Norte",
      mode: "server",
    });
    const inst2 = manager.createInstance({
      systemName: "Mi Tienda",
      serverName: "Caja Sur",
      mode: "standalone",
    });

    assert.notEqual(inst1.id, inst2.id);
    assert.notEqual(inst1.dbFilename, inst2.dbFilename);
    assert.notEqual(inst1.dbPath, inst2.dbPath);
    assert.match(inst1.dbFilename, /^vendra_mi-tienda_[0-9a-f]{6}\.sqlite$/);
    assert.match(inst2.dbFilename, /^vendra_mi-tienda_[0-9a-f]{6}\.sqlite$/);
    assert.equal(manager.listInstances().length, 2);

    manager.setActiveInstance(inst1.id);
    assert.equal(manager.getActiveInstance().id, inst1.id);
  });

  it("2. Ejecuta dos servidores simultáneos en la misma PC con puertos sin conflicto y setup inicial atómico", async () => {
    const instA = manager.createInstance({
      systemName: "Tienda Alfa",
      serverName: "Servidor Alfa",
      mode: "server",
    });
    const instB = manager.createInstance({
      systemName: "Tienda Beta",
      serverName: "Servidor Beta",
      mode: "server",
    });

    // Arrancar el primero en un puerto libre y forzar al segundo a intentar el mismo puerto con fallback
    serverA = await startServer({
      host: "127.0.0.1",
      port: 0,
      allowPortFallback: true,
      dataDir: instA.dataDir,
      dbPath: instA.dbPath,
    });

    serverB = await startServer({
      host: "127.0.0.1",
      port: serverA.port,
      allowPortFallback: true,
      dataDir: instB.dataDir,
      dbPath: instB.dbPath,
    });

    assert.notEqual(serverA.port, serverB.port);
    assert.ok(fs.existsSync(instA.dbPath));
    assert.ok(fs.existsSync(instB.dbPath));

    const baseA = `http://127.0.0.1:${serverA.port}`;
    const baseB = `http://127.0.0.1:${serverB.port}`;

    // Ambas instancias nuevas reportan needs_initial_setup: true y su propio db_filename
    const statusA = await (await fetch(`${baseA}/api/setup/status`)).json();
    const statusB = await (await fetch(`${baseB}/api/setup/status`)).json();
    assert.equal(statusA.needs_initial_setup, true);
    assert.equal(statusB.needs_initial_setup, true);
    assert.equal(statusA.db_filename, instA.dbFilename);
    assert.equal(statusB.db_filename, instB.dbFilename);

    // Completar primer inicio atómico en Alfa y Beta con administradores y marcas distintas
    const setupA = await fetch(`${baseA}/api/setup/initial-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: "Admin Alfa",
        email: "alfa@tienda.local",
        password: "password123",
        password_confirmation: "password123",
        store_name: "Tienda Alfa",
        server_name: "Servidor Alfa",
        currency_code: "MXN",
        currency_symbol: "$",
        theme_mode: "dark",
      }),
    });
    assert.equal(setupA.status, 201);
    const bodyA = await setupA.json();
    assert.equal(bodyA.user.rol, "superAdmin");
    assert.equal(bodyA.branding.store_name, "Tienda Alfa");
    assert.equal(bodyA.branding.server_name, "Servidor Alfa");

    const setupB = await fetch(`${baseB}/api/setup/initial-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: "Admin Beta",
        email: "beta@tienda.local",
        password: "password456",
        password_confirmation: "password456",
        store_name: "Tienda Beta",
        server_name: "Servidor Beta",
        currency_code: "USD",
        currency_symbol: "US$",
        theme_mode: "light",
      }),
    });
    assert.equal(setupB.status, 201);
    const bodyB = await setupB.json();
    assert.equal(bodyB.branding.store_name, "Tienda Beta");
    assert.equal(bodyB.branding.currency_code, "USD");
    assert.equal(bodyB.branding.theme_mode, "light");

    // Verificar aislamiento total: Alfa no acepta usuario de Beta y viceversa
    const crossLogin = await fetch(`${baseA}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "beta@tienda.local", password: "password456" }),
    });
    assert.equal(crossLogin.status, 401);

    // Verificar que respaldo (.backup) funciona correctamente con archivo SQLite de nombre personalizado
    const dlBackup = await fetch(`${baseA}/api/backup/download`, {
      headers: { Authorization: `Bearer ${bodyA.token}` },
    });
    assert.equal(dlBackup.status, 200);
    const backupBuf = Buffer.from(await dlBackup.arrayBuffer());

    const fd = new FormData();
    fd.append("backup_file", new Blob([backupBuf]), "alfa.backup");
    const restoreRes = await fetch(`${baseA}/api/backup/restore`, {
      method: "POST",
      headers: { Authorization: `Bearer ${bodyA.token}` },
      body: fd,
    });
    assert.equal(restoreRes.status, 200);
  });
});
