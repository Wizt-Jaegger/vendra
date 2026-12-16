import React from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Tabla de historial de escaneos realizados durante la sesión actual de inventario.
 */
const SessionScanTable = ({ sessionLog, onClear }) => {
    const { dict, t } = useLanguage();
    if (sessionLog.length === 0) return null;

    const inv = dict.productos.inventory;
    const totalEscaneados = sessionLog.reduce((sum, item) => sum + item.sumados, 0);
    const unitLabel = totalEscaneados === 1 ? inv.unitSingular : inv.unitPlural;

    return (
        <>
            <div className="gi-session-header">
                <h4 className="gi-session-title">
                    {t("productos.inventory.sessionTitle", { count: totalEscaneados, unitLabel })}
                </h4>
                <button
                    type="button"
                    className="pa-btn-outline"
                    style={{ padding: "5px 14px", fontSize: "12px" }}
                    onClick={onClear}
                >
                    {inv.clearHistory}
                </button>
            </div>

            <div className="product-table-container">
                <table className="product-table">
                    <thead>
                        <tr>
                            <th>{inv.tableProduct}</th>
                            <th>{inv.tableBarcode}</th>
                            <th>{inv.tableAdded}</th>
                            <th>{inv.tableCurrentStock}</th>
                            <th>{inv.tableLastScan}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sessionLog.map((item) => (
                            <tr key={item.id} style={{ cursor: "default" }}>
                                <td style={{ fontWeight: "bold" }}>{item.nombre}</td>
                                <td>{item.codigo_barra}</td>
                                <td>
                                    <span className="gi-count-pill">+{item.sumados}</span>
                                </td>
                                <td>{item.stockActual}</td>
                                <td style={{ color: "rgba(255,255,255,0.65)" }}>{item.hora}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default SessionScanTable;
