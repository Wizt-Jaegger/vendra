import React from "react";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Muestra los productos en una cuadrícula de tarjetas con indicadores de estado de inventario.
 */
const ProductCardGrid = ({ productos, onSelect, onEdit, onDelete }) => {
    const { dict, t } = useLanguage();
    const c = dict.productos.catalog;
    const cm = dict.common;

    return (
        <div className="user-grid mt-3">
            {productos.map((p) => {
                const stock = parseInt(p.cantidad, 10);
                return (
                    <div className="user-card" key={p.id} onClick={() => onSelect(p)}>
                        <img
                            src={getBackendAssetUrl(p.foto)}
                            alt={p.nombre}
                            className="user-image"
                            onError={(e) => handleImageFallback(e)}
                        />
                        <div className="stock-badges mb-2">
                            {stock === 0 && <span className="badge-agotado">{c.outBadge}</span>}
                            {stock > 0 && stock <= 5 && (
                                <span className="badge-alerta">
                                    {t("productos.catalog.lowBadge", { count: p.cantidad })}
                                </span>
                            )}
                            {stock > 5 && (
                                <span className="badge-ok">
                                    {t("productos.catalog.stockBadge", { count: p.cantidad })}
                                </span>
                            )}
                        </div>
                        <h3>{p.nombre}</h3>
                        <p className="user-role">{p.categoria}</p>
                        <div className="card-buttons">
                            <button
                                className="edit-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit(p);
                                }}
                            >
                                {cm.edit}
                            </button>
                            <button
                                className="delete-btn"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDelete(p.id);
                                }}
                            >
                                {cm.delete}
                            </button>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default ProductCardGrid;
