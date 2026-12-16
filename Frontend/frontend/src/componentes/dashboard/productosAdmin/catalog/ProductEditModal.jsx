import React, { useState, useEffect } from "react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { invalidateProductos } from "../../../../cache";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";

/**
 * Modal de tres pasos para editar un producto existente y reemplazar su fotografía opcionalmente.
 */
const ProductEditModal = ({ producto, onClose, onSaved }) => {
    const { dict } = useLanguage();
    const { notify } = useFeedback();
    const c = dict.productos.catalog;
    const [formState, setFormState] = useState(null);
    const [pasoEdicion, setPasoEdicion] = useState(1);

    useEffect(() => {
        if (!producto) {
            setFormState(null);
            return;
        }
        setFormState({
            ...producto,
            nuevaFoto: null,
            fotoPreview: getBackendAssetUrl(producto.foto),
        });
        setPasoEdicion(1);
    }, [producto]);

    if (!formState) return null;

    const manejarCambioEdicion = (e) => {
        const { name, value, type, files } = e.target;

        if (type === "file") {
            const file = files[0];
            if (file) {
                if (file.size > 5 * 1024 * 1024) {
                    notify(c.editPhotoTooLarge, "warning");
                    e.target.value = null;
                    return;
                }
                setFormState((prev) => ({
                    ...prev,
                    nuevaFoto: file,
                    fotoPreview: URL.createObjectURL(file),
                }));
            }
        } else {
            setFormState((prev) => ({ ...prev, [name]: value }));
        }
    };

    const guardarEdicion = async (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append("_method", "PUT");

        Object.keys(formState).forEach((key) => {
            if (key !== "foto" && key !== "nuevaFoto" && key !== "fotoPreview" && formState[key] !== null) {
                formData.append(key, formState[key]);
            }
        });
        if (formState.nuevaFoto) {
            formData.append("foto", formState.nuevaFoto);
        }

        try {
            await axios.post(`${getApiBaseUrl()}/productos/${formState.id}`, formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            invalidateProductos();
            onSaved();
        } catch (err) {
            console.error("Error al editar producto:", err);
            notify(c.editCheckFieldsAlert, "error");
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content" style={{ maxWidth: "600px", padding: "30px" }}>
                <h3 className="mb-3 text-center">{c.editModalTitle}</h3>

                <form onSubmit={guardarEdicion}>
                    <div className="carousel-wrapper">
                        {pasoEdicion > 1 && (
                            <button
                                type="button"
                                className="carousel-arrow left"
                                onClick={() => setPasoEdicion((p) => p - 1)}
                            >
                                &#10094;
                            </button>
                        )}

                        <div className="carousel-content">
                            {pasoEdicion === 1 && (
                                <div className="row">
                                    <div className="col-12 mb-3 d-flex align-items-center" style={{ gap: "15px" }}>
                                        <img
                                            src={formState.fotoPreview}
                                            alt={formState.nombre}
                                            className="pa-img-preview"
                                            onError={(e) => handleImageFallback(e)}
                                        />
                                        <div>
                                            <label className="pa-btn-outline" style={{ margin: 0, fontSize: "13px" }}>
                                                {c.editChangeImage}
                                                <input type="file" hidden name="nuevaFoto" accept="image/*" onChange={manejarCambioEdicion} />
                                            </label>
                                            <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", marginTop: "4px" }}>
                                                {c.editPhotoHint}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="col-md-6 mb-2">
                                        <label className="pa-label">{c.editName}</label>
                                        <input type="text" className="pa-input" name="nombre" value={formState.nombre || ""} onChange={manejarCambioEdicion} required />
                                    </div>
                                    <div className="col-md-6 mb-2">
                                        <label className="pa-label">{c.editBarcode}</label>
                                        <input type="text" className="pa-input" name="codigo_barra" value={formState.codigo_barra || ""} onChange={manejarCambioEdicion} />
                                    </div>
                                    <div className="col-12 mb-2">
                                        <label className="pa-label">{c.editDescription}</label>
                                        <textarea className="pa-textarea" name="descripcion" value={formState.descripcion || ""} onChange={manejarCambioEdicion} rows="3" />
                                    </div>
                                </div>
                            )}

                            {pasoEdicion === 2 && (
                                <div className="row">
                                    <div className="col-12 mb-3">
                                        <label className="pa-label">{c.editCategory}</label>
                                        <input type="text" className="pa-input" name="categoria" value={formState.categoria || ""} onChange={manejarCambioEdicion} />
                                    </div>
                                    <div className="col-12 mb-3">
                                        <label className="pa-label">{c.editBrand}</label>
                                        <input type="text" className="pa-input" name="marca" value={formState.marca || ""} onChange={manejarCambioEdicion} />
                                    </div>
                                    <div className="col-12 mb-3">
                                        <label className="pa-label">{c.editSupplier}</label>
                                        <input type="text" className="pa-input" name="proveedor" value={formState.proveedor || ""} onChange={manejarCambioEdicion} />
                                    </div>
                                </div>
                            )}

                            {pasoEdicion === 3 && (
                                <div className="row">
                                    <div className="col-md-6 mb-3">
                                        <label className="pa-label">{c.editStock}</label>
                                        <input type="number" className="pa-input" name="cantidad" value={formState.cantidad ?? 0} onChange={manejarCambioEdicion} required />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                        <label className="pa-label">{c.detailUnit}</label>
                                        <input type="text" className="pa-input" name="unidad_medida" value={formState.unidad_medida || ""} onChange={manejarCambioEdicion} placeholder={c.editUnitPlaceholder} />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                        <label className="pa-label">{c.detailPurchasePrice}</label>
                                        <input type="number" step="0.01" className="pa-input" name="precio_compra" value={formState.precio_compra ?? 0} onChange={manejarCambioEdicion} required />
                                    </div>
                                    <div className="col-md-6 mb-3">
                                        <label className="pa-label">{c.detailSalePrice}</label>
                                        <input type="number" step="0.01" className="pa-input" name="precio_venta" value={formState.precio_venta ?? 0} onChange={manejarCambioEdicion} required />
                                    </div>
                                </div>
                            )}
                        </div>

                        {pasoEdicion < 3 && (
                            <button
                                type="button"
                                className="carousel-arrow right"
                                onClick={() => setPasoEdicion((p) => p + 1)}
                            >
                                &#10095;
                            </button>
                        )}
                    </div>

                    <div className="carousel-dots">
                        <span className={`dot ${pasoEdicion === 1 ? "active" : ""}`}></span>
                        <span className={`dot ${pasoEdicion === 2 ? "active" : ""}`}></span>
                        <span className={`dot ${pasoEdicion === 3 ? "active" : ""}`}></span>
                    </div>

                    <div className="d-flex justify-content-center mt-3 gap-3">
                        <button type="button" className="pa-btn-outline" onClick={onClose}>{dict.common.cancel}</button>
                        <button type="submit" className="pa-btn-primary">{dict.common.save}</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProductEditModal;
