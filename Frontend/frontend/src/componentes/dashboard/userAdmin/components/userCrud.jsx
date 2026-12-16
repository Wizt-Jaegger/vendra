import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { fetchUsuarios, invalidateUsuarios } from "../../../../cache";
import { getUserIconUrl, handleImageFallback } from "../../../../utils/assets";
import "../styles/userCrud.css";
import CreateUserModal from "./CreateUserModal";

const BLANK_NUEVO = {
  name: "",
  email: "",
  password: "",
  password_confirmation: "",
  imagen: "",
  rol: "user",
};

/**
 * Listado, búsqueda, filtrado por rol y eliminación de usuarios del sistema.
 */
const UserCrud = () => {
  const { dict } = useLanguage();
  const { confirm, notify } = useFeedback();
  const ua = dict.userAdmin;
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [filterRol, setFilterRol] = useState("");
  const [visibleCount, setVisibleCount] = useState(6);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showCrear, setShowCrear] = useState(false);
  const [nuevoUsuario, setNuevoUsuario] = useState(BLANK_NUEVO);
  const [creando, setCreando] = useState(false);
  const [errorCrear, setErrorCrear] = useState("");
  const [successCrear, setSuccessCrear] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("token");
    const userData = localStorage.getItem("user");

    if (userData && token) {
      try {
        setUser(JSON.parse(userData));
        fetchUsuarios()
          .then((lista) => {
            if (!active) return;
            setUsers(lista);
            setFilteredUsers(lista);
          })
          .catch(() => {
            if (active) setError(ua.loadError);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      } catch {
        localStorage.removeItem("user");
        navigate("/login");
      }
    } else {
      navigate("/login");
    }

    return () => {
      active = false;
    };
  }, [navigate, ua.loadError]);

  useEffect(() => {
    setFilteredUsers(
      users.filter(
        (u) =>
          u.name.toLowerCase().includes(search.toLowerCase()) &&
          (filterRol ? u.rol === filterRol : true)
      )
    );
  }, [search, filterRol, users]);

  const handleDelete = async (id) => {
    const confirmed = await confirm({ message: ua.deleteConfirm, destructive: true });
    if (!confirmed) return;
    const token = localStorage.getItem("token");
    try {
      await axios.delete(`${getApiBaseUrl()}/eliminar?id=${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      invalidateUsuarios();
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch {
      notify(ua.deleteError, "error");
    }
  };

  const handleCrear = async (e) => {
    e.preventDefault();
    setErrorCrear("");
    setSuccessCrear("");

    if (nuevoUsuario.password !== nuevoUsuario.password_confirmation) {
      setErrorCrear(ua.passwordMismatch);
      return;
    }
    if (!nuevoUsuario.imagen) {
      setErrorCrear(ua.selectIconErr);
      return;
    }

    setCreando(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(`${getApiBaseUrl()}/usuarios/crear-admin`, nuevoUsuario, {
        headers: { Authorization: `Bearer ${token}` },
      });
      invalidateUsuarios();
      setUsers((prev) => [...prev, res.data.user]);
      setSuccessCrear(ua.createdSuccess);
      setNuevoUsuario(BLANK_NUEVO);
      setTimeout(() => {
        setShowCrear(false);
        setSuccessCrear("");
      }, 1500);
    } catch (err) {
      const errors = err.response?.data?.errors;
      setErrorCrear(
        errors
          ? Object.values(errors).flat().join("\n")
          : err.response?.data?.error || ua.createError
      );
    } finally {
      setCreando(false);
    }
  };

  const cerrarModal = () => {
    setShowCrear(false);
    setNuevoUsuario(BLANK_NUEVO);
    setErrorCrear("");
    setSuccessCrear("");
  };

  if (loading) return <p className="text-center text-secondary fs-5">{ua.loading}</p>;

  const isSuperAdmin = user?.rol === "superAdmin";

  return (
    <div className="dashboard-container">
      <div className="userCrud-wrapper">
        <div className="userCrud-controls">
          <input
            type="text"
            placeholder={ua.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterRol} onChange={(e) => setFilterRol(e.target.value)}>
            <option value="">{ua.allRoles}</option>
            <option value="superAdmin">{ua.roleSuperAdmin}</option>
            <option value="admin">{ua.roleAdmin}</option>
            <option value="cajero">{ua.roleCashier}</option>
            <option value="user">{ua.roleUser}</option>
          </select>

          {isSuperAdmin && (
            <button className="crear-usuario-btn" onClick={() => setShowCrear(true)}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {ua.newUserBtn}
            </button>
          )}
        </div>

        {error && <p className="error-message">{error}</p>}

        <div className="user-grid">
          {filteredUsers.slice(0, visibleCount).map((u) => (
            <div className="user-card" key={u.id}>
              <img
                src={getUserIconUrl(u.imagen)}
                alt="profile"
                className="user-image"
                onError={(e) => handleImageFallback(e, getUserIconUrl("user-icon-1.png"))}
              />
              <h3>{u.name}</h3>
              <p>{u.email}</p>
              &nbsp;
              <span className={`user-role rol-${u.rol}`}>
                {dict.common.roles[u.rol] || u.rol}
              </span>

              {user && user.id !== u.id && (
                <div className="action-buttons">
                  <button className="edit-btn" onClick={() => navigate(`/editar/${u.id}`)}>
                    {ua.editBtn}
                  </button>
                  <button className="delete-btn" onClick={() => handleDelete(u.id)}>
                    {ua.deleteBtn}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {visibleCount < filteredUsers.length && (
          <button className="show-more-btn" onClick={() => setVisibleCount((p) => p + 6)}>
            {ua.showMoreBtn}
          </button>
        )}
      </div>

      <CreateUserModal
        show={showCrear}
        nuevoUsuario={nuevoUsuario}
        creando={creando}
        errorCrear={errorCrear}
        successCrear={successCrear}
        onChange={setNuevoUsuario}
        onSubmit={handleCrear}
        onClose={cerrarModal}
      />
    </div>
  );
};

export default UserCrud;
