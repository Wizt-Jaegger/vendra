import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { app, BrowserWindow, ipcMain, shell } from "electron";
import { DesktopConfigStore } from "./configStore.js";
import { InstanceManager } from "./instanceManager.js";
import {
  getLocalIpv4Addresses,
  LanClientBrowser,
  LanServerAnnouncer,
  ServerHeartbeatMonitor,
} from "./lanDiscovery.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESKTOP_ROOT = path.resolve(__dirname, "..");

let mainWindow = null;
let backendInstance = null;
let lanAnnouncer = null;
let lanBrowser = null;
let heartbeatMonitor = null;
let activeMode = "standalone";
let activeServerUrl = null;
let activeInstance = null;
let configStore = null;
let instanceManager = null;

/**
 * Permite ejecutar múltiples perfiles independientes en la misma máquina vía --profile=<nombre> o DESKTOP_PROFILE.
 */
function applyCustomProfileDirIfRequested() {
  const argProfile = process.argv.find((a) => a.startsWith("--profile="))?.slice(10);
  const profile = (argProfile || process.env.DESKTOP_PROFILE || "").trim();
  if (profile) {
    const safeProfile = profile.replace(/[^a-zA-Z0-9_-]/g, "_");
    app.setPath("userData", path.join(app.getPath("appData"), `vendra-pos-${safeProfile}`));
  }
}

/**
 * Resuelve las rutas del backend Node, del build de React y del ícono de ventana.
 *
 * @returns {{ backendEntry: string, frontendDist: string, appIcon: string }}
 */
function resolveRuntimePaths() {
  if (app.isPackaged) {
    return {
      backendEntry: path.join(process.resourcesPath, "backend", "src", "index.js"),
      frontendDist: path.join(process.resourcesPath, "frontend-dist"),
      appIcon: path.join(process.resourcesPath, "icon.png"),
    };
  }
  return {
    backendEntry: path.resolve(DESKTOP_ROOT, "../Backend/server/src/index.js"),
    frontendDist: path.resolve(DESKTOP_ROOT, "../Frontend/frontend/dist"),
    appIcon: path.join(DESKTOP_ROOT, "build", "icon.png"),
  };
}

/**
 * Determina el modo de operación inicial respetando APP_MODE cuando está fijado en la distribución.
 *
 * @returns {{ mode: "standalone"|"server"|"client", pinned: boolean }}
 */
function resolveInitialMode() {
  const envMode = (process.env.APP_MODE || "").trim().toLowerCase();
  if (["standalone", "server", "client"].includes(envMode)) {
    return { mode: envMode, pinned: true };
  }
  const buildModePath = path.join(__dirname, "build-mode.json");
  if (fs.existsSync(buildModePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(buildModePath, "utf8"));
      if (["standalone", "server", "client"].includes(parsed?.mode)) {
        return { mode: parsed.mode, pinned: Boolean(parsed.pinned) };
      }
    } catch {
      // Ignorar si build-mode.json no es válido.
    }
  }
  const saved = configStore.load({ defaultMode: "standalone" });
  return { mode: saved.mode, pinned: false };
}

/**
 * Detiene servicios activos (servidor embebido, anunciador LAN, escáner y monitor de latido).
 */
async function stopRuntimeServices() {
  if (heartbeatMonitor) {
    heartbeatMonitor.stop();
    heartbeatMonitor = null;
  }
  if (lanAnnouncer) {
    await lanAnnouncer.stop();
    lanAnnouncer = null;
  }
  if (lanBrowser) {
    await lanBrowser.stop();
    lanBrowser = null;
  }
  if (backendInstance) {
    await backendInstance.close();
    backendInstance = null;
  }
  activeServerUrl = null;
  activeInstance = null;
}

/**
 * Inicia el servidor embebido Node+SQLite para una instancia específica con base de datos aislada
 * y selección automática de puerto libre ante conflictos en la misma máquina.
 *
 * @param {object} instanceRecord - Registro de instancia proveniente de InstanceManager.
 */
async function startEmbeddedInstance(instanceRecord) {
  const { backendEntry } = resolveRuntimePaths();
  const { startServer } = await import(pathToFileURL(backendEntry).href);

  const isLanServer = instanceRecord.mode === "server";
  const host = isLanServer ? "0.0.0.0" : "127.0.0.1";
  const preferredPort = isLanServer ? (instanceRecord.preferredPort || 8000) : 0;

  backendInstance = await startServer({
    host,
    port: preferredPort,
    allowPortFallback: true,
    dataDir: instanceRecord.dataDir,
    dbPath: instanceRecord.dbPath,
  });

  activeMode = instanceRecord.mode;
  activeInstance = instanceRecord;
  activeServerUrl = `http://127.0.0.1:${backendInstance.port}`;
  configStore.save({ mode: instanceRecord.mode, port: backendInstance.port });

  if (isLanServer) {
    lanAnnouncer = new LanServerAnnouncer({
      getInfo: () => {
        try {
          const row = backendInstance.dbManager.connection
            .prepare("SELECT server_name, store_name FROM store_settings WHERE id = 1")
            .get();
          return {
            serverName: row?.server_name || instanceRecord.serverName || "Vendra Server",
            storeName: row?.store_name || instanceRecord.systemName || "Vendra",
            port: backendInstance.port,
            version: app.getVersion(),
          };
        } catch {
          return {
            serverName: instanceRecord.serverName || "Vendra Server",
            storeName: instanceRecord.systemName || "Vendra",
            port: backendInstance.port,
            version: app.getVersion(),
          };
        }
      },
    });
    await lanAnnouncer.start();
  }
}

