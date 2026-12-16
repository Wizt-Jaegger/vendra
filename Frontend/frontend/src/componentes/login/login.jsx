import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, HardDrive, Moon, Sun } from "lucide-react";
import { clearApiCache } from "../../cache";
import { getApiUrl } from "../../config";
import { APP_IDENTITY } from "../../config/appIdentity";
import { useBranding } from "../../context/brandingStore";
import { useDesktop } from "../../context/desktopStore";
import { useLanguage } from "../../LanguageContext";
import { getDefaultAppLogoUrl, handleImageFallback } from "../../utils/assets";
import "./login.css";

/**
 * Pantalla de inicio de sesión (y creación de administrador inicial en instalaciones nuevas).
 *
 * @returns {JSX.Element}
 */
const Login = () => {
  const { dict, toggleLanguage } = useLanguage();
  const { branding, isDark, toggleThemeMode, getAssetUrl, refreshBranding } = useBranding();
  const { isElectron, mode, serverInfo, connectedServerUrl, disconnectFromServer } = useDesktop();
  const txt = dict.auth.login;
  const h = dict.layout.header;
  const d = dict.desktop;

  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const logoUrl = getAssetUrl(branding.logo_path) || getDefaultAppLogoUrl();
  const displayName = branding.store_name || APP_IDENTITY.suiteName;

  useEffect(() => {
    if (isElectron && !connectedServerUrl) return;
    let active = true;
    axios
      .get(`${getApiUrl()}/api/setup/status`)
      .then((res) => {
        if (active) {
          setNeedsInitialSetup(Boolean(res.data?.needs_initial_setup));
        }
      })
      .catch(() => {
        // Si falla la comprobación, mantener el formulario de inicio de sesión normal.
      });
    return () => {
      active = false;
    };
  }, [isElectron, connectedServerUrl]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (needsInitialSetup && password !== confirmPassword) {
      setError(txt.passwordMismatch);
      return;
    }

    setLoading(true);

    try {
      const endpoint = needsInitialSetup ? "/api/setup/initial-admin" : "/api/login";
      const payload = needsInitialSetup
        ? {
            name,
            email,
            password,
            password_confirmation: confirmPassword,
            imagen: "user-icon-1.png",
          }
        : { email, password };

      const response = await axios.post(`${getApiUrl()}${endpoint}`, payload);
      if (response.data.token && response.data.user) {
        clearApiCache();
        setSuccess(txt.accessGranted);
        localStorage.setItem("token", response.data.token);
        localStorage.setItem("user", JSON.stringify(response.data.user));
        await refreshBranding();
        navigate("/reportes");
      } else {
        setLoading(false);
        setError(txt.invalidResponse);
      }
    } catch (err) {
      setLoading(false);
      if (err.response?.data?.errors) {
        setError(Object.values(err.response.data.errors).flat().join(" "));
      } else if (err.response) {
        setError(err.response.data.error || txt.invalidCredentials);
      } else {
        setError(txt.connectionError);
      }
    }
  };

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        {mode === "client" ? (
          <button
            type="button"
            className="auth-utility-btn"
            onClick={disconnectFromServer}
          >
            <ArrowLeft size={16} />
            <span style={{ marginLeft: 6 }}>{d.switchServerBtn}</span>
          </button>
        ) : (
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={16} />
            <span>{txt.backToWelcome}</span>
          </Link>
        )}

        <div className="auth-topbar-actions">
          {isElectron && mode !== "client" && !serverInfo?.modePinned && (
            <Link to="/configuracion-inicial" className="auth-utility-btn" style={{ gap: 6 }}>
              <HardDrive size={15} />
              <span>{dict.setup.manageInstancesBtn}</span>
            </Link>
          )}
          <button
            type="button"
            className="auth-utility-btn"
            onClick={toggleThemeMode}
            title={isDark ? h.themeToLight : h.themeToDark}
            aria-label={isDark ? h.themeToLight : h.themeToDark}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            className="auth-utility-btn"
            onClick={toggleLanguage}
            title={h.toggleTitle}
          >
            {h.toggleLabel}
          </button>
        </div>
      </header>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card-brand">
            <img
              src={logoUrl}
              alt={displayName}
              className="auth-brand-logo"
              onError={(e) => handleImageFallback(e, getDefaultAppLogoUrl())}
            />
            <span className="auth-brand-title">{displayName}</span>
          </div>

          <h2>{needsInitialSetup ? txt.setupTitle : txt.title}</h2>
          <p className="login-subtitle">
            {needsInitialSetup ? txt.setupSubtitle : txt.subtitle}
          </p>

          <form onSubmit={handleSubmit}>
            {needsInitialSetup && (
              <div className="auth-field">
                <label htmlFor="name" className="form-label">
                  {txt.nameLabel}
                </label>
                <input
                  type="text"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-control"
                  placeholder={txt.namePlaceholder}
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="email" className="form-label">
                {txt.emailLabel}
              </label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-control"
                placeholder={txt.emailPlaceholder}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="password" className="form-label">
                {txt.passwordLabel}
              </label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-control"
                placeholder="••••••••"
                minLength={8}
                required
              />
            </div>

            {needsInitialSetup && (
              <div className="auth-field">
                <label htmlFor="confirmPassword" className="form-label">
                  {txt.confirmPasswordLabel}
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="form-control"
                  placeholder="••••••••"
                  minLength={8}
                  required
                />
              </div>
            )}

            <button type="submit" className="btn-login" disabled={loading}>
              {loading
                ? needsInitialSetup
                  ? txt.setupCreating
                  : txt.verifying
                : needsInitialSetup
                  ? txt.setupSubmit
                  : txt.submit}
            </button>

            {error && <div className="alert-danger">{error}</div>}
            {success && <div className="alert-success">{success}</div>}
          </form>
        </div>
      </main>
    </div>
  );
};

export default Login;
