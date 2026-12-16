import React from "react";
import { AlertTriangle, FileText, DollarSign, Check } from "lucide-react";
import { Row } from "./HaciendaAtoms";
import { fmt } from "../utils/haciendaCalculations";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Pestaña de declaración mensual SAT con desglose de ISR, IVA, calendario y lista de verificación.
 */
const HaciendaDeclaracionTab = ({ metricas, productos, mes, anio }) => {
  const { dict, t } = useLanguage();
  const h = dict.hacienda;
  const dc = h.declaracion;

  const {
    ventasMes,
    ingresosVentas,
    ingresosSoloProductos,
    ingresosSoloPaquetes,
    costoMercancia,
    gastosOperativos,
    totalNomina,
    cuotasImss,
    totalDeducciones,
    utilidadFiscal,
    isrMensual,
    ivaTrasladado,
    ivaAcreditable,
    ivaNeto,
    ivaPagar,
    ivaFavor,
    totalSAT,
    utilidadNeta,
  } = metricas;

  const invValor = productos.reduce(
    (s, p) => s + (parseFloat(p.precio_compra) || 0) * (parseInt(p.cantidad, 10) || 0),
    0
  );

  return (
    <div className="declaracion-grid">
      <div className="glass-section" style={{ margin: 0 }}>
        <div className="chart-title">
          <FileText size={16} />{" "}
          {t("hacienda.declaracion.monthlyTitle", { month: h.months[mes - 1], year: anio })}
        </div>

        <div className="decl-block">
          <div className="decl-block-title">{dc.secA}</div>
          <Row label={dc.secARowTotal} value={fmt(ingresosVentas)} success />
          <Row label={dc.secARowProds} value={fmt(ingresosSoloProductos)} indent />
          <Row label={dc.secARowPkgs} value={fmt(ingresosSoloPaquetes)} indent />
          <Row
            label={dc.secARowTx}
            value={t("hacienda.declaracion.secARowTxVal", { count: ventasMes.length })}
          />
        </div>

        <div className="decl-block">
          <div className="decl-block-title">{dc.secB}</div>
          <Row label={dc.secBRowCogs} value={fmt(costoMercancia)} />
          <Row label={dc.secBRowOpex} value={fmt(gastosOperativos)} indent />
          <Row label={dc.secBRowSalaries} value={fmt(totalNomina)} indent />
          <Row label={dc.secBRowImss} value={fmt(cuotasImss)} indent />
          <Row label={dc.secBRowTotal} value={fmt(totalDeducciones)} highlight />
        </div>

        <div className="decl-block">
          <div className="decl-block-title">{dc.secC}</div>
          <Row label={dc.secCRowProfit} value={fmt(utilidadFiscal)} />
          <Row label={dc.secCRowRate} value="30%" />
          <Row label={dc.secCRowIsr} value={fmt(isrMensual)} danger highlight />
        </div>

        <div className="decl-block">
          <div className="decl-block-title">{dc.secD}</div>
          <Row label={dc.secDRowCollected} value={fmt(ivaTrasladado)} />
          <Row label={dc.secDRowCredited} value={fmt(ivaAcreditable)} indent />
          {ivaNeto >= 0 ? (
            <Row label={dc.secDRowDue} value={fmt(ivaPagar)} danger highlight />
          ) : (
            <Row label={dc.secDRowFavor} value={fmt(ivaFavor)} success highlight />
          )}
        </div>

        <div className="decl-block final-block">
          <div className="decl-block-title">{dc.secE}</div>
          <Row label={dc.secERowIsr} value={fmt(isrMensual)} danger />
          <Row label={dc.secERowVat} value={fmt(ivaPagar)} danger />
          <div className="divider" />
          <Row label={dc.secERowTotal} value={fmt(totalSAT)} danger highlight />
          <Row
            label={dc.secERowNet}
            value={fmt(utilidadNeta)}
            success={utilidadNeta >= 0}
            danger={utilidadNeta < 0}
          />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div className="glass-section" style={{ margin: 0 }}>
          <div className="chart-title">
            <AlertTriangle size={16} /> {dc.satDatesTitle}
          </div>
          <div className="dates-list">
            {dc.satDates.map(({ date, desc }) => (
              <div key={date} className="date-row">
                <span className="date-badge">{date}</span>
                <span className="date-desc">{desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-section" style={{ margin: 0 }}>
          <div className="chart-title">
            <FileText size={16} /> {dc.checklistTitle}
          </div>
          <div className="checklist">
            {dc.checklistItems.map((item) => (
              <div key={item} className="check-item">
                <span className="check-icon">
                  <Check size={13} />
                </span>{" "}
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="glass-section" style={{ margin: 0 }}>
          <div className="chart-title">
            <DollarSign size={16} /> {dc.fiscalInvTitle}
          </div>
          <p className="section-hint" style={{ marginBottom: ".75rem" }}>
            {dc.fiscalInvHint}
          </p>
          <Row label={dc.fiscalInvCurrent} value={fmt(invValor)} />
          <Row label={dc.fiscalInvCogs} value={fmt(costoMercancia)} success />
        </div>
      </div>
    </div>
  );
};

export default HaciendaDeclaracionTab;
