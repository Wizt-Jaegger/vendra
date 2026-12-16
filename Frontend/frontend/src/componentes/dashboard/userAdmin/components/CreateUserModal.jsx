import React from "react";
import { useLanguage } from "../../../../LanguageContext";
import { getUserIconUrl, handleImageFallback } from "../../../../utils/assets";

const USER_ICONS = Array.from({ length: 12 }, (_, i) => `user-icon-${i + 1}.png`);

/**
 * Modal para dar de alta un nuevo usuario administrador, cajero o estándar.
 */
const CreateUserModal = ({
  show,
  nuevoUsuario,
  creando,
  errorCrear,
  successCrear,
  onChange,
  onSubmit,
  onClose,
}) => {
  const { dict } = useLanguage();
  if (!show) return null;
  const ua = dict.userAdmin;

  return (
    <div className="uc-modal-overlay" onClick={onClose}>
      <div className="uc-modal" onClick={(e) => e.stopPropagation()}>
        <h3 className="uc-modal-title">{ua.modalTitle}</h3>

        <form onSubmit={onSubmit} className="uc-form">
          <div className="uc-row">
            <div className="uc-field">
              <label>{ua.labelName}</label>
              <input
                type="text"
                value={nuevoUsuario.name}
                onChange={(e) => onChange({ ...nuevoUsuario, name: e.target.value })}
                placeholder={ua.placeholderName}
                required
              />
            </div>
            <div className="uc-field">
              <label>{ua.labelEmail}</label>
              <input
                type="email"
                value={nuevoUsuario.email}
                onChange={(e) => onChange({ ...nuevoUsuario, email: e.target.value })}
                placeholder={ua.placeholderEmail}
                required
              />
            </div>
          </div>

          <div className="uc-row">
            <div className="uc-field">
              <label>{ua.labelPassword}</label>
              <input
                type="password"
                value={nuevoUsuario.password}
                onChange={(e) => onChange({ ...nuevoUsuario, password: e.target.value })}
                placeholder={ua.placeholderPassword}
                required
                minLength={8}
              />
            </div>
            <div className="uc-field">
              <label>{ua.labelConfirmPassword}</label>
              <input
                type="password"
                value={nuevoUsuario.password_confirmation}
                onChange={(e) =>
                  onChange({ ...nuevoUsuario, password_confirmation: e.target.value })
                }
                placeholder={ua.placeholderConfirmPassword}
                required
                minLength={8}
              />
            </div>
          </div>

          <div className="uc-field">
            <label>{ua.labelRole}</label>
            <select
              className="uc-select"
              value={nuevoUsuario.rol}
              onChange={(e) => onChange({ ...nuevoUsuario, rol: e.target.value })}
            >
              <option value="user">{ua.roleUser}</option>
              <option value="cajero">{ua.roleCashier}</option>
              <option value="admin">{ua.roleAdmin}</option>
              <option value="superAdmin">{ua.roleSuperAdmin}</option>
            </select>
          </div>

          <div className="uc-field">
            <label>
              {ua.labelProfileIcon} <span style={{ color: "#dc3545" }}>*</span>
            </label>
            <div className="uc-icon-grid">
              {USER_ICONS.map((icon) => (
                <img
                  key={icon}
                  src={getUserIconUrl(icon)}
                  alt={icon}
                  className={`uc-icon-option ${nuevoUsuario.imagen === icon ? "uc-icon-selected" : ""}`}
                  onClick={() => onChange({ ...nuevoUsuario, imagen: icon })}
                  onError={(e) => handleImageFallback(e, getUserIconUrl("user-icon-1.png"))}
                />
              ))}
            </div>
            {!nuevoUsuario.imagen && <small className="uc-field-hint">{ua.selectIconHint}</small>}
          </div>

          {errorCrear && <div className="uc-alert uc-alert-error">{errorCrear}</div>}
          {successCrear && <div className="uc-alert uc-alert-success">{successCrear}</div>}

          <div className="uc-actions">
            <button type="button" className="uc-cancel-btn" onClick={onClose}>
              {ua.cancelBtn}
            </button>
            <button type="submit" className="uc-submit-btn" disabled={creando}>
              {creando ? ua.creatingBtn : ua.createBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateUserModal;
