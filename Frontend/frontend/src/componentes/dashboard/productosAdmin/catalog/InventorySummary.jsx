import React from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Muestra el costo total del inventario, unidades totales y ganancia potencial sin IVA.
 */
const InventorySummary = ({ costoTotalInventario, cantidadTotalProductos, gananciaSinIva }) => {
    const { dict, locale } = useLanguage();
    const s = dict.productos.summary;

    return (
        <div className="inventory-summary-container">
            <div>
                <h4 className="inventory-summary-title">{s.inventoryCost}</h4>
                <p className="inventory-summary-value brand-color">
                    ${costoTotalInventario.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </p>
            </div>
            <div className="inventory-summary-divider">
                <h4 className="inventory-summary-title">{s.totalUnits}</h4>
                <p className="inventory-summary-value dark-color">
                    {cantidadTotalProductos.toLocaleString(locale)}
                </p>
            </div>
            <div className="inventory-summary-divider">
                <h4 className="inventory-summary-title">{s.potentialProfit}</h4>
                <p className="inventory-summary-value brand-color">
                    ${gananciaSinIva.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </p>
            </div>
        </div>
    );
};

export default InventorySummary;
