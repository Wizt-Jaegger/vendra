import { getApiBaseUrl } from "../../../../config";

/**
 * Devuelve dinámicamente la URL base para las peticiones de pedidos.
 *
 * @returns {string}
 */
export const getPedidosApiBase = () => getApiBaseUrl();

export const BUSINESS = {
  nombre: "Mi Tienda",
  titular: "",
  regimen: "",
  rfc: "",
  direccion: "",
};

export const CONTACT_OPTIONS = {
  apiWhatsapp: "WhatsApp",
  Mail: "Correo",
  both: "WhatsApp + Correo",
  none: "Sin contacto digital",
};

export const STATUS_TRANSITIONS = {
  pendiente: ["enviado", "cancelado"],
  enviado: ["recibido", "cancelado"],
  recibido: [],
  cancelado: [],
};

export const STATUS_LABELS = {
  pendiente: "Pendiente",
  enviado: "Enviado",
  recibido: "Recibido",
  cancelado: "Cancelado",
};

/**
 * Construye encabezados HTTP con token JWT para el módulo de pedidos.
 */
export function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * Ejecuta peticiones HTTP al backend validando JSON y extrayendo errores de validación.
 */
export async function apiFetch(path, options = {}, errMessages = {}) {
  const res = await fetch(`${getPedidosApiBase()}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  });
  const ct = res.headers.get("content-type");
  if (!ct || !ct.includes("application/json")) {
    throw new Error(
      errMessages.htmlResponseError ||
        "El servidor respondio con HTML. Verifica la URL y las rutas del backend."
    );
  }
  const data = await res.json();
  if (!res.ok) {
    if (data.errors) {
      throw new Error(Object.values(data.errors).flat().join(" | "));
    }
    throw new Error(data.error || data.message || errMessages.serverError || "Error de servidor");
  }
  return data;
}

/**
 * Calcula puntaje de prioridad de reabastecimiento por proveedor (urgencia, velocidad de venta y valor).
 */
export function scoreProveedores(proveedores, productos, ventas) {
  const salesMap = {};
  const firstSaleDate = {};
  const lastSaleDate = {};

  ventas.forEach((v) => {
    if (v.statusVenta !== "pagada") return;
    const date = new Date(v.timeOfFinish || v.created_at);
    (v.Productos || []).forEach((item) => {
      const id = item.id;
      salesMap[id] = (salesMap[id] || 0) + (item.cantidad || 0);
      if (!firstSaleDate[id] || date < firstSaleDate[id]) firstSaleDate[id] = date;
      if (!lastSaleDate[id] || date > lastSaleDate[id]) lastSaleDate[id] = date;
    });
  });

  function velocity(id) {
    const sold = salesMap[id] || 0;
    if (!sold) return 0;
    const first = firstSaleDate[id];
    const last = lastSaleDate[id];
    if (!first || !last) return 0;
    const days = Math.max(1, (last - first) / 86400000);
    return sold / days;
  }

  return proveedores
    .map((pv) => {
      const myProducts = productos.filter(
        (p) => p.proveedor?.trim().toLowerCase() === pv.nombre?.trim().toLowerCase()
      );
      if (myProducts.length === 0) {
        return { ...pv, score: 0, urgentCount: 0, myProducts: [], velocities: {} };
      }

      const urgent = myProducts.filter((p) => parseInt(p.cantidad, 10) <= 5);
      const urgencyScore = urgent.length / myProducts.length;

      const vels = {};
      let totalVel = 0;
      myProducts.forEach((p) => {
        const v = velocity(p.id);
        vels[p.id] = v;
        totalVel += v;
      });
      const avgVel = totalVel / myProducts.length;

      const restockValue = urgent.reduce((s, p) => {
        const needed = Math.max(0, 20 - parseInt(p.cantidad, 10));
        return s + needed * parseFloat(p.precio_compra || 0);
      }, 0);

      const score =
        urgencyScore * 0.4 + Math.min(avgVel / 5, 1) * 0.35 + Math.min(restockValue / 5000, 1) * 0.25;

      return {
        ...pv,
        score,
        urgentCount: urgent.length,
        totalProducts: myProducts.length,
        avgVelocity: avgVel,
        restockValue,
        myProducts,
        velocities: vels,
      };
    })
    .filter((pv) => pv.totalProducts > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

/**
 * Construye filas normalizadas de artículos para impresión y exportación.
 */
export function buildOrderRows(items, productos) {
  return items.map((item) => {
    const p = productos.find((pr) => pr.id === item.idProducto);
    return {
      nombre: p?.nombre ?? `Producto #${item.idProducto}`,
      codigo_barra: p?.codigo_barra ?? "",
      unidad_medida: p?.unidad_medida ?? "PZA",
      cantidad: item.cantidad,
      cantidadRecibida: item.cantidadRecibida ?? null,
      precio_compra: parseFloat(p?.precio_compra ?? 0),
      subtotal: item.cantidad * parseFloat(p?.precio_compra ?? 0),
    };
  });
}

