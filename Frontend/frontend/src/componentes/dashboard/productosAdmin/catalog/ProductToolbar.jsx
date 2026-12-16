import React from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Muestra la barra de exportación, búsqueda/filtros y el selector entre vista de tarjetas o tabla.
 */
const ProductToolbar = ({
    onExportarExcel,
    filtroNombre,
    onFiltroNombreChange,
    filtroCategoria,
    onFiltroCategoriaChange,
    categoriasExistentes,
    filtroProveedor,
    onFiltroProveedorChange,
    proveedoresExistentes,
    filtroStock,
    onFiltroStockChange,
    vistaCards,
    onToggleVistaCards,
}) => {
    const { dict } = useLanguage();
    const c = dict.productos.catalog;

    return (
        <div className="userCrud-controls" style={{ flexWrap: "wrap", gap: "10px" }}>
            <button className="btn-excel" onClick={onExportarExcel}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                {c.exportExcel}
            </button>

            <input
                type="text"
                placeholder={c.searchPlaceholder}
                value={filtroNombre}
                onChange={(e) => onFiltroNombreChange(e.target.value)}
            />

            <select value={filtroCategoria} onChange={(e) => onFiltroCategoriaChange(e.target.value)}>
                <option value="">{c.allCategories}</option>
                {categoriasExistentes.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                ))}
            </select>

            <select value={filtroProveedor} onChange={(e) => onFiltroProveedorChange(e.target.value)}>
                <option value="">{c.allSuppliers}</option>
                {proveedoresExistentes.map((p) => (
                    <option key={p} value={p}>{p}</option>
                ))}
            </select>

            <select value={filtroStock} onChange={(e) => onFiltroStockChange(e.target.value)}>
                <option value="">{c.allStock}</option>
                <option value="disponibles">{c.normalStock}</option>
                <option value="por_agotarse">{c.lowStock}</option>
                <option value="agotados">{c.outOfStock}</option>
            </select>

            <div className="view-toggle-container">
                <span style={{ fontSize: "14px", fontWeight: "bold", color: "rgba(255,255,255,0.7)" }}>
                    {c.viewTable}
                </span>
                <label className="switch">
                    <input type="checkbox" checked={vistaCards} onChange={onToggleVistaCards} />
                    <span className="slider"></span>
                </label>
                <span style={{ fontSize: "14px", fontWeight: "bold", color: "rgba(255,255,255,0.7)" }}>
                    {c.viewCards}
                </span>
            </div>
        </div>
    );
};

export default ProductToolbar;
