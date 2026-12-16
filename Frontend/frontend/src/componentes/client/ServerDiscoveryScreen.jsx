import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Link2,
  Moon,
  RefreshCw,
  Server,
  SlidersHorizontal,
  Sun,
  Wifi,
} from "lucide-react";
import { APP_IDENTITY } from "../../config/appIdentity";
import { useBranding } from "../../context/brandingStore";
import { useDesktop } from "../../context/desktopStore";
import { useLanguage } from "../../LanguageContext";
import { getDefaultAppLogoUrl } from "../../utils/assets";
import "./serverDiscovery.css";

/**
 * Pantalla genérica sin marca para terminales Cliente: descubre servidores en la red local
 * por nombre y permite conexión directa o manual por IP/puerto.
 *
 * @returns {JSX.Element}
 */
const ServerDiscoveryScreen = () => {
  const { dict, toggleLanguage } = useLanguage();
  const { isDark, toggleThemeMode } = useBranding();
  const {
    isElectron,
    serverInfo,
    lanServers,
    disconnectReason,
    clearDisconnectReason,
    scanLanNow,
    connectToServer,
  } = useDesktop();

  const d = dict.desktop;
  const h = dict.layout.header;

  const [manualUrl, setManualUrl] = useState("");
  const [connectingUrl, setConnectingUrl] = useState("");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    setScanning(true);
    setError("");
    try {
      await scanLanNow();
    } finally {
      setTimeout(() => setScanning(false), 350);
    }
  };

  const handleConnect = async (url) => {
    setConnectingUrl(url);
    setError("");
    clearDisconnectReason();
    try {
      await connectToServer(url);
    } catch (err) {
      setError(err?.message || d.connectError);
      setConnectingUrl("");
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const raw = manualUrl.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
    handleConnect(normalized);
  };

  return (
    <div className="discovery-page">
      <header className="discovery-topbar">
        <div className="discovery-brand">
          <img
            src={getDefaultAppLogoUrl()}
            alt={APP_IDENTITY.suiteName}
            className="discovery-brand-logo"
          />
          <span className="discovery-brand-name">{APP_IDENTITY.suiteName}</span>
        </div>

        <div className="discovery-topbar-actions">
          {isElectron && !serverInfo?.modePinned && (
            <Link to="/configuracion-inicial" className="discovery-utility-btn" style={{ gap: 6 }}>
              <SlidersHorizontal size={15} />
              <span>{d.changeModeBtn}</span>
            </Link>
          )}
          <button
            type="button"
            className="discovery-utility-btn"
            onClick={toggleThemeMode}
            title={isDark ? h.themeToLight : h.themeToDark}
          >
            {isDark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="discovery-utility-btn"
            onClick={toggleLanguage}
            title={h.toggleTitle}
          >
            {h.toggleLabel}
          </button>
        </div>
      </header>

      <main className="discovery-main">
        <div className="discovery-card">
          <div className="discovery-header-row">
            <div>
              <h1>{d.discoveryTitle}</h1>
              <p className="discovery-subtitle">{d.discoverySubtitle}</p>
            </div>
            <button
              type="button"
              className="discovery-scan-btn"
              onClick={handleScan}
              disabled={scanning}
            >
              <RefreshCw size={15} className={scanning ? "spin-icon" : ""} />
              <span>{d.scanBtn}</span>
            </button>
          </div>

          {disconnectReason && (
            <div className="discovery-banner warning">
              <AlertTriangle size={18} />
              <span>{d.disconnectedBanner}</span>
            </div>
          )}

          {error && (
            <div className="discovery-banner error">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="discovery-list">
            {lanServers.length === 0 ? (
              <div className="discovery-empty">
                <Wifi size={28} />
                <h3>{d.noServersTitle}</h3>
                <p>{d.noServersDesc}</p>
              </div>
            ) : (
              lanServers.map((srv) => (
                <div key={srv.serverId} className="discovery-server-item">
                  <div className="discovery-server-info">
                    <div className="discovery-server-icon">
                      <Server size={20} />
                    </div>
                    <div>
                      <div className="discovery-server-name">{srv.serverName}</div>
                      <div className="discovery-server-meta">
                        {srv.storeName} · {srv.host}:{srv.port}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="discovery-connect-btn"
                    disabled={Boolean(connectingUrl)}
                    onClick={() => handleConnect(srv.url)}
                  >
                    {connectingUrl === srv.url ? d.connectingBtn : d.connectBtn}
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleManualSubmit} className="discovery-manual">
            <label htmlFor="manual-server-url">{d.manualTitle}</label>
            <div className="discovery-manual-row">
              <input
                id="manual-server-url"
                type="text"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder={d.manualPlaceholder}
              />
              <button
                type="submit"
                className="discovery-manual-btn"
                disabled={Boolean(connectingUrl) || !manualUrl.trim()}
              >
                <Link2 size={16} />
                <span>{d.manualConnectBtn}</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export default ServerDiscoveryScreen;
