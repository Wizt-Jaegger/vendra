const { contextBridge, ipcRenderer } = require("electron");

/**
 * Puente seguro expuesto al renderer de React mediante contextBridge (compatible con sandbox: true).
 * Expone gestión de instancias aisladas, asistente de primer inicio, descubrimiento LAN y desconexión.
 */
contextBridge.exposeInMainWorld("desktopBridge", {
  isElectron: true,
  getAppInfo: () => ipcRenderer.invoke("desktop:get-app-info"),
  listInstances: () => ipcRenderer.invoke("desktop:list-instances"),
  createAndStartInstance: (payload) => ipcRenderer.invoke("desktop:create-and-start-instance", payload),
  selectInstance: (instanceId) => ipcRenderer.invoke("desktop:select-instance", instanceId),
  enterClientMode: () => ipcRenderer.invoke("desktop:enter-client-mode"),
  getLanServers: () => ipcRenderer.invoke("desktop:get-lan-servers"),
  scanLanNow: () => ipcRenderer.invoke("desktop:scan-lan-now"),
  connectToServer: (serverUrl) => ipcRenderer.invoke("desktop:connect-server", serverUrl),
  disconnectFromServer: () => ipcRenderer.invoke("desktop:disconnect-server"),
  setMode: (mode) => ipcRenderer.invoke("desktop:set-mode", mode),
  onLanServersUpdated: (callback) => {
    const handler = (_event, servers) => callback(servers);
    ipcRenderer.on("desktop:lan-servers-updated", handler);
    return () => ipcRenderer.removeListener("desktop:lan-servers-updated", handler);
  },
  onServerDisconnected: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop:server-disconnected", handler);
    return () => ipcRenderer.removeListener("desktop:server-disconnected", handler);
  },
  onServerHealth: (callback) => {
    const handler = (_event, health) => callback(health);
    ipcRenderer.on("desktop:server-health", handler);
    return () => ipcRenderer.removeListener("desktop:server-health", handler);
  },
});
