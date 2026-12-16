import React from "react";
import { ListFilter } from "lucide-react";
import DonutChart from "./DonutChart";
import { TIPO_VENTA_CONFIG } from "./ventasConstants";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Panel superior de métricas financieras de ventas y barra de filtros.
 */
const VentasSummaryBar = ({
  totalEfectivo,
  totalBanco,
  ventasPagadasCount,
  ventasPendientesCount,
  conteosPorTipo,
  filtroIdVenta,
  onFiltroIdVentaChange,
  filtroFolio,
  onFiltroFolioChange,
  filtroNombreCajero,
  onFiltroNombreCajeroChange,
  usuarios,
  filtroTipoVenta,
  onFiltroTipoVentaChange,
}) => {
  const { dict, locale } = useLanguage();
  const gv = dict.ventas.gestion;
  const pt = dict.ventas.paymentTypes;

  return (
    <>
      <div className="inventory-summary-container">
        <div>
          <h4 className="inventory-summary-title">{gv.totalCash}</h4>
          <p className="inventory-summary-value brand-color">
            ${totalEfectivo.toLocaleString(locale, { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="inventory-summary-divider">
          <h4 className="inventory-summary-title">{gv.totalBank}</h4>
          <p className="inventory-summary-value dark-color">
            ${totalBanco.toLocaleString(locale, { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="inventory-summary-divider">
          <h4 className="inventory-summary-title">{gv.completedSales}</h4>
          <p className="inventory-summary-value dark-color">
            {ventasPagadasCount} <span className="inventory-summary-unit">{gv.salesUnit}</span>
          </p>
        </div>
        <div className="inventory-summary-divider">
          <h4 className="inventory-summary-title">{gv.pausedSales}</h4>
          <p className="inventory-summary-value" style={{ color: "#f39c12" }}>
            {ventasPendientesCount} <span className="inventory-summary-unit">{gv.pendingUnit}</span>
          </p>
        </div>
        <div className="inventory-summary-divider gv-chart-section">
          <h4 className="inventory-summary-title">{gv.paymentMethods}</h4>
          <DonutChart segments={conteosPorTipo} size={80} />
        </div>
      </div>

      <div className="gv-filters-bar">
        <input
          type="text"
          className="gv-filter-input"
          placeholder={gv.searchIdPlaceholder}
          value={filtroIdVenta}
          onChange={(e) => onFiltroIdVentaChange(e.target.value)}
        />
        <input
          type="text"
          className="gv-filter-input"
          placeholder={gv.searchFolioPlaceholder}
          value={filtroFolio}
          onChange={(e) => onFiltroFolioChange(e.target.value)}
        />
        <div className="gv-filter-datalist-wrapper">
          <input
            type="text"
            className="gv-filter-input"
            placeholder={gv.searchCashierPlaceholder}
            list="lista-cajeros"
            value={filtroNombreCajero}
            onChange={(e) => onFiltroNombreCajeroChange(e.target.value)}
          />
          <datalist id="lista-cajeros">
            {usuarios.map((u) => (
              <option key={u.id} value={u.name} />
            ))}
          </datalist>
        </div>
        <div className="gv-filter-select-wrapper">
          <ListFilter size={15} className="gv-filter-select-icon" />
          <select
            className="gv-filter-select"
            value={filtroTipoVenta}
            onChange={(e) => onFiltroTipoVentaChange(e.target.value)}
          >
            <option value="">{gv.allTypes}</option>
            {Object.keys(TIPO_VENTA_CONFIG).map((key) => (
              <option key={key} value={key}>
                {pt[key]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
};

export default VentasSummaryBar;
