import React from "react";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Muestra los detalles de solo lectura de un producto dentro de una ventana modal.
 */
const ProductDetailModal = ({ producto, onClose }) => {
    const { dict } = useLanguage();
    if (!producto) return null;
    const c = dict.productos.catalog;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "500px" }}>
                <h3 style={{ marginBottom: "20px", textAlign: "center" }}>{c.detailTitle}</h3>
                <div style={{ textAlign: "center", marginBottom: "15px" }}>
                    <img
                        src={getBackendAssetUrl(producto.foto)}
                        alt={producto.nombre}
                        style={{
                            width: "120px",
                            borderRadius: "22px",
                            background: "var(--bg-elevated)",
                            padding: "4px",
                            border: "1px solid var(--border-subtle)",
                        }}
                        onError={(e) => handleImageFallback(e)}
                    />
                </div>
                <h4 style={{ textAlign: "center", color: "var(--text-primary)", fontWeight: "500" }}>{producto.nombre}</h4>
                <p style={{ textAlign: "center", color: "var(--text-secondary)", fontStyle: "italic" }}>
                    {producto.descripcion || c.detailNoDescription}
                </p>

                <div className="detail-grid">
                    <p><strong>{c.detailCategory}:</strong> {producto.categoria || "N/A"}</p>
                    <p><strong>{c.detailBrand}:</strong> {producto.marca || "N/A"}</p>
                    <p><strong>{c.detailSupplier}:</strong> {producto.proveedor || "N/A"}</p>
                    <p><strong>{c.detailBarcode}:</strong> {producto.codigo_barra || "N/A"}</p>
                    <p><strong>{c.detailStock}:</strong> {producto.cantidad}</p>
                    <p><strong>{c.detailUnit}:</strong> {producto.unidad_medida || "N/A"}</p>
                    <p><strong>{c.detailPurchasePrice}:</strong> ${(parseFloat(producto.precio_compra) || 0).toFixed(2)}</p>
                    <p><strong>{c.detailSalePrice}:</strong> ${(parseFloat(producto.precio_venta) || 0).toFixed(2)}</p>
                </div>

                <div className="d-flex justify-content-center mt-4">
                    <button className="pa-btn-outline" onClick={onClose}>{dict.common.close}</button>
                </div>
            </div>
        </div>
    );
};

export default ProductDetailModal;
