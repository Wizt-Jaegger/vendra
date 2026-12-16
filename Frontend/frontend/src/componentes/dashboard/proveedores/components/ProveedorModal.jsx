import React, { useState } from "react";
import { X } from "lucide-react";
import { getProveedoresApi, authHeaders, apiFetch, emptyForm } from "../utils/proveedoresApi";
import { useLanguage } from "../../../../LanguageContext";
import { invalidateProveedores } from "../../../../cache";

/**
 * Modal de creación o edición de un proveedor en el directorio.
 */
function ProveedorModal({ mode, proveedor, prefillNombre, onClose, onSaved, showToast }) {
  const { dict } = useLanguage();
  const pm = dict.proveedores.modal;
  const isEdit = mode === "edit";
  const [form, setForm] = useState(() => emptyForm(proveedor, prefillNombre));
  const [loading, setLoading] = useState(false);
  const isPrefilled = !isEdit && !!prefillNombre;

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleCreate() {
    if (!form.nombre.trim()) return showToast(pm.nameRequiredErr, "error");
    setLoading(true);
    try {
      await apiFetch("/proveedores", { method: "POST", body: JSON.stringify(form) });
      invalidateProveedores();
      showToast(pm.createdSuccess, "success");
      onSaved();
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleEdit() {
    if (!form.nombre.trim()) return showToast(pm.nameRequiredErr, "error");
    setLoading(true);
    try {
      const response = await fetch(`${getProveedoresApi()}/proveedores/${proveedor.id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          nombre: form.nombre,
          direccion: form.direccion,
          mail: form.mail,
          whatsapp: form.whatsapp,
          numeroTelefono: form.numeroTelefono,
        }),
      });
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error(pm.htmlError);
      }
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.errors ? Object.values(data.errors).flat().join(" | ") : data.error || data.message || pm.updateError
        );
      }
      invalidateProveedores();
      showToast(pm.updatedSuccess, "success");
      onSaved();
    } catch (e) {
      console.error("Error actualizando proveedor:", e);
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="prov-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="prov-modal">
        <div className="prov-modal-header">
          <h2 className="prov-modal-title">{isEdit ? pm.editTitle : pm.createTitle}</h2>
          <button className="prov-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="prov-modal-body">
          {isPrefilled && (
            <div
              style={{
                background: "var(--pv-unregistered-bg)",
                border: "1px solid var(--pv-unregistered-border)",
                borderRadius: "var(--radius-ui, 22px)",
                padding: "10px 14px",
                fontSize: 12,
                color: "var(--pv-unregistered-text)",
                marginBottom: 16,
                fontFamily: "var(--font-mono)",
              }}
            >
              {pm.prefillNotice}
            </div>
          )}

          <div className="prov-form">
            <div className="prov-form-group">
              <label className="prov-label">{pm.labelName}</label>
              <input
                className={`prov-field${isPrefilled ? " prov-field-prefilled" : ""}`}
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                placeholder={pm.placeholderName}
              />
            </div>

            <div className="prov-form-group">
              <label className="prov-label">{pm.labelAddress}</label>
              <input
                className="prov-field"
                name="direccion"
                value={form.direccion}
                onChange={handleChange}
                placeholder={pm.placeholderAddress}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="prov-form-group">
                <label className="prov-label">{pm.labelPhone}</label>
                <input
                  className="prov-field"
                  name="numeroTelefono"
                  value={form.numeroTelefono}
                  onChange={handleChange}
                  placeholder={pm.placeholderPhone}
                />
              </div>
              <div className="prov-form-group">
                <label className="prov-label">{pm.labelWhatsapp}</label>
                <input
                  className="prov-field"
                  name="whatsapp"
                  value={form.whatsapp}
                  onChange={handleChange}
                  placeholder={pm.placeholderPhone}
                />
              </div>
            </div>

            <div className="prov-form-group">
              <label className="prov-label">{pm.labelEmail}</label>
              <input
                className="prov-field"
                type="email"
                name="mail"
                value={form.mail}
                onChange={handleChange}
                placeholder={pm.placeholderEmail}
              />
            </div>
          </div>
        </div>

        <div className="prov-modal-footer">
          <button className="prov-btn prov-btn-outline" onClick={onClose}>
            {pm.cancelBtn}
          </button>
          <button
            className="prov-btn prov-btn-primary"
            onClick={isEdit ? handleEdit : handleCreate}
            disabled={loading}
          >
            {loading && (
              <span
                style={{
                  width: 14,
                  height: 14,
                  border: "2px solid rgba(255,255,255,.4)",
                  borderTopColor: "#fff",
                  borderRadius: "50%",
                  display: "inline-block",
                  animation: "prov-spin .7s linear infinite",
                }}
              />
            )}
            {isEdit ? pm.saveBtn : pm.createBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProveedorModal;
