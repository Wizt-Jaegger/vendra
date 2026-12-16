import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { getApiBaseUrl } from "../../../config";
import { useLanguage } from "../../../LanguageContext";
import { fetchUsuarios, invalidateUsuarios } from "../../../cache";
import "../../dashboard/userAdmin/styles/userCrud.css";

/**
 * Formulario de edición de datos básicos y rol de usuario.
 */
const CrudEditarUsuario = () => {
  const { id } = useParams();
  const { dict } = useLanguage();
  const txt = dict.auth.editUser;
  const [user, setUser] = useState({ name: "", email: "", rol: "user" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    fetchUsuarios()
      .then((lista) => {
        if (!active) return;
        const foundUser = lista.find((u) => u.id === parseInt(id, 10));
        if (foundUser) {
          setUser({ name: foundUser.name, email: foundUser.email, rol: foundUser.rol || "user" });
        } else {
          setError(txt.notFound);
        }
      })
      .catch((err) => {
        if (active) setError(txt.loadError);
        console.error(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, txt.notFound, txt.loadError]);

  const handleChange = (e) => {
    setUser({ ...user, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    try {
      await axios.put(`${getApiBaseUrl()}/actualizar?id=${id}`, user, {
        headers: { Authorization: `Bearer ${token}` },
      });
      invalidateUsuarios();
      navigate("/gestion-usuarios");
    } catch (err) {
      console.error("Error al actualizar el usuario:", err);
      setError(txt.updateError);
    }
  };

  if (loading) return <p className="text-center text-secondary fs-5">{txt.loading}</p>;
  if (error) return <p className="error-message">{error}</p>;

  return (
    <div className="dashboard-container">
      <div className="dashboard-card">
        <form onSubmit={handleSubmit} className="edit-form">
          <div className="form-group">
            <label>{txt.nameLabel}</label>
            <input type="text" name="name" value={user.name} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>{txt.emailLabel}</label>
            <input type="email" name="email" value={user.email} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>{txt.roleLabel}</label>
            <select name="rol" value={user.rol} onChange={handleChange} required>
              <option value="user">{txt.roleUser}</option>
              <option value="cajero">{txt.roleCajero}</option>
              <option value="admin">{txt.roleAdmin}</option>
              <option value="superAdmin">{txt.roleSuperAdmin}</option>
            </select>
          </div>
          <button type="submit" className="edit-btn">
            {txt.saveBtn}
          </button>
          <button type="button" className="cancel-btn" onClick={() => navigate("/gestion-usuarios")}>
            {txt.cancelBtn}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CrudEditarUsuario;
