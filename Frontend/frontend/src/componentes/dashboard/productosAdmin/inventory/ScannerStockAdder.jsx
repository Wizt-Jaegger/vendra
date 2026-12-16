import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
    Barcode,
    Keyboard,
    ScanBarcode,
    Plus,
    AlertCircle,
    CheckCircle2,
    Loader2,
} from "lucide-react";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { fetchProductos, patchProductoInCache } from "../../../../cache";
import SessionScanTable from "./SessionScanTable";

/**
 * Permite incrementar el stock en +1 por escaneo mediante lector de código de barras o teclado manual.
 * Si el producto no existe en la base de datos, notifica al usuario para agregarlo primero.
 */
const ScannerStockAdder = ({ productos, onProductosRefreshed, onStockUpdated }) => {
    const navigate = useNavigate();
    const { dict, t, locale } = useLanguage();
    const inv = dict.productos.inventory;

    const [modo, setModo] = useState("scanner");
    const [codigo, setCodigo] = useState("");
    const [procesando, setProcesando] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const [sessionLog, setSessionLog] = useState([]);

    const inputRef = useRef(null);
    const productosRef = useRef(productos);
    const queueRef = useRef(Promise.resolve());

    useEffect(() => {
        productosRef.current = productos;
    }, [productos]);

    useEffect(() => {
        if (modo === "scanner") {
            inputRef.current?.focus();
        }
    }, [modo]);

    const findByBarcode = (lista, code) =>
        lista.find((p) => p.codigo_barra && String(p.codigo_barra).trim() === code);

    const buildUpdatePayload = (producto, nuevaCantidad) => ({
        _method: "PUT",
        nombre: producto.nombre,
        descripcion: producto.descripcion ?? "",
        cantidad: nuevaCantidad,
        unidad_medida: producto.unidad_medida || "PZA",
        categoria: producto.categoria || "General",
        codigo_barra: producto.codigo_barra,
        precio_compra: producto.precio_compra ?? 0,
        precio_venta: producto.precio_venta ?? 0,
        marca: producto.marca ?? "",
        proveedor: producto.proveedor ?? "",
    });

    const procesarCodigo = (rawCode) => {
        const cleanCode = rawCode.trim();
        if (!cleanCode) return;

        setCodigo("");
        setProcesando(true);

        queueRef.current = queueRef.current
            .then(async () => {
                let target = findByBarcode(productosRef.current, cleanCode);

                if (!target) {
                    const freshList = await fetchProductos({ force: true });
                    if (Array.isArray(freshList)) {
                        productosRef.current = freshList;
                        onProductosRefreshed(freshList);
                        target = findByBarcode(freshList, cleanCode);
                    }
                }

                if (!target) {
                    setFeedback({
                        type: "error",
                        title: inv.notInDbTitle,
                        detail: t("productos.inventory.notInDbDetail", { code: cleanCode }),
                    });
                    return;
                }

                const stockAnterior = parseInt(target.cantidad, 10) || 0;
                const nuevaCantidad = stockAnterior + 1;
                const payload = buildUpdatePayload(target, nuevaCantidad);

                const res = await axios.post(`${getApiBaseUrl()}/productos/${target.id}`, payload, {
                    headers: { Accept: "application/json" },
                });

                const updated = res.data?.id ? res.data : { ...target, cantidad: nuevaCantidad };
                patchProductoInCache(updated);
                productosRef.current = productosRef.current.map((p) =>
                    p.id === updated.id ? updated : p
                );
                onStockUpdated(updated);

                setFeedback({
                    type: "success",
                    title: `${updated.nombre} (+1)`,
                    detail: t("productos.inventory.addedDetail", {
                        code: cleanCode,
                        before: stockAnterior,
                        after: updated.cantidad,
                    }),
                });

                const hora = new Date().toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                });

                setSessionLog((prev) => {
                    const existingIdx = prev.findIndex((item) => item.id === updated.id);
                    if (existingIdx >= 0) {
                        const updatedEntry = {
                            ...prev[existingIdx],
                            sumados: prev[existingIdx].sumados + 1,
                            stockActual: updated.cantidad,
                            hora,
                        };
                        return [updatedEntry, ...prev.filter((_, idx) => idx !== existingIdx)];
                    }
                    return [
                        {
                            id: updated.id,
                            nombre: updated.nombre,
                            codigo_barra: cleanCode,
                            sumados: 1,
                            stockActual: updated.cantidad,
                            hora,
                        },
                        ...prev,
                    ];
                });
            })
            .catch((err) => {
                console.error("Error al sumar con escáner:", err);
                setFeedback({
                    type: "error",
                    title: inv.updateErrorTitle,
                    detail: err.response?.data?.message || err.message,
                });
            })
            .finally(() => {
                setProcesando(false);
                if (modo === "scanner") {
                    setTimeout(() => inputRef.current?.focus(), 20);
                }
            });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        procesarCodigo(codigo);
    };

    return (
        <div className="gi-section-card">
            <div className="gi-section-header">
                <div className="gi-section-title-group">
                    <div className="gi-section-icon">
                        <ScanBarcode size={22} />
                    </div>
                    <div>
                        <h3 className="gi-section-title">{inv.scannerTitle}</h3>
                        <p className="gi-section-sub">{inv.scannerSub}</p>
                    </div>
                </div>

                <div className="gi-mode-toggle" role="group" aria-label={inv.scannerModeLabel}>
                    <button
                        type="button"
                        className={`gi-mode-btn ${modo === "scanner" ? "active" : ""}`}
                        onClick={() => setModo("scanner")}
                    >
                        <ScanBarcode size={15} />
                        {inv.modeScanner}
                    </button>
                    <button
                        type="button"
                        className={`gi-mode-btn ${modo === "manual" ? "active" : ""}`}
                        onClick={() => setModo("manual")}
                    >
                        <Keyboard size={15} />
                        {inv.modeManual}
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="gi-scanner-form">
                <div className="gi-barcode-input-wrap">
                    <Barcode size={18} className="gi-barcode-prefix" />
                    <input
                        ref={inputRef}
                        type="text"
                        className="gi-barcode-input"
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                        placeholder={modo === "scanner" ? inv.scannerPlaceholder : inv.manualPlaceholder}
                        autoComplete="off"
                        autoFocus={modo === "scanner"}
                    />
                </div>

                <button
                    type="submit"
                    className="pa-btn-primary"
                    disabled={!codigo.trim()}
                    style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
                >
                    {procesando ? <Loader2 size={16} className="rp-spin" /> : <Plus size={16} />}
                    {inv.addOneBtn}
                </button>
            </form>

            <p className="gi-scanner-hint">{modo === "scanner" ? inv.hintScanner : inv.hintManual}</p>

            {feedback && (
                <div className={`gi-feedback ${feedback.type}`}>
                    <div className="gi-feedback-main">
                        {feedback.type === "success" ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                        <div>
                            <strong>{feedback.title}</strong>
                            <div className="gi-feedback-detail">{feedback.detail}</div>
                        </div>
                    </div>

                    {feedback.type === "error" && (
                        <button
                            type="button"
                            className="pa-btn-outline"
                            style={{ padding: "7px 16px", fontSize: "13px" }}
                            onClick={() => navigate("/registro-productos")}
                        >
                            {inv.goToAddProduct}
                        </button>
                    )}
                </div>
            )}

            <SessionScanTable sessionLog={sessionLog} onClear={() => setSessionLog([])} />
        </div>
    );
};

export default ScannerStockAdder;
