import { getApiBaseUrl } from "../../../../config";

/**
 * Obtiene dinámicamente la URL base del módulo de Hacienda.
 *
 * @returns {string}
 */
export const getHaciendaApi = () => getApiBaseUrl();

export const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const ISR_RATE = 0.30;
export const IVA_RATE = 0.16;
export const IMSS_FACTOR = 0.22;

/**
 * Convierte cadenas JSON o arreglos en un arreglo seguro.
 */
export const parseArr = (raw) =>
  typeof raw === "string" ? JSON.parse(raw || "[]") : raw || [];

/**
 * Formatea una cantidad monetaria con dos decimales.
 */
export const fmt = (n) =>
  "$" + (Math.abs(n) || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Formatea una cantidad monetaria redondeada sin decimales.
 */
export const fmtK = (n) =>
  "$" + (Math.abs(n) || 0).toLocaleString("es-MX", { minimumFractionDigits: 0 });

/**
 * Construye encabezados HTTP con el token JWT almacenado.
 */
export const authCfg = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
});

/**
 * Calcula ingresos, costo de mercancía, gastos operativos, nómina, ISR e IVA del período.
 */
export function calcularMetricasFiscales({ ventas, pedidos, productos, cajeros, form, mes, anio }) {
  const ventasMes = ventas.filter((v) => {
    const d = new Date(v.timeOfStart || v.created_at);
    return d.getMonth() + 1 === mes && d.getFullYear() === anio && v.statusVenta === "pagada";
  });

  const pedidosMes = pedidos.filter((p) => {
    const d = new Date(p.fechaRecibido || p.updated_at);
    return d.getMonth() + 1 === mes && d.getFullYear() === anio && p.statusPedido === "recibido";
  });

  const ingresosVentas = ventasMes.reduce((sum, v) => {
    const fromProductos = parseArr(v.Productos).reduce(
      (s, p) => s + (parseFloat(p.precio) || 0) * (parseInt(p.cantidad, 10) || 0),
      0
    );
    const fromPaquetes = parseArr(v.Paquetes).reduce(
      (s, p) => s + (parseFloat(p.precio) || 0) * (parseInt(p.cantidad, 10) || 0),
      0
    );
    return sum + fromProductos + fromPaquetes;
  }, 0);

  const paquetesVendidosMes = ventasMes.reduce(
    (sum, v) => sum + parseArr(v.Paquetes).reduce((s, p) => s + (parseInt(p.cantidad, 10) || 0), 0),
    0
  );

  const ingresosSoloProductos = ventasMes.reduce(
    (sum, v) =>
      sum +
      parseArr(v.Productos).reduce(
        (s, p) => s + (parseFloat(p.precio) || 0) * (parseInt(p.cantidad, 10) || 0),
        0
      ),
    0
  );

  const ingresosSoloPaquetes = ingresosVentas - ingresosSoloProductos;

  const prodMap = {};
  productos.forEach((p) => {
    prodMap[p.id] = p;
  });

  const costoMercancia = pedidosMes.reduce(
    (sum, ped) =>
      sum +
      parseArr(ped.productos).reduce((s, item) => {
        const prod = prodMap[item.idProducto];
        const costo = prod ? parseFloat(prod.precio_compra) : 0;
        return s + costo * (parseInt(item.cantidad, 10) || 0);
      }, 0),
    0
  );

  const ivaTrasladado = ingresosVentas * IVA_RATE;
  const ivaAcreditable = costoMercancia * IVA_RATE;

  const g = (field) => parseFloat(form[field]) || 0;
  const gastosOperativos =
    g("gasto_agua") +
    g("gasto_luz") +
    g("gasto_internet") +
    g("gasto_gas") +
    g("gasto_gasolina") +
    g("gasto_coche_mantenimiento") +
    g("gasto_renta") +
    g("gasto_papeleria");

  const numCajeros = cajeros.length || 0;
  const salUnitario = parseFloat(form.salario_por_empleado) || 0;
  const totalNomina = salUnitario * numCajeros;
  const cuotasImss = parseFloat(form.cuotas_imss) || totalNomina * IMSS_FACTOR;
  const totalLaboral = totalNomina + cuotasImss;

  const totalDeducciones = costoMercancia + gastosOperativos + totalLaboral;
  const utilidadFiscal = Math.max(ingresosVentas - totalDeducciones, 0);
  const isrMensual = utilidadFiscal * ISR_RATE;

  const ivaNeto = ivaTrasladado - ivaAcreditable;
  const ivaPagar = Math.max(ivaNeto, 0);
  const ivaFavor = ivaNeto < 0 ? Math.abs(ivaNeto) : 0;

  const totalSAT = isrMensual + ivaPagar;
  const utilidadNeta = ingresosVentas - totalDeducciones - totalSAT;

  return {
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
    totalNomina,
    cuotasImss,
    totalLaboral,
    totalDeducciones,
    utilidadFiscal,
    isrMensual,
    ivaNeto,
    ivaPagar,
    ivaFavor,
    totalSAT,
    utilidadNeta,
    proyAnual: {
      ingresos: ingresosVentas * 12,
      deducciones: totalDeducciones * 12,
      isr: isrMensual * 12,
      neta: utilidadNeta * 12,
    },
  };
}
