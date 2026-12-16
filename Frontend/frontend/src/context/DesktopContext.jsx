import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearApiCache } from "../cache";
import { setApiUrl } from "../config";
import { useBranding } from "./brandingStore";
import { DesktopContext } from "./desktopStore";

/**
 * Proveedor de integración con Electron (modos standalone, server y client),
 * gestión de múltiples instancias aisladas, asistente de primer inicio y desconexión segura.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const DesktopProvider = ({ children }) => {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const { refreshBranding, clearRemoteBranding } = useBranding();
  const refreshBrandingRef = useRef(refreshBranding);
  refreshBrandingRef.current = refreshBranding;
  const clearRemoteBrandingRef = useRef(clearRemoteBranding);
  clearRemoteBrandingRef.current = clearRemoteBranding;

  const bridge = typeof window !== "undefined" ? window.desktopBridge : null;
  const isElectron = Boolean(bridge?.isElectron);

  const [mode, setMode] = useState("web");
  const [serverInfo, setServerInfo] = useState(null);
  const [instances, setInstances] = useState([]);
  const [lanServers, setLanServers] = useState([]);
  const [connectedServerUrl, setConnectedServerUrl] = useState(null);
  const [disconnectReason, setDisconnectReason] = useState("");
  const [ready, setReady] = useState(!isElectron);

  /**
   * Limpia sesión, caché, branding remoto y dirección del servidor en terminales cliente.
   */
  const wipeClientSession = useCallback((reason = "") => {
    clearApiCache();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setApiUrl(null);
    setConnectedServerUrl(null);
    clearRemoteBrandingRef.current();
    setDisconnectReason(reason);
    navigateRef.current("/conectar-servidor", { replace: true });
  }, []);

  /**
   * Recarga el listado de instancias locales registradas en Electron.
   */
  const refreshInstances = useCallback(async () => {
    if (!bridge?.listInstances) return [];
    const list = await bridge.listInstances();
    const safe = Array.isArray(list) ? list : [];
    setInstances(safe);
    return safe;
  }, [bridge]);

  useEffect(() => {
    if (!isElectron || !bridge) return;
    let active = true;

    Promise.all([bridge.getAppInfo(), bridge.listInstances ? bridge.listInstances() : []])
      .then(async ([info, instanceList]) => {
        if (!active) return;
        setMode(info.mode);
        setServerInfo(info);
        setInstances(Array.isArray(instanceList) ? instanceList : []);

        if (info.mode === "client") {
          setApiUrl(null);
          clearRemoteBrandingRef.current();
          const initialServers = await bridge.getLanServers();
          if (active) {
            setLanServers(Array.isArray(initialServers) ? initialServers : []);
            setReady(true);
            navigateRef.current("/conectar-servidor", { replace: true });
          }
          return;
        }

        if (info.needsFirstRunWizard) {
          setApiUrl(null);
          clearRemoteBrandingRef.current();
          setReady(true);
          navigateRef.current("/configuracion-inicial", { replace: true });
          return;
        }

        if (info.serverUrl) {
          setApiUrl(info.serverUrl);
          setConnectedServerUrl(info.serverUrl);
        }
        await refreshBrandingRef.current();
        if (active) {
          setReady(true);
          if (info.needsInitialAdmin) {
            navigateRef.current("/configuracion-inicial", { replace: true });
          }
        }
      })
      .catch(() => {
        if (active) setReady(true);
      });

    const unsubServers = bridge.onLanServersUpdated((servers) => {
      setLanServers(Array.isArray(servers) ? servers : []);
    });

    const unsubDisconnect = bridge.onServerDisconnected((payload) => {
      wipeClientSession(payload?.reason || "disconnected");
    });

    return () => {
      active = false;
      unsubServers?.();
      unsubDisconnect?.();
    };
  }, [bridge, isElectron, wipeClientSession]);

  /**
   * Crea una instancia aislada nueva, inicia su servidor SQLite y autentica al primer superAdmin.
   */
  const createAndStartInstance = useCallback(
    async (payload) => {
      if (!bridge?.createAndStartInstance) {
        throw new Error("Solo disponible en modo escritorio.");
      }
      const result = await bridge.createAndStartInstance(payload);
      setServerInfo(result.appInfo);
      setMode(result.appInfo.mode);
      setApiUrl(result.serverUrl);
      setConnectedServerUrl(result.serverUrl);
      await refreshInstances();

      clearApiCache();
      if (result.auth?.token && result.auth?.user) {
        localStorage.setItem("token", result.auth.token);
        localStorage.setItem("user", JSON.stringify(result.auth.user));
        await refreshBrandingRef.current();
        navigateRef.current("/reportes", { replace: true });
      } else {
        await refreshBrandingRef.current();
        navigateRef.current("/login", { replace: true });
      }
      return result;
    },
    [bridge, refreshInstances]
  );

  /**
   * Abre otra instancia ya registrada en esta computadora cambiando de base de datos sin conflictos.
   */
  const selectInstance = useCallback(
    async (instanceId) => {
      if (!bridge?.selectInstance) return;
      const result = await bridge.selectInstance(instanceId);
      clearApiCache();
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setServerInfo(result.appInfo);
      setMode(result.appInfo.mode);
      setApiUrl(result.serverUrl);
      setConnectedServerUrl(result.serverUrl);
      await refreshInstances();
      await refreshBrandingRef.current();
      if (result.appInfo?.needsInitialAdmin) {
        navigateRef.current("/configuracion-inicial", { replace: true });
      } else {
        navigateRef.current("/login", { replace: true });
      }
    },
    [bridge, refreshInstances]
  );

  /**
   * Cambia a modo Cliente LAN sin crear ninguna base de datos local.
   */
  const enterClientMode = useCallback(async () => {
    if (!bridge?.enterClientMode) {
      navigateRef.current("/conectar-servidor", { replace: true });
      return;
    }
    const result = await bridge.enterClientMode();
    clearApiCache();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setApiUrl(null);
    setConnectedServerUrl(null);
    clearRemoteBrandingRef.current();
    setServerInfo(result.appInfo);
    setMode("client");
    setLanServers(Array.isArray(result.lanServers) ? result.lanServers : []);
    navigateRef.current("/conectar-servidor", { replace: true });
  }, [bridge]);

  const scanLanNow = useCallback(async () => {
    if (!bridge) return [];
    const list = await bridge.scanLanNow();
    setLanServers(Array.isArray(list) ? list : []);
    return list;
  }, [bridge]);

  const connectToServer = useCallback(
    async (serverUrl) => {
      const cleanUrl = String(serverUrl || "").trim().replace(/\/+$/, "");
      if (bridge) {
        await bridge.connectToServer(cleanUrl);
      } else {
        const res = await fetch(`${cleanUrl}/api/health`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
      }

      clearApiCache();
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setApiUrl(cleanUrl);
      setConnectedServerUrl(cleanUrl);
      setDisconnectReason("");
      await refreshBrandingRef.current();
      navigateRef.current("/login", { replace: true });
    },
    [bridge]
  );

  const disconnectFromServer = useCallback(async () => {
    if (bridge) {
      await bridge.disconnectFromServer();
    }
    wipeClientSession("");
  }, [bridge, wipeClientSession]);

  const value = useMemo(
    () => ({
      isElectron,
      mode,
      ready,
      serverInfo,
      instances,
      lanServers,
      connectedServerUrl,
      disconnectReason,
      clearDisconnectReason: () => setDisconnectReason(""),
      refreshInstances,
      createAndStartInstance,
      selectInstance,
      enterClientMode,
      scanLanNow,
      connectToServer,
      disconnectFromServer,
    }),
    [
      isElectron,
      mode,
      ready,
      serverInfo,
      instances,
      lanServers,
      connectedServerUrl,
      disconnectReason,
      refreshInstances,
      createAndStartInstance,
      selectInstance,
      enterClientMode,
      scanLanNow,
      connectToServer,
      disconnectFromServer,
    ]
  );

  if (isElectron && !ready) {
    return (
      <DesktopContext.Provider value={value}>
        <div
          style={{
            minHeight: "100vh",
            background: "var(--bg-app)",
            color: "var(--text-primary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-sans)",
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "3px solid var(--border-subtle)",
              borderTopColor: "var(--accent)",
              animation: "spin 0.8s linear infinite",
            }}
          />
        </div>
      </DesktopContext.Provider>
    );
  }

  return <DesktopContext.Provider value={value}>{children}</DesktopContext.Provider>;
};
