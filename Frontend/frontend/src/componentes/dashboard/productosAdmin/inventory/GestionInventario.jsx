import React, { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { fetchProductos, invalidateProductos, patchProductoInCache } from "../../../../cache";
import "../shared/productosAdmin.css";
import "../shared/gestionInventario.css";
import InventorySummary from "../catalog/InventorySummary";
import ScannerStockAdder from "./ScannerStockAdder";
import { calcularResumenInventario } from "../shared/productUtils";
import {
    downloadProductSpreadsheet,
    formatImportError,
    importProductSpreadsheet,
} from "../shared/productSpreadsheetApi";

/**
 * Centro de operaciones de inventario: resumen financiero, importación/exportación Excel y conteo por escáner.
 */
const GestionInventario = () => {
    const { dict, t } = useLanguage();
    const { notify } = useFeedback();
    const inv = dict.productos.inventory;
    const c = dict.productos.catalog;

    const [productos, setProductos] = useState([]);
    const [loadError, setLoadError] = useState(null);
    const [userRol, setUserRol] = useState("");
    const [importing, setImporting] = useState(false);
    const [importWarnings, setImportWarnings] = useState([]);

    const cargarProductos = ({ force = false } = {}) => {
        setLoadError(null);
        fetchProductos({ force })
            .then((lista) => {
                setProductos(lista);
            })
            .catch((err) => {
                console.error("Error cargando productos:", err);
                setLoadError(c.loadError);
            });
    };

    useEffect(() => {
        cargarProductos();
        const userData = localStorage.getItem("user");
        if (userData) {
            try {
                setUserRol(JSON.parse(userData).rol);
            } catch (error) {
                console.error("Error leyendo datos de usuario:", error);
            }
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const descargarPlantilla = async () => {
        try {
            await downloadProductSpreadsheet("/api/productos/plantilla", "plantilla_productos.xlsx");
        } catch (err) {
            console.error("Error al descargar plantilla:", err);
            notify(inv.downloadTemplateError, "error");
        }
    };

    const exportarExcel = async () => {
        try {
            await downloadProductSpreadsheet("/api/productos/exportar", "productos.xlsx");
        } catch (err) {
            console.error("Error al exportar inventario:", err);
            notify(c.exportError, "error");
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setImporting(true);
        setImportWarnings([]);

        try {
            const data = await importProductSpreadsheet(file);
            invalidateProductos();
            setImportWarnings(data?.warnings || []);
            notify(data?.message || inv.importSuccess, "success");
            cargarProductos({ force: true });
        } catch (err) {
            notify(inv.importErrorPrefix + formatImportError(err), "error");
        } finally {
            setImporting(false);
            e.target.value = null;
        }
    };

    const handleStockUpdated = (updatedProducto) => {
        patchProductoInCache(updatedProducto);
        setProductos((prev) =>
            prev.map((p) => (p.id === updatedProducto.id ? updatedProducto : p))
        );
    };

    const { costoTotalInventario, gananciaSinIva, cantidadTotalProductos } =
        calcularResumenInventario(productos);

    return (
        <div className="dashboard-container">
            <div className="userCrud-wrapper">
                <InventorySummary
                    costoTotalInventario={costoTotalInventario}
                    cantidadTotalProductos={cantidadTotalProductos}
                    gananciaSinIva={gananciaSinIva}
                />

                {loadError && (
                    <div className="gi-feedback error" style={{ marginBottom: "20px" }}>
                        <strong>{loadError}</strong>
                    </div>
                )}

                <div className="gi-section-card">
                    <div className="gi-section-header">
                        <div className="gi-section-title-group">
                            <div className="gi-section-icon">
                                <FileSpreadsheet size={22} />
                            </div>
                            <div>
                                <h3 className="gi-section-title">{inv.hubTitle}</h3>
                                <p className="gi-section-sub">{inv.hubSub}</p>
                            </div>
                        </div>
                    </div>

                    <div className="gi-excel-actions">
                        <button className="btn-excel" onClick={descargarPlantilla}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            {inv.downloadTemplate}
                        </button>

                        {userRol === "superAdmin" && (
                            <label
                                className="btn-excel"
                                style={importing ? { opacity: 0.6, pointerEvents: "none" } : undefined}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="17 8 12 3 7 8" />
                                    <line x1="12" y1="3" x2="12" y2="15" />
                                </svg>
                                {importing ? inv.importingBtn : inv.importBtn}
                                <input
                                    type="file"
                                    hidden
                                    accept=".xlsx,.xml,.csv,.txt"
                                    disabled={importing}
                                    onChange={handleFileUpload}
                                />
                            </label>
                        )}

                        <button className="btn-excel" onClick={exportarExcel}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            {inv.exportExcel}
                        </button>
                    </div>

                    {importWarnings.length > 0 && (
                        <div className="gi-import-warnings">
                            <strong>
                                {t("productos.inventory.importWarningsTitle", { count: importWarnings.length })}
                            </strong>
                            <ul>
                                {importWarnings.slice(0, 10).map((w, idx) => (
                                    <li key={idx}>{w}</li>
                                ))}
                                {importWarnings.length > 10 && (
                                    <li>
                                        {t("productos.inventory.importMoreWarnings", {
                                            count: importWarnings.length - 10,
                                        })}
                                    </li>
                                )}
                            </ul>
                        </div>
                    )}
                </div>

                <ScannerStockAdder
                    productos={productos}
                    onProductosRefreshed={setProductos}
                    onStockUpdated={handleStockUpdated}
                />
            </div>
        </div>
    );
};

export default GestionInventario;