/**
 * Inicia el escáner UDP de red local para el modo cliente genérico sin crear base de datos local.
 */
async function startClientDiscovery() {
  activeMode = "client";
  configStore.save({ mode: "client" });
  lanBrowser = new LanClientBrowser({
    onChange: (servers) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:lan-servers-updated", servers);
      }
    },
  });
  await lanBrowser.start();
}

/**
 * Inicia el monitoreo de conexión activa en modo cliente; al perder el servidor notifica al renderer.
 *
 * @param {string} serverUrl - URL base del servidor seleccionado.
 */
function attachClientHeartbeat(serverUrl) {
  if (heartbeatMonitor) {
    heartbeatMonitor.stop();
  }
  activeServerUrl = serverUrl;
  heartbeatMonitor = new ServerHeartbeatMonitor({
    serverUrl,
    onHealth: (health) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:server-health", health);
      }
    },
    onDisconnect: (reason) => {
      activeServerUrl = null;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:server-disconnected", { reason });
      }
    },
  });
  heartbeatMonitor.start();
}

/**
 * Construye el estado actual de escritorio para el renderer.
 *
 * @returns {object}
 */
function buildAppInfo() {
  let serverName = activeInstance?.serverName || "Vendra Server";
  let needsInitialAdmin = false;

  if (backendInstance) {
    try {
      const db = backendInstance.dbManager.connection;
      const row = db.prepare("SELECT server_name, store_name FROM store_settings WHERE id = 1").get();
      if (row?.server_name) serverName = row.server_name;
      const userCount = db.prepare("SELECT COUNT(*) AS total FROM users").get()?.total ?? 0;
      needsInitialAdmin = userCount === 0;
    } catch {
      // Ignorar errores transitorios durante reinicio de base de datos.
    }
  }

  const { pinned: modePinned } = resolveInitialMode();

  return {
    mode: activeMode,
    modePinned,
    needsFirstRunWizard: activeMode !== "client" && !activeInstance,
    needsInitialAdmin,
    instance: activeInstance
      ? {
          id: activeInstance.id,
          systemName: activeInstance.systemName,
          serverName,
          mode: activeInstance.mode,
          dbFilename: activeInstance.dbFilename,
        }
      : null,
    instancesCount: instanceManager ? instanceManager.listInstances().length : 0,
    serverUrl: activeServerUrl,
    serverPort: backendInstance?.port || null,
    serverName,
    lanIps: getLocalIpv4Addresses(),
    version: app.getVersion(),
  };
}

/**
 * Crea la ventana principal cargando el frontend de Vite en desarrollo o dist/index.html en producción.
 */
async function createMainWindow() {
  const { frontendDist, appIcon } = resolveRuntimePaths();
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  const resolvedIcon = fs.existsSync(appIcon) ? appIcon : undefined;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: "Vendra",
    icon: resolvedIcon,
    backgroundColor: "#1e1f29",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url || url === "about:blank") {
      return { action: "allow" };
    }
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  mainWindow.on("focus", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.focus();
    }
  });

  mainWindow.on("show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.focus();
    }
  });

  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    const indexHtml = path.join(frontendDist, "index.html");
    if (!fs.existsSync(indexHtml)) {
      throw new Error(`No se encontró el build del frontend en ${indexHtml}`);
    }
    await mainWindow.loadFile(indexHtml);
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/**
 * Registra los manejadores IPC entre el frontend React y el proceso principal Electron.
 */