/**
 * Abre una ventana de impresión HTML formateada para descargar el pedido como PDF.
 */
export function exportPDF(pedido, items, productos, proveedor, pedDict, bizDict, locale = "es-MX") {
  const rows = buildOrderRows(items, productos);
  const total = rows.reduce((s, r) => s + r.subtotal, 0);
  const fecha = new Date().toLocaleDateString(locale, { day: "2-digit", month: "long", year: "numeric" });
  const isRecibido = pedido?.statusPedido === "recibido";
  const doc = pedDict?.exportDoc;
  const statuses = pedDict?.statuses || STATUS_LABELS;
  const bizNombre = bizDict?.legal_name || bizDict?.store_name || bizDict?.name || BUSINESS.nombre;
  const bizTitular = bizDict?.owner_name || bizDict?.owner || BUSINESS.titular;
  const bizRegimen = bizDict?.tax_regime || bizDict?.regime || BUSINESS.regimen;
  const bizRfc = bizDict?.tax_id || bizDict?.rfc || BUSINESS.rfc;
  const bizDir =
    [bizDict?.address_line1, bizDict?.address_line2].filter(Boolean).join(", ") ||
    bizDict?.fullAddress ||
    BUSINESS.direccion;
  const accentColor = bizDict?.accent_color || "#06b6d4";
  const currencySymbol = bizDict?.currency_symbol || "$";
  const decimals = Number.isInteger(bizDict?.currency_decimals) ? bizDict.currency_decimals : 2;
  const fmtMoney = (val) => `${currencySymbol}${Number(val || 0).toFixed(decimals)}`;
  const metaParts = [bizTitular, bizRegimen, bizRfc].filter(Boolean).join(" &nbsp;|&nbsp; ");

  const orderHeading = (doc?.orderNum || "Pedido #{{id}}").replace("{{id}}", pedido?.id ?? (doc?.newTag || "NUEVO"));

  const html = `<!DOCTYPE html>
<html lang="${locale.startsWith("en") ? "en" : "es"}">
<head>
<meta charset="UTF-8"/>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #1f2937; margin: 30px; }
  h1   { font-size: 16px; color: ${accentColor}; margin: 0; }
  .header { border-bottom: 2px solid ${accentColor}; padding-bottom: 10px; margin-bottom: 16px; }
  .meta { display: flex; justify-content: space-between; margin-bottom: 12px; font-size: 11px; color: #4b5563; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th { background: ${accentColor}; color: white; padding: 8px; text-align: left; font-size: 11px; }
  td { padding: 7px 8px; border-bottom: 1px solid #e5e7eb; }
  tr:nth-child(even) td { background: #f8fafc; }
  .total-row td { font-weight: bold; border-top: 2px solid ${accentColor}; }
  .footer { margin-top: 24px; font-size: 10px; color: #6b7280; border-top: 1px solid #d1d5db; padding-top: 8px; }
  .prov-box { background: #f8fafc; border-left: 3px solid ${accentColor}; padding: 8px 12px; margin-bottom: 12px; font-size: 11px; }
  .business-box { margin-bottom: 4px; font-size: 11px; color: #4b5563; }
  .diff-cell { color: #dc2626; font-weight: bold; }
</style>
</head>
<body>
<div class="header">
  <h1>${bizNombre}</h1>
  ${metaParts ? `<div class="business-box">${metaParts}</div>` : ""}
  ${bizDir ? `<div class="business-box">${bizDir}</div>` : ""}
</div>
<div class="meta">
  <span><strong>${orderHeading}</strong>${pedido?.statusPedido ? ` &nbsp;·&nbsp; ${doc?.statusWord || "Estado:"} ${statuses[pedido.statusPedido] ?? pedido.statusPedido}` : ""}</span>
  <span>${doc?.printDate || "Fecha de impresión:"} ${fecha}</span>
</div>
${proveedor ? `
<div class="prov-box">
  <strong>${doc?.providerWord || "Proveedor:"}</strong> ${proveedor.nombre}<br/>
  ${proveedor.mail ? `${doc?.emailWord || "Correo:"} ${proveedor.mail}<br/>` : ""}
  ${proveedor.whatsapp ? `${doc?.whatsappWord || "WhatsApp:"} ${proveedor.whatsapp}<br/>` : ""}
  ${proveedor.numeroTelefono ? `${doc?.telWord || "Tel:"} ${proveedor.numeroTelefono}<br/>` : ""}
  ${proveedor.direccion ? `${doc?.providerAddress || "Domicilio proveedor:"} ${proveedor.direccion}` : ""}
</div>` : ""}
<table>
  <thead>
    <tr>
      <th>${doc?.colIndex || "#"}</th><th>${doc?.colProduct || "Producto"}</th><th>${doc?.colCode || "Código"}</th><th>${doc?.colUnit || "U.M."}</th>
      <th>${doc?.colOrdered || "Cant. Pedida"}</th>
      ${isRecibido ? `<th>${doc?.colReceived || "Cant. Recibida"}</th><th>${doc?.colDiff || "Diferencia"}</th>` : ""}
      <th>${doc?.colPurchasePrice || "P. Compra"}</th><th>${doc?.colSubtotal || "Subtotal"}</th>
    </tr>
  </thead>
  <tbody>
    ${rows
      .map((r, i) => {
        const diff = r.cantidadRecibida != null ? r.cantidadRecibida - r.cantidad : null;
        return `<tr>
        <td>${i + 1}</td>
        <td>${r.nombre}</td>
        <td>${r.codigo_barra}</td>
        <td>${r.unidad_medida}</td>
        <td style="text-align:center">${r.cantidad}</td>
        ${isRecibido ? `
          <td style="text-align:center">${r.cantidadRecibida ?? r.cantidad}</td>
          <td class="${diff != null && diff < 0 ? "diff-cell" : ""}" style="text-align:center">
            ${diff != null ? (diff === 0 ? "OK" : diff) : "—"}
          </td>` : ""}
        <td>${fmtMoney(r.precio_compra)}</td>
        <td>${fmtMoney(r.subtotal)}</td>
      </tr>`;
      })
      .join("")}
    <tr class="total-row">
      <td colspan="${isRecibido ? 9 : 7}" style="text-align:right">${doc?.estTotal || "TOTAL ESTIMADO"}</td>
      <td>${fmtMoney(total)}</td>
    </tr>
  </tbody>
</table>
<div class="footer">
  ${(doc?.generatedOn || "Documento generado el {{date}}").replace("{{date}}", fecha)} &nbsp;|&nbsp; ${bizNombre}${bizRfc ? ` &nbsp;|&nbsp; ${bizRfc}` : ""}
</div>
</body>
</html>`;

  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 500);
}

