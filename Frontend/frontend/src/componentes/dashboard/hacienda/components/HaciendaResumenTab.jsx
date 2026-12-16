import React from "react";
import { TrendingUp, Zap, AlertTriangle, DollarSign, CheckCircle2 } from "lucide-react";
import { KPI, Row } from "./HaciendaAtoms";
import { fmt, fmtK } from "../utils/haciendaCalculations";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Pestaña de resumen fiscal con KPIs del mes, flujo mensual, proyección anual y total SAT.
 */
const HaciendaResumenTab = ({ metricas, mes, anio }) => {
  const { dict, t } = useLanguage();
  const h = dict.hacienda;
  const rs = h.resumen;

  const {
    ventasMes,
    pedidosMes,
    ingresosVentas,
    paquetesVendidosMes,
    ingresosSoloProductos,
    ingresosSoloPaquetes,
    costoMercancia,
    ivaTrasladado,
    ivaAcreditable,
    gastosOperativos,
    numCajeros,
    salUnitario,
    totalLaboral,
    utilidadFiscal,
    isrMensual,
    ivaNeto,
    ivaPagar,
    ivaFavor,
    totalSAT,
    utilidadNeta,
    proyAnual,
  } = metricas;

  return (
    <div>
      <div className="kpi-grid" style={{ marginBottom: "1.5rem" }}>
        <KPI
          label={rs.kpiMonthIncome}
          value={fmtK(ingresosVentas)}
          sub={t("hacienda.resumen.kpiMonthIncomeSub", {
            sales: ventasMes.length,
            packages: paquetesVendidosMes,
          })}
          color="green-border"
        />
        {ingresosSoloPaquetes > 0 && (
          <KPI
            label={rs.kpiPackageIncome}
            value={fmtK(ingresosSoloPaquetes)}
            sub={t("hacienda.resumen.kpiPackageIncomeSub", {
              amount: fmtK(ingresosSoloProductos),
            })}
            color="green-border"
          />
        )}
        <KPI
          label={rs.kpiCogs}
          value={fmtK(costoMercancia)}
          sub={t("hacienda.resumen.kpiCogsSub", { orders: pedidosMes.length })}
          color="amber-border"
        />
        <KPI label={rs.kpiOpex} value={fmtK(gastosOperativos)} sub={rs.kpiOpexSub} color="" />
        <KPI
          label={rs.kpiPayroll}
          value={fmtK(totalLaboral)}
          sub={t("hacienda.resumen.kpiPayrollSub", {
            count: numCajeros,
            plural: numCajeros !== 1 ? "s" : "",
            salary: fmt(salUnitario),
          })}
          color=""
        />
        <KPI label={rs.kpiIsr} value={fmtK(isrMensual)} sub={rs.kpiIsrSub} color="red-border" />
        <KPI
          label={rs.kpiVat}
          value={
            ivaFavor > 0
              ? t("hacienda.resumen.vatCreditBalance", { amount: fmtK(ivaFavor) })
              : fmtK(ivaPagar)
          }
          sub={ivaFavor > 0 ? rs.vatCreditSub : rs.vatDebitSub}
          color={ivaFavor > 0 ? "green-border" : "amber-border"}
        />
      </div>

      <div className="two-col-grid" style={{ marginBottom: "1.5rem" }}>
        <div className="glass-section" style={{ margin: 0 }}>
          <div className="chart-title">
            <TrendingUp size={16} />{" "}
            {t("hacienda.resumen.monthFlowTitle", { month: h.months[mes - 1], year: anio })}
          </div>
          <Row label={rs.rowSalesNoVat} value={fmt(ingresosVentas)} success />
          {ingresosSoloPaquetes > 0 && (
            <>
              <Row label={rs.rowByProducts} value={fmt(ingresosSoloProductos)} indent />
              <Row label={rs.rowByPackages} value={fmt(ingresosSoloPaquetes)} indent />
            </>
          )}
          <Row label={rs.rowCogs} value={fmt(costoMercancia)} indent />
          <Row label={rs.rowOpex} value={fmt(gastosOperativos)} indent />
          <Row label={rs.rowPayroll} value={fmt(totalLaboral)} indent />
          <Row label={rs.rowTaxProfit} value={fmt(utilidadFiscal)} highlight />
          <Row label={rs.rowIsrProv} value={fmt(isrMensual)} danger indent />
          <Row
            label={ivaNeto >= 0 ? rs.rowVatPay : rs.rowVatCredit}
            value={fmt(Math.abs(ivaNeto))}
            danger={ivaNeto >= 0}
            success={ivaNeto < 0}
            indent
          />
          <div className="divider" />
          <Row
            label={rs.rowNetProfit}
            value={fmt(utilidadNeta)}
            success={utilidadNeta >= 0}
            danger={utilidadNeta < 0}
            highlight
          />
        </div>

        <div className="glass-section" style={{ margin: 0 }}>
          <div className="chart-title">
            <Zap size={16} /> {rs.annualProjTitle}
          </div>
          <Row label={rs.annualIncome} value={fmt(proyAnual.ingresos)} success />
          <Row label={rs.annualDeductions} value={fmt(proyAnual.deducciones)} indent />
          <Row label={rs.annualIsr} value={fmt(proyAnual.isr)} danger indent />
          <div className="divider" />
          <Row
            label={rs.annualNet}
            value={fmt(proyAnual.neta)}
            success={proyAnual.neta >= 0}
            danger={proyAnual.neta < 0}
            highlight
          />
          <div className="info-note">
            <AlertTriangle size={13} />
            {rs.annualNote}
          </div>

          <div className="chart-title" style={{ marginTop: "1.25rem" }}>
            <DollarSign size={16} /> {rs.vatBreakdownTitle}
          </div>
          <Row label={rs.vatCollected} value={fmt(ivaTrasladado)} />
          <Row label={rs.vatPaid} value={fmt(ivaAcreditable)} indent />
          <Row
            label={ivaNeto >= 0 ? rs.vatToPaySat : rs.vatFavorLabel}
            value={fmt(Math.abs(ivaNeto))}
            danger={ivaNeto >= 0}
            success={ivaNeto < 0}
            highlight
          />
        </div>
      </div>

      <div className={`sat-banner ${totalSAT > 0 ? "due" : "favor"}`}>
        <div className="sat-banner-label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {totalSAT > 0 ? (
            <>
              <AlertTriangle size={15} /> {rs.satDueLabel}
            </>
          ) : (
            <>
              <CheckCircle2 size={15} /> {rs.satFavorBanner}
            </>
          )}
        </div>
        <div className="sat-banner-amount">{fmt(totalSAT)}</div>
        <div className="sat-banner-breakdown">
          ISR: {fmt(isrMensual)} &nbsp;·&nbsp; IVA: {fmt(ivaPagar)}
          {ivaFavor > 0 && (
            <span>
              {" "}
              &nbsp;·&nbsp; {rs.satVatCreditTag} {fmt(ivaFavor)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default HaciendaResumenTab;