function registerIpcHandlers() {
  ipcMain.handle("desktop:get-app-info", () => buildAppInfo());

  ipcMain.handle("desktop:list-instances", () => {
    return instanceManager.listInstances().map((inst) => ({
      id: inst.id,
      systemName: inst.systemName,
      serverName: inst.serverName,
      mode: inst.mode,
      dbFilename: inst.dbFilename,
      createdAt: inst.createdAt,
      lastUsedAt: inst.lastUsedAt,
    }));
  });

  ipcMain.handle("desktop:create-and-start-instance", async (_event, payload) => {
    const mode = payload?.mode === "server" ? "server" : "standalone";
    const systemName = String(payload?.systemName || "").trim();
    const serverName = String(payload?.serverName || systemName).trim();

    if (!systemName) {
      throw new Error("El nombre del sistema es obligatorio.");
    }

    await stopRuntimeServices();
    const record = instanceManager.createInstance({
      systemName,
      serverName,
      mode,
    });
    await startEmbeddedInstance(record);

    let authResult = null;
    if (payload?.adminName && payload?.adminEmail && payload?.adminPassword) {
      const res = await fetch(`${activeServerUrl}/api/setup/initial-admin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: payload.adminName,
          email: payload.adminEmail,
          password: payload.adminPassword,
          password_confirmation: payload.adminPasswordConfirmation || payload.adminPassword,
          imagen: payload.adminAvatar || "user-icon-1.png",
          store_name: systemName,
          short_name: systemName.slice(0, 60),
          server_name: serverName,
          theme_mode: payload.themeMode || "dark",
          theme_preset: payload.themePreset || "dracula",
          accent_color: payload.accentColor || "#06b6d4",
          secondary_color: payload.accentColor || "#06b6d4",
          currency_code: payload.currencyCode || "MXN",
          currency_symbol: payload.currencySymbol || "$",
          currency_locale: payload.currencyLocale || "es-MX",
          currency_decimals: payload.currencyDecimals ?? 2,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        const errMsg = body?.errors
          ? Object.values(body.errors).flat().join(" ")
          : body?.error || "No se pudo crear el administrador inicial.";
        throw new Error(errMsg);
      }
      authResult = body;
    }

    return {
      appInfo: buildAppInfo(),
      serverUrl: activeServerUrl,
      auth: authResult,
    };
  });

  ipcMain.handle("desktop:select-instance", async (_event, instanceId) => {
    const record = instanceManager.setActiveInstance(instanceId);
    await stopRuntimeServices();
    await startEmbeddedInstance(record);
    return {
      appInfo: buildAppInfo(),
      serverUrl: activeServerUrl,
    };
  });

  ipcMain.handle("desktop:enter-client-mode", async () => {
    await stopRuntimeServices();
    await startClientDiscovery();
    return {
      appInfo: buildAppInfo(),
      lanServers: lanBrowser ? lanBrowser.getServers() : [],
    };
  });

  ipcMain.handle("desktop:get-lan-servers", () => {
    return lanBrowser ? lanBrowser.getServers() : [];
  });

  ipcMain.handle("desktop:scan-lan-now", () => {
    if (lanBrowser) {
      lanBrowser.probeNow();
      return lanBrowser.getServers();
    }
    return [];
  });

  ipcMain.handle("desktop:connect-server", async (_event, rawUrl) => {
    const cleanUrl = String(rawUrl || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\/[^/\s]+/i.test(cleanUrl)) {
      throw new Error("Dirección de servidor inválida.");
    }

    const res = await fetch(`${cleanUrl}/api/health`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`El servidor respondió con código ${res.status}.`);
    }
    const health = await res.json();
    if (health?.status !== "ok") {
      throw new Error("El destino no es un servidor compatible.");
    }

    attachClientHeartbeat(cleanUrl);
    return { serverUrl: cleanUrl, health };
  });

  ipcMain.handle("desktop:disconnect-server", () => {
    if (heartbeatMonitor) {
      heartbeatMonitor.stop();
      heartbeatMonitor = null;
    }
    activeServerUrl = null;
    return { disconnected: true };
  });

  ipcMain.handle("desktop:set-mode", async (_event, nextMode) => {
    if (!["standalone", "server", "client"].includes(nextMode)) {
      throw new Error("Modo de aplicación inválido.");
    }
    await stopRuntimeServices();
    activeMode = nextMode;
    configStore.save({ mode: nextMode });

    if (activeMode === "client") {
      await startClientDiscovery();
    } else {
      const existing = instanceManager.getActiveInstance(activeMode);
      if (existing) {
        await startEmbeddedInstance(existing);
      }
    }
    return buildAppInfo();
  });
}

if (process.platform === "linux") {
  if (!app.commandLine.hasSwitch("ozone-platform-hint") && !app.commandLine.hasSwitch("ozone-platform")) {
    app.commandLine.appendSwitch("ozone-platform-hint", "auto");
  }
  if (!app.commandLine.hasSwitch("enable-wayland-ime")) {
    app.commandLine.appendSwitch("enable-wayland-ime");
  }
}

applyCustomProfileDirIfRequested();

app.whenReady().then(async () => {
  const userDataDir = app.getPath("userData");
  configStore = new DesktopConfigStore(userDataDir);
  instanceManager = new InstanceManager(userDataDir);

  const { mode, pinned } = resolveInitialMode();
  activeMode = mode;

  registerIpcHandlers();

  if (activeMode === "client") {
    await startClientDiscovery();
  } else {
    const existing = instanceManager.getActiveInstance(pinned ? activeMode : undefined);
    if (existing) {
      await startEmbeddedInstance(existing);
    }
    // Si no existe ninguna instancia todavía, no se crea ninguna base genérica;
    // el renderer abrirá automáticamente /configuracion-inicial para crear la primera instancia y superAdmin.
  }

  await createMainWindow();

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on("window-all-closed", async () => {
  await stopRuntimeServices();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", async () => {
  await stopRuntimeServices();
});
