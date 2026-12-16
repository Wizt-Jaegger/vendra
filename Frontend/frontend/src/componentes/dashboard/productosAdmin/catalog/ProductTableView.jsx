import React from "react";
import { getBackendAssetUrl, handleImageFallback } from "../../../../utils/assets";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Muestra los productos en vista tabular con acciones rápidas de edición y eliminación.
 */
const ProductTableView = ({ productos, onSelect, onEdit, onDelete }) => {
    const { dict } = useLanguage();
    const c = dict.productos.catalog;
    const h = c.tableHeaders;
    const cm = dict.common;

    return (
        <div className="product-table-container mt-3">
            <table className="product-table">
                <thead>
                    <tr>
                        <th>{h.image}</th>
                        <th>{h.name}</th>
                        <th>{h.category}</th>
                        <th>{h.stock}</th>
                        <th>{h.salePrice}</th>
                        <th>{h.actions}</th>
                    </tr>
                </thead>
                <tbody>
                    {productos.map((p) => (
                        <tr key={p.id} onClick={() => onSelect(p)}>
                            <td>
                                <img
                                    src={getBackendAssetUrl(p.foto)}
                                    className="table-img"
                                    alt=""
                                    onError={(e) => handleImageFallback(e)}
                                />
                            </td>
                            <td style={{ fontWeight: "bold" }}>{p.nombre}</td>
                            <td>{p.categoria}</td>
                            <td>
                                {parseInt(p.cantidad, 10) === 0 ? (
                                    <span style={{ color: "#fca5a5", fontWeight: "bold" }}>{c.outBadge}</span>
                                ) : (
                                    p.cantidad
                                )}
                            </td>
                            <td>${(parseFloat(p.precio_venta) || 0).toFixed(2)}</td>
                            <td>
                                <div className="card-buttons" style={{ marginTop: 0, justifyContent: "flex-start" }}>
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
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default ProductTableView;
