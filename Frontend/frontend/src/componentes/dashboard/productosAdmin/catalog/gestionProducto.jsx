import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { fetchProductos, invalidateProductos } from "../../../../cache";
import "../shared/productosAdmin.css";
import InventorySummary from "./InventorySummary";
import ProductToolbar from "./ProductToolbar";
import ProductCardGrid from "./ProductCardGrid";
import ProductTableView from "./ProductTableView";
import ProductDetailModal from "./ProductDetailModal";
import ProductEditModal from "./ProductEditModal";
import { calcularResumenInventario, filtrarProductos } from "../shared/productUtils";
import { downloadProductSpreadsheet } from "../shared/productSpreadsheetApi";

const GestionProducto = () => {
    const { dict, t } = useLanguage();
    const { notify, confirm } = useFeedback();
    const c = dict.productos.catalog;
    const [productos, setProductos] = useState([]);
    const [loadError, setLoadError] = useState(null);

    const [filtroNombre, setFiltroNombre] = useState("");
    const [filtroCategoria, setFiltroCategoria] = useState("");
    const [filtroProveedor, setFiltroProveedor] = useState("");
    const [filtroStock, setFiltroStock] = useState("");

    const [mostrarTodos, setMostrarTodos] = useState(false);
    const [vistaCards, setVistaCards] = useState(true);

    const [productoEditando, setProductoEditando] = useState(null);
    const [productoDetalle, setProductoDetalle] = useState(null);

    const cargarProductos = useCallback(
        ({ force = false } = {}) => {
            setLoadError(null);
            fetchProductos({ force })
                .then((lista) => {
                    setProductos(lista);
                })
                .catch((err) => {
                    console.error("Error cargando productos:", err);
                    setLoadError(c.loadError);
                });
        },
        [c.loadError]
    );

    useEffect(() => {
        cargarProductos();
    }, [cargarProductos]);

    const exportarExcel = async () => {
        const params = new URLSearchParams();
        if (filtroNombre) params.set("nombre", filtroNombre);
        if (filtroCategoria) params.set("categoria", filtroCategoria);
        if (filtroProveedor) params.set("proveedor", filtroProveedor);
        if (filtroStock) params.set("stock", filtroStock);
        const query = params.toString();

        try {
            await downloadProductSpreadsheet(
                `/api/productos/exportar${query ? `?${query}` : ""}`,
                "productos.xlsx"
            );
        } catch (err) {
            console.error("Error al exportar:", err);
            notify(c.exportError, "error");
        }
    };

    const eliminarProducto = async (id) => {
        const confirmed = await confirm({ message: c.deleteConfirm, destructive: true });
        if (confirmed) {
            try {
                await axios.delete(`${getApiBaseUrl()}/productos/${id}`);
                invalidateProductos();
                setProductos((prev) => prev.filter((p) => p.id !== id));
            } catch (err) {
                console.error("Error al eliminar producto:", err);
                notify(c.deleteError, "error");
            }
        }
    };

    const abrirModalEdicion = (producto) => {
        setProductoDetalle(null);
        setProductoEditando(producto);
    };

    const { costoTotalInventario, gananciaSinIva, cantidadTotalProductos } =
        calcularResumenInventario(productos);

    const productosFiltrados = filtrarProductos(productos, {
        filtroNombre,
        filtroCategoria,
        filtroProveedor,
        filtroStock,
    });
    const categoriasExistentes = [...new Set(productos.map((p) => p.categoria))].filter(Boolean);
    const proveedoresExistentes = [...new Set(productos.map((p) => p.proveedor))].filter(Boolean);
    const productosMostrar = mostrarTodos ? productosFiltrados : productosFiltrados.slice(0, 6);

    return (
        <div className="dashboard-container">
            <div className="userCrud-wrapper">
                <InventorySummary
                    costoTotalInventario={costoTotalInventario}
                    cantidadTotalProductos={cantidadTotalProductos}
                    gananciaSinIva={gananciaSinIva}
                />

                <ProductToolbar
                    onExportarExcel={exportarExcel}
                    filtroNombre={filtroNombre}
                    onFiltroNombreChange={setFiltroNombre}
                    filtroCategoria={filtroCategoria}
                    onFiltroCategoriaChange={setFiltroCategoria}
                    categoriasExistentes={categoriasExistentes}
                    filtroProveedor={filtroProveedor}
                    onFiltroProveedorChange={setFiltroProveedor}
                    proveedoresExistentes={proveedoresExistentes}
                    filtroStock={filtroStock}
                    onFiltroStockChange={setFiltroStock}
                    vistaCards={vistaCards}
                    onToggleVistaCards={() => setVistaCards((v) => !v)}
                />

                {loadError && (
                    <div className="col-12 text-center mt-4" style={{ color: "#fca5a5" }}>
                        <h5>{loadError}</h5>
                    </div>
                )}

                {vistaCards ? (
                    <ProductCardGrid
                        productos={productosMostrar}
                        onSelect={setProductoDetalle}
                        onEdit={abrirModalEdicion}
                        onDelete={eliminarProducto}
                    />
                ) : (
                    <ProductTableView
                        productos={productosMostrar}
                        onSelect={setProductoDetalle}
                        onEdit={abrirModalEdicion}
                        onDelete={eliminarProducto}
                    />
                )}

                {!loadError && productosMostrar.length === 0 && (
                    <div className="col-12 text-center mt-5" style={{ color: "rgba(255,255,255,0.6)" }}>
                        <h4>{c.empty}</h4>
                    </div>
                )}

                {productosFiltrados.length > 6 && (
                    <div className="text-center mt-4">
                        <button className="show-more-btn" onClick={() => setMostrarTodos((m) => !m)}>
                            {mostrarTodos ? c.showLess : t("productos.catalog.showAll", { count: productosFiltrados.length })}
                        </button>
                    </div>
                )}
            </div>

            <ProductDetailModal producto={productoDetalle} onClose={() => setProductoDetalle(null)} />

            <ProductEditModal
                producto={productoEditando}
                onClose={() => setProductoEditando(null)}
                onSaved={() => {
                    setProductoEditando(null);
                    cargarProductos({ force: true });
                }}
            />
        </div>
    );
};

export default GestionProducto;
