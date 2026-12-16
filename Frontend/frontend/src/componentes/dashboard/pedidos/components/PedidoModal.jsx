import React, { useState, useEffect, useRef, useMemo } from "react";
import { MessageCircle, Mail, FileText, Check, X, Phone, AtSign } from "lucide-react";
import { apiFetch, exportPDF, exportExcel } from "../utils/pedidosUtils";
import { Spinner } from "./PedidosAtoms";
import PedidoProductPicker from "./PedidoProductPicker";
import { useLanguage } from "../../../../LanguageContext";
import { useBranding } from "../../../../context/brandingStore";
import { invalidatePedidos } from "../../../../cache";

const renderContactIcon = (optValue) => {
  switch (optValue) {
    case "both":
      return (
        <span style={{ display: "inline-flex", gap: 3, alignItems: "center" }}>
          <MessageCircle size={13} />
          <Mail size={13} />
        </span>
      );
    case "apiWhatsapp":
      return <MessageCircle size={14} />;
    case "Mail":
      return <Mail size={14} />;
    default:
      return <FileText size={14} />;
  }
};

/**
 * Modal para crear o editar un pedido pendiente asociando proveedor, medio de contacto y productos.
 */
export default function PedidoModal({
  mode = "create",
  pedido = null,
  productos,
  proveedores,
  initialItems = [],
  initialProveedor = null,
  onClose,
  onSaved,
  showToast,
}) {
  const { dict, t, locale } = useLanguage();
  const { branding } = useBranding();
  const pedDict = dict.pedidos;
  const pm = pedDict.modal;
  const co = pedDict.contactOptions;
  const isEdit = mode === "edit";

  const [idProveedor, setIdProveedor] = useState(() => {
    if (isEdit) return pedido?.idProveedor ?? "";
    return initialProveedor?.id ?? "";
  });

  const [tipoContacto, setTipoContacto] = useState(
    isEdit ? pedido?.tipoContacto ?? "" : ""
  );

  const [items, setItems] = useState(() => {
    if (isEdit && pedido?.productos?.length) {
      return pedido.productos.map((item) => ({
        idProducto: item.idProducto,
        cantidad: item.cantidad,
        nombre:
          productos.find((p) => p.id === item.idProducto)?.nombre ??
          `Producto #${item.idProducto}`,
      }));
    }
    if (!isEdit && initialItems?.length > 0) return initialItems;
    return [];
  });

  const [prodSearch, setProdSearch] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const searchRef = useRef(null);

  const selectedProv = proveedores.find((pv) => pv.id === Number(idProveedor));
  const hasWhatsapp = !!selectedProv?.whatsapp;
  const hasMail = !!selectedProv?.mail;

  const availableContacts = useMemo(() => {
    const opts = [];
    if (hasWhatsapp && hasMail) opts.push({ value: "both", label: co.both });
    if (hasWhatsapp) opts.push({ value: "apiWhatsapp", label: co.onlyWhatsapp });
    if (hasMail) opts.push({ value: "Mail", label: co.onlyMail });
    opts.push({ value: "none", label: co.noDigital });
    return opts;
  }, [hasWhatsapp, hasMail, co]);

  useEffect(() => {
    if (!isEdit && availableContacts.length > 0) {
      setTipoContacto(availableContacts[0].value);
    }
  }, [availableContacts, isEdit]);

  useEffect(() => {
    if (!isEdit && selectedProv) {
      setItems((prev) =>
        prev.filter((item) => {
          const p = productos.find((pr) => pr.id === item.idProducto);
          return (
            p?.proveedor?.trim().toLowerCase() ===
            selectedProv.nombre?.trim().toLowerCase()
          );
        })
      );
    }
  }, [idProveedor]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredProds = useMemo(() => {
    if (!selectedProv || prodSearch.length < 2) return [];
    const provNorm = selectedProv.nombre.trim().toLowerCase();
    return productos
      .filter((p) => {
        const nameMatch = p.nombre.toLowerCase().includes(prodSearch.toLowerCase());
        const notAdded = !items.some((i) => i.idProducto === p.id);
        return nameMatch && notAdded && p.proveedor?.trim().toLowerCase() === provNorm;
      })
      .slice(0, 8);
  }, [prodSearch, selectedProv, productos, items]);

  const providerProductCount = useMemo(() => {
    if (!selectedProv) return 0;
    const provNorm = selectedProv.nombre.trim().toLowerCase();
    return productos.filter((p) => p.proveedor?.trim().toLowerCase() === provNorm).length;
  }, [selectedProv, productos]);

  function suggestQty(idProducto) {
    const p = productos.find((pr) => pr.id === idProducto);
    return p ? Math.max(1, 20 - parseInt(p.cantidad || 0, 10)) : 1;
  }

  function addProduct(p) {
    setItems((prev) => [
      ...prev,
      { idProducto: p.id, cantidad: suggestQty(p.id), nombre: p.nombre },
    ]);
    setProdSearch("");
    setDropdownOpen(false);
  }

  function addAllUrgent() {
    if (!selectedProv) return;
    const provNorm = selectedProv.nombre.trim().toLowerCase();
    const urgent = productos.filter(
      (p) =>
        p.proveedor?.trim().toLowerCase() === provNorm &&
        parseInt(p.cantidad, 10) <= 5 &&
        !items.some((i) => i.idProducto === p.id)
    );
    if (urgent.length === 0) {
      showToast(pm.noUrgentProducts, "error");
      return;
    }
    setItems((prev) => [
      ...prev,
      ...urgent.map((p) => ({
        idProducto: p.id,
        cantidad: suggestQty(p.id),
        nombre: p.nombre,
      })),
    ]);
  }

  const totalCost = items.reduce((s, item) => {
    const p = productos.find((pr) => pr.id === item.idProducto);
    return s + item.cantidad * parseFloat(p?.precio_compra || 0);
  }, 0);

  async function handleSubmit() {
    if (!idProveedor) return showToast(pm.selectSupplierErr, "error");
    if (!tipoContacto) return showToast(pm.selectContactErr, "error");
    if (items.length === 0) return showToast(pm.minProductErr, "error");

    setLoading(true);
    try {
      const payload = {
        idProveedor: Number(idProveedor),
        tipoContacto,
        productos: items.map(({ idProducto, cantidad }) => ({ idProducto, cantidad })),
      };
      if (isEdit) {
        await apiFetch(`/pedidos/${pedido.id}`, { method: "PUT", body: JSON.stringify(payload) }, pedDict);
        invalidatePedidos();
        showToast(pm.updatedToast, "success");
      } else {
        await apiFetch("/pedidos", { method: "POST", body: JSON.stringify(payload) }, pedDict);
        invalidatePedidos();
        showToast(pm.createdToast, "success");
      }
      onSaved();
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }

  const fakePedido = isEdit ? pedido : { id: null };

  return (
    <div className="pedidos-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pedidos-modal" style={{ maxWidth: 600 }}>
        <div className="pedidos-modal-header">
          <h2 className="pedidos-modal-title">
            {isEdit ? t("pedidos.modal.editTitle", { id: pedido.id }) : pm.createTitle}
          </h2>
          <button className="pedidos-modal-close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="pedidos-modal-body">
          <div className="pedidos-form">
            <div className="pedidos-form-group">
              <label className="pedidos-label">{pm.supplierLabel}</label>
              <select
                className="pedidos-select"
                value={idProveedor}
                disabled={isEdit}
                onChange={(e) => setIdProveedor(e.target.value)}
              >
                <option value="">{pm.selectSupplier}</option>
                {proveedores.map((pv) => (
                  <option key={pv.id} value={pv.id}>
                    {pv.nombre}
                  </option>
                ))}
              </select>
              {isEdit && (
                <div style={{ fontSize: 11, color: "#888", fontFamily: "'IBM Plex Mono',monospace", marginTop: 4 }}>
                  {pm.lockedSupplierHint}
                </div>
              )}
            </div>

            {selectedProv && (
              <div className="pedidos-provider-contact-box">
                <div
                  style={{
                    fontSize: 11,
                    color: "#888",
                    fontFamily: "'IBM Plex Mono',monospace",
                    marginBottom: 6,
                    textTransform: "uppercase",
                    letterSpacing: ".06em",
                  }}
                >
                  {pm.contactInfoTitle}
                </div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {selectedProv.mail && (
                    <div className="pedidos-contact-pill">
                      <span className="pedidos-contact-icon">
                        <AtSign size={12} />
                      </span>
                      {selectedProv.mail}
                    </div>
                  )}
                  {selectedProv.whatsapp && (
                    <div className="pedidos-contact-pill">
                      <span className="pedidos-contact-icon">
                        <MessageCircle size={12} />
                      </span>
                      {selectedProv.whatsapp}
                    </div>
                  )}
                  {selectedProv.numeroTelefono && (
                    <div className="pedidos-contact-pill">
                      <span className="pedidos-contact-icon">
                        <Phone size={12} />
                      </span>
                      {selectedProv.numeroTelefono}
                    </div>
                  )}
                  {!selectedProv.mail && !selectedProv.whatsapp && !selectedProv.numeroTelefono && (
                    <div style={{ fontSize: 12, color: "#e74c3c" }}>{pm.noContactData}</div>
                  )}
                </div>
                {selectedProv.direccion && (
                  <div style={{ fontSize: 11, color: "#888", marginTop: 6 }}>
                    {t("pedidos.modal.addressLabel", { address: selectedProv.direccion })}
                  </div>
                )}
              </div>
            )}

            <div className="pedidos-form-group">
              <label className="pedidos-label">
                {pm.contactTypeLabel}
                {!idProveedor && <span style={{ color: "#aaa", fontWeight: 400 }}>{pm.selectSupplierFirst}</span>}
              </label>
              <div className="pedidos-contact-options-row">
                {availableContacts.map((opt) => {
                  const isSelected = tipoContacto === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTipoContacto(opt.value)}
                      className={`pedidos-contact-option${isSelected ? " selected" : ""}`}
                      title={opt.label}
                    >
                      <span className="pedidos-contact-option-icon">{renderContactIcon(opt.value)}</span>
                      <span className="pedidos-contact-option-label">{opt.label}</span>
                      {isSelected && (
                        <span className="pedidos-contact-option-check">
                          <Check size={12} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <PedidoProductPicker
              selectedProv={selectedProv}
              providerProductCount={providerProductCount}
              prodSearch={prodSearch}
              dropdownOpen={dropdownOpen}
              filteredProds={filteredProds}
              items={items}
              productos={productos}
              totalCost={totalCost}
              searchRef={searchRef}
              onProdSearchChange={setProdSearch}
              onDropdownOpenChange={setDropdownOpen}
              onAddAllUrgent={addAllUrgent}
              onAddProduct={addProduct}
              onUpdateQty={(idx, val) =>
                setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, cantidad: Math.max(1, Number(val)) } : it)))
              }
              onRemoveItem={(idx) => setItems((prev) => prev.filter((_, i) => i !== idx))}
            />

            {items.length > 0 && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 4 }}>
                <button
                  type="button"
                  className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                  onClick={() => exportPDF(fakePedido, items, productos, selectedProv, pedDict, branding, locale)}
                >
                  {pm.downloadPdf}
                </button>
                <button
                  type="button"
                  className="pedidos-btn pedidos-btn-outline pedidos-btn-sm"
                  onClick={() => exportExcel(fakePedido, items, productos, selectedProv, pedDict, branding, locale)}
                >
                  {pm.downloadExcel}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="pedidos-modal-footer">
          <button className="pedidos-btn pedidos-btn-outline" onClick={onClose}>
            {pm.cancelBtn}
          </button>
          <button className="pedidos-btn pedidos-btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading && <Spinner size={16} />}
            {isEdit ? pm.saveChangesBtn : pm.createBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