/**
 * Genera y descarga un archivo CSV compatible con Excel con el desglose del pedido.
 */
export function exportExcel(pedido, items, productos, proveedor, pedDict, bizDict, locale = "es-MX") {
  const rows = buildOrderRows(items, productos);
  const total = rows.reduce((s, r) => s + r.subtotal, 0);
  const fecha = new Date().toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const doc = pedDict?.exportDoc;
  const bizNombre = bizDict?.legal_name || bizDict?.store_name || bizDict?.name || BUSINESS.nombre;
  const bizTitular = bizDict?.owner_name || bizDict?.owner || BUSINESS.titular;
  const bizRegimen = bizDict?.tax_regime || bizDict?.regime || BUSINESS.regimen;
  const bizRfc = bizDict?.tax_id || bizDict?.rfc || BUSINESS.rfc;
  const bizDir =
    [bizDict?.address_line1, bizDict?.address_line2].filter(Boolean).join(", ") ||
    bizDict?.fullAddress ||
    BUSINESS.direccion;
  const currencySymbol = bizDict?.currency_symbol || "$";
  const decimals = Number.isInteger(bizDict?.currency_decimals) ? bizDict.currency_decimals : 2;

  const headers = [
    doc?.colIndex || "#",
    doc?.colProduct || "Producto",
    doc?.csvBarcode || "Código de Barra",
    doc?.csvUnit || "Unidad Medida",
    doc?.csvOrdered || "Cantidad Pedida",
    doc?.csvReceived || "Cant. Recibida",
    doc?.csvPrice || "Precio Compra",
    doc?.colSubtotal || "Subtotal",
  ];
  const dataRows = rows.map((r, i) => [
    i + 1,
    `"${r.nombre}"`,
    `"${r.codigo_barra}"`,
    `"${r.unidad_medida}"`,
    r.cantidad,
    r.cantidadRecibida ?? r.cantidad,
    r.precio_compra.toFixed(2),
    r.subtotal.toFixed(2),
  ]);

  const orderTag = (doc?.orderNum || "Pedido #{{id}}").replace("{{id}}", pedido?.id ?? (doc?.newTag || "NUEVO"));

  const meta = [
    [`"${bizNombre}"`],
    [`"${bizTitular} | ${bizRegimen} | ${bizRfc}"`],
    [`"${bizDir}"`],
    [],
    [`"${orderTag}"`, "", "", `"${(doc?.csvDate || "Fecha: {{date}}").replace("{{date}}", fecha)}"`],
    proveedor ? [`"${doc?.providerWord || "Proveedor:"} ${proveedor.nombre}"`, "", "", `"${doc?.csvContact || "Contacto:"} ${proveedor.mail || ""} ${proveedor.whatsapp || ""}"`] : [],
    [],
    headers.map((h) => `"${h}"`),
  ];

  const csvLines = [
    ...meta.map((r) => r.join(",")),
    ...dataRows.map((r) => r.join(",")),
    [],
    [`"${doc?.estTotal || "TOTAL ESTIMADO"}"`, "", "", "", "", "", "", `"${currencySymbol}${total.toFixed(decimals)}"`],
  ];

  const csv = csvLines.map((l) => (Array.isArray(l) ? l.join(",") : l)).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `pedido_${pedido?.id ?? "nuevo"}_${fecha.replace(/\//g, "-")}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
