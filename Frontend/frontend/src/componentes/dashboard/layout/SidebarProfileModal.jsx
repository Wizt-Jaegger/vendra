import React, { useState, useEffect } from "react";
import axios from "axios";
import { invalidateUsuarios } from "../../../cache";
import { getApiUrl } from "../../../config";
import { APP_IDENTITY } from "../../../config/appIdentity";
import { useFeedback } from "../../../context/feedbackStore";
import { useLanguage } from "../../../LanguageContext";
import { getUserIconUrl, handleImageFallback } from "../../../utils/assets";

/**
 * Modal que permite al usuario autenticado seleccionar su ícono de perfil sin recargar la aplicación.
 *
 * @param {object} props
 * @param {boolean} props.visible - Indica si el modal debe mostrarse.
 * @param {object} props.user - Datos actuales del usuario en sesión.
 * @param {string} props.initialIcon - Ícono actual del usuario.
 * @param {Function} props.onClose - Cierra el modal sin guardar.
 * @param {Function} [props.onUserUpdated] - Callback que recibe el usuario actualizado.
 * @returns {JSX.Element|null}
 */
const SidebarProfileModal = ({ visible, user, initialIcon, onClose, onUserUpdated }) => {
  const { dict } = useLanguage();
  const { notify } = useFeedback();
  const pm = dict.layout.profileModal;
  const [imagen, setImagen] = useState(initialIcon || "");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible) {
      setImagen(initialIcon || "");
      setError(null);
    }
  }, [visible, initialIcon]);

  if (!visible) return null;

  const userIcons = Array.from({ length: 12 }, (_, i) => `user-icon-${i + 1}.png`);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    if (!imagen) {
      setError(pm.selectError);
      return;
    }

    try {
      await axios.put(
        `${getApiUrl()}/api/actualizar?id=${user.id}`,
        { imagen },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const updatedUser = { ...user, imagen };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      invalidateUsuarios();
      onUserUpdated?.(updatedUser);
      window.dispatchEvent(
        new CustomEvent(APP_IDENTITY.userUpdatedEvent, { detail: updatedUser })
      );
      onClose();
      notify(pm.updateSuccess, "success");
    } catch (err) {
      console.error("Error al actualizar el usuario:", err.response?.data || err.message);
      setError(pm.updateError);
    }
  };

  return (
    <div className="lila-sidebar-modal-overlay">
      <div className="lila-sidebar-modal-content">
        <h4 className="lila-sidebar-modal-title">{pm.title}</h4>
        <div className="d-flex flex-wrap gap-2 mb-3">
          {userIcons.map((icon) => (
            <img
              key={icon}
              src={getUserIconUrl(icon)}
              alt={icon}
              className={`lila-sidebar-icon-option ${imagen === icon ? "selected" : ""}`}
              onClick={() => setImagen(icon)}
              onError={(e) => handleImageFallback(e, getUserIconUrl("user-icon-1.png"))}
            />
          ))}
        </div>
        {error && <small className="text-danger d-block mb-3">* {error}</small>}

        <div className="lila-sidebar-modal-actions">
          <button type="button" onClick={onClose} className="lila-sidebar-btn-cancel">
            {pm.cancel}
          </button>
          <button type="button" onClick={handleSubmit} className="lila-sidebar-btn-accept">
            {pm.accept}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SidebarProfileModal;
