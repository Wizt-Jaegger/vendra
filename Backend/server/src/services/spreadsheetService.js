import fs from "node:fs";
import path from "node:path";
import { createZipBuffer, readZipBuffer } from "../utils/zip.js";

/**
 * Columnas canónicas unificadas para exportación, plantilla e importación de productos.
 */
export const SPREADSHEET_COLUMNS = [
  "Nombre",
  "Descripcion",
  "Cantidad",
  "Unidad Medida",
  "Categoria",
  "Codigo Barra",
  "Precio Compra",
  "Precio Venta",
  "Marca",
  "Proveedor",
];

const HEADER_ALIASES = {
  nombre: 0,
  descripcion: 1,
  cantidad: 2,
  "unidad medida": 3,
  unidad_medida: 3,
  categoria: 4,
  "codigo barra": 5,
  codigo_barra: 5,
  "codigo de barra": 5,
  "precio compra": 6,
  precio_compra: 6,
  "precio venta": 7,
  precio_venta: 7,
  marca: 8,
  proveedor: 9,
};

/**
 * Limpia caracteres de control y BOM UTF-8 devolviendo texto seguro.
 *
 * @param {unknown} value - Valor de entrada.
 * @returns {string|null}
 */
export function ensureUtf8(value) {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value)
    .replace(/^\uFEFF/, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

/**
 * Recorta y normaliza un campo textual devolviendo null si queda vacío.
 *
 * @param {unknown} value - Valor a limpiar.
 * @returns {string|null}
 */
export function cleanText(value) {
  const text = ensureUtf8(value);
  if (text === null) return null;
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Convierte un texto monetario o numérico a número flotante seguro.
 *
 * @param {unknown} value - Valor recibido de celda.
 * @returns {number}
 */
export function cleanNumber(value) {
  if (value === null || value === undefined || value === "") {
    return 0;
  }
  const str = String(ensureUtf8(value) ?? "").trim();
  if (!str) return 0;
  const cleaned = str.replace(/[$,\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Normaliza un texto eliminando acentos y convirtiendo a minúsculas para comparaciones.
 *
 * @param {string} value - Cadena de entrada.
 * @returns {string}
 */
export function stripAccents(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Decodifica entidades XML básicas presentes en hojas .xlsx y SpreadsheetML .xml.
 *
 * @param {string} value - Texto con entidades XML.
 * @returns {string}
 */
function decodeXmlEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Escapa caracteres especiales para escritura segura en XML.
 *
 * @param {unknown} value - Texto origen.
 * @returns {string}
 */
function escapeXml(value) {
  const clean = ensureUtf8(value) ?? "";
  return clean
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Convierte una referencia de columna tipo "A1" o "AA5" en índice base cero.
 *
 * @param {string} ref - Referencia de celda.
 * @returns {number}
 */
function columnRefToIndex(ref) {
  const letters = String(ref || "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, index - 1);
}

/**
 * Convierte un índice base cero en letras de columna de Excel (0 -> A, 25 -> Z, 26 -> AA).
 *
 * @param {number} index - Índice de columna.
 * @returns {string}
 */
function indexToColumnLetters(index) {
  let letters = "";
  let n = index + 1;
  while (n > 0) {
    const mod = (n - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * Detecta si la primera fila contiene encabezados reconocidos y devuelve mapa índiceCanónico -> índiceArchivo.
 *
 * @param {Array<string|null>} row - Primera fila parseada.
 * @returns {Record<number, number>|null}
 */
function detectHeaderMap(row) {
  const map = {};
  row.forEach((cell, colIdx) => {
    const normalized = stripAccents(ensureUtf8(cell) ?? "")
      .trim()
      .replace(/\s+/g, " ");
    if (normalized && HEADER_ALIASES[normalized] !== undefined) {
      map[HEADER_ALIASES[normalized]] = colIdx;
    }
  });
  return Object.keys(map).length >= 2 ? map : null;
}

/**
 * Extrae las cadenas compartidas desde xl/sharedStrings.xml de un archivo XLSX.
 *
 * @param {string} xml - Contenido XML de sharedStrings.
 * @returns {string[]}
 */
function parseSharedStrings(xml) {
  const list = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let siMatch;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const inner = siMatch[1];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
    let text = "";
    let tMatch;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    list.push(text);
  }
  return list;
}

/**
 * Resuelve la ruta interna de la primera hoja de cálculo dentro de un archivo XLSX.
 *
 * @param {Map<string, Buffer>} entries - Entradas del ZIP XLSX.
 * @returns {string}
 */
function resolveFirstWorksheetPath(entries) {
  const wbBuf = entries.get("xl/workbook.xml");
  const relsBuf = entries.get("xl/_rels/workbook.xml.rels");
  if (wbBuf && relsBuf) {
    const wbXml = wbBuf.toString("utf8");
    const relsXml = relsBuf.toString("utf8");
    const sheetMatch = wbXml.match(/<sheet\b[^>]*\br:id="([^"]+)"/i);
    if (sheetMatch) {
      const rid = sheetMatch[1];
      const relRegex = /<Relationship\b[^>]*>/gi;
      let relMatch;
      while ((relMatch = relRegex.exec(relsXml)) !== null) {
        const tag = relMatch[0];
        const idMatch = tag.match(/\bId="([^"]+)"/i);
        const targetMatch = tag.match(/\bTarget="([^"]+)"/i);
        if (idMatch?.[1] === rid && targetMatch?.[1]) {
          const clean = targetMatch[1].replace(/^\/+/, "");
          return clean.startsWith("xl/") ? clean : `xl/${clean}`;
        }
      }
    }
  }
  return "xl/worksheets/sheet1.xml";
}

/**
 * Parsea las filas de un archivo XLSX desde disco.
 *
 * @param {string} filePath - Ruta del archivo .xlsx.
 * @returns {Array<Array<string|null>>}
 */
function parseXlsx(filePath) {
  const buffer = fs.readFileSync(filePath);
  const entries = readZipBuffer(buffer);

  const sharedBuf = entries.get("xl/sharedStrings.xml");
  const sharedStrings = sharedBuf ? parseSharedStrings(sharedBuf.toString("utf8")) : [];

  const sheetPath = resolveFirstWorksheetPath(entries);
  const sheetBuf = entries.get(sheetPath);
  if (!sheetBuf) {
    throw new Error("No se encontró la hoja de cálculo dentro del archivo XLSX.");
  }

  const sheetXml = sheetBuf.toString("utf8");
  const rows = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowContent = rowMatch[1];
    const rowValues = new Map();
    let fallbackIndex = 0;

    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cellMatch;
    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cellMatch[1] || "";
      const body = cellMatch[2] || "";
      const refMatch = attrs.match(/\br="([^"]+)"/i);
      const typeMatch = attrs.match(/\bt="([^"]+)"/i);

      const colIndex = refMatch ? columnRefToIndex(refMatch[1]) : fallbackIndex;
      fallbackIndex = colIndex + 1;
      const type = typeMatch ? typeMatch[1] : "";

      let value = null;
      if (type === "s") {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
        if (vMatch) {
          value = sharedStrings[Number(vMatch[1].trim())] ?? "";
        }
      } else if (type === "inlineStr") {
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
        let text = "";
        let tMatch;
        while ((tMatch = tRegex.exec(body)) !== null) {
          text += decodeXmlEntities(tMatch[1]);
        }
        value = text;
      } else {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
        if (vMatch) {
          value = decodeXmlEntities(vMatch[1]);
        }
      }

      rowValues.set(colIndex, value);
    }

    if (rowValues.size > 0) {
      const maxCol = Math.max(...rowValues.keys());
      const normalized = [];
      for (let i = 0; i <= maxCol; i++) {
        normalized.push(rowValues.has(i) ? rowValues.get(i) : null);
      }
      rows.push(normalized);
    }
  }

  return rows;
}

/**
 * Parsea archivos XML en formato Excel 2003 SpreadsheetML.
 *
 * @param {string} filePath - Ruta del archivo .xml.
 * @returns {Array<Array<string|null>>}
 */
function parseSpreadsheetXml(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const wsMatch = content.match(/<Worksheet\b[^>]*>([\s\S]*?)<\/Worksheet>/i);
  if (!wsMatch) {
    return [];
  }

  const rows = [];
  const rowRegex = /<Row\b[^>]*>([\s\S]*?)<\/Row>/gi;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(wsMatch[1])) !== null) {
    const rowValues = new Map();
    let colIndex = 0;
    const cellRegex = /<Cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Cell>)/gi;
    let cellMatch;

    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1] || "";
      const body = cellMatch[2] || "";
      const idxMatch = attrs.match(/\bss:Index="(\d+)"/i);
      if (idxMatch) {
        colIndex = Math.max(0, Number(idxMatch[1]) - 1);
      }

      const dataMatch = body.match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
      rowValues.set(colIndex, dataMatch ? decodeXmlEntities(dataMatch[1]) : null);
      colIndex++;
    }

    if (rowValues.size > 0) {
      const maxCol = Math.max(...rowValues.keys());
      const normalized = [];
      for (let i = 0; i <= maxCol; i++) {
        normalized.push(rowValues.has(i) ? rowValues.get(i) : null);
      }
      rows.push(normalized);
    }
  }

  return rows;
}

/**
 * Decodifica un archivo CSV detectando UTF-16, UTF-8 o Windows-1252 y separador automático.
 *
 * @param {string} filePath - Ruta del archivo .csv/.txt.
 * @returns {Array<Array<string|null>>}
 */
function parseCsv(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length === 0) return [];

  let text;
  if (buf[0] === 0xff && buf[1] === 0xfe) {
    text = buf.subarray(2).toString("utf16le");
  } else if (buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.alloc(buf.length - 2);
    for (let i = 2; i + 1 < buf.length; i += 2) {
      swapped[i - 2] = buf[i + 1];
      swapped[i - 1] = buf[i];
    }
    text = swapped.toString("utf16le");
  } else {
    const utf8 = buf.toString("utf8");
    text = utf8.includes("\uFFFD") ? buf.toString("latin1") : utf8;
  }

  text = (ensureUtf8(text) ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const firstLine = text.split("\n", 1)[0] || "";
  const counts = [
    [",", (firstLine.match(/,/g) || []).length],
    [";", (firstLine.match(/;/g) || []).length],
    ["\t", (firstLine.match(/\t/g) || []).length],
  ].sort((a, b) => b[1] - a[1]);
  const delimiter = counts[0][1] > 0 ? counts[0][0] : ",";

  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((v) => v !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((v) => v !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Parsea un archivo de productos (.xlsx, .xml o .csv) y devuelve filas junto con el mapa de columnas.
 *
 * @param {string} filePath - Ruta temporal del archivo cargado.
 * @param {string} [extension=""] - Extensión original del archivo.
 * @returns {{ rows: Array<Array<string|null>>, columnMap: Record<number, number> }}
 */
export function parseProductSpreadsheet(filePath, extension = "") {
  const ext = String(extension || "").toLowerCase();
  const fd = fs.openSync(filePath, "r");
  const headBuf = Buffer.alloc(512);
  const bytesRead = fs.readSync(fd, headBuf, 0, 512, 0);
  fs.closeSync(fd);
  const headStr = headBuf.subarray(0, bytesRead).toString("latin1");

  let rawRows;
  if (ext === "xlsx" || headStr.startsWith("PK\x03\x04")) {
    rawRows = parseXlsx(filePath);
  } else if (ext === "xml" || headStr.includes("<Workbook") || headStr.includes("<?xml")) {
    rawRows = parseSpreadsheetXml(filePath);
  } else {
    rawRows = parseCsv(filePath);
  }

  const defaultMap = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, i]));
  if (rawRows.length === 0) {
    return { rows: [], columnMap: defaultMap };
  }

  const detectedMap = detectHeaderMap(rawRows[0]);
  if (detectedMap) {
    return {
      rows: rawRows.slice(1),
      columnMap: detectedMap,
    };
  }

  return {
    rows: rawRows,
    columnMap: defaultMap,
  };
}

/**
 * Genera una celda XML de texto en línea conservando espacios extremos si existen.
 *
 * @param {string} ref - Referencia de celda (ej. A1).
 * @param {string} value - Valor textual.
 * @param {number} [styleIndex=0] - Índice de estilo en styles.xml.
 * @returns {string}
 */
function inlineStringCell(ref, value, styleIndex = 0) {
  const text = value ?? "";
  const escaped = escapeXml(text);
  const preserve = text.startsWith(" ") || text.endsWith(" ") ? ' xml:space="preserve"' : "";
  const styleAttr = styleIndex > 0 ? ` s="${styleIndex}"` : "";
  return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t${preserve}>${escaped}</t></is></c>`;
}

/**
 * Genera una celda XML numérica.
 *
 * @param {string} ref - Referencia de celda.
 * @param {number} value - Valor numérico.
 * @returns {string}
 */
function numericCell(ref, value) {
  return `<c r="${ref}"><v>${value}</v></c>`;
}

/**
 * Construye el Buffer binario de un archivo .xlsx listo para descarga directa (plantilla o exportación).
 *
 * @param {Array<object>} [productos=[]] - Lista de productos a exportar.
 * @returns {Buffer}
 */
export function buildProductsXlsxBuffer(productos = []) {
  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    "</Types>";

  const rootRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    "</Relationships>";

  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    "</Relationships>";

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets><sheet name="Productos" sheetId="1" r:id="rId1"/></sheets>' +
    "</workbook>";

  const stylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
    "</fonts>" +
    '<fills count="2">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    "</fills>" +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="3">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    "</cellXfs>" +
    "</styleSheet>";

  const rowsXml = [];
  const headerCells = SPREADSHEET_COLUMNS.map((title, idx) =>
    inlineStringCell(`${indexToColumnLetters(idx)}1`, title, 1)
  ).join("");
  rowsXml.push(`<row r="1">${headerCells}</row>`);

  let rowNum = 2;
  for (const p of productos) {
    rowsXml.push(
      `<row r="${rowNum}">` +
        inlineStringCell(`A${rowNum}`, p.nombre ?? "") +
        inlineStringCell(`B${rowNum}`, p.descripcion ?? "") +
        numericCell(`C${rowNum}`, Math.trunc(Number(p.cantidad ?? 0))) +
        inlineStringCell(`D${rowNum}`, p.unidad_medida ?? "") +
        inlineStringCell(`E${rowNum}`, p.categoria ?? "") +
        inlineStringCell(`F${rowNum}`, p.codigo_barra ?? "", 2) +
        numericCell(`G${rowNum}`, Number(Number(p.precio_compra ?? 0).toFixed(2))) +
        numericCell(`H${rowNum}`, Number(Number(p.precio_venta ?? 0).toFixed(2))) +
        inlineStringCell(`I${rowNum}`, p.marca ?? "") +
        inlineStringCell(`J${rowNum}`, p.proveedor ?? "") +
        "</row>"
    );
    rowNum++;
  }

  const sheetXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    "<cols>" +
    '<col min="1" max="1" width="28" customWidth="1"/>' +
    '<col min="2" max="2" width="34" customWidth="1"/>' +
    '<col min="3" max="3" width="12" customWidth="1"/>' +
    '<col min="4" max="4" width="16" customWidth="1"/>' +
    '<col min="5" max="5" width="18" customWidth="1"/>' +
    '<col min="6" max="6" width="22" style="2" customWidth="1"/>' +
    '<col min="7" max="7" width="15" customWidth="1"/>' +
    '<col min="8" max="8" width="15" customWidth="1"/>' +
    '<col min="9" max="9" width="18" customWidth="1"/>' +
    '<col min="10" max="10" width="22" customWidth="1"/>' +
    "</cols>" +
    `<sheetData>${rowsXml.join("")}</sheetData>` +
    "</worksheet>";

  return createZipBuffer([
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: rootRelsXml },
    { name: "xl/_rels/workbook.xml.rels", data: workbookRelsXml },
    { name: "xl/workbook.xml", data: workbookXml },
    { name: "xl/styles.xml", data: stylesXml },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml },
  ]);
}

/**
 * Elimina un archivo temporal silenciosamente después de procesarlo.
 *
 * @param {string|undefined} filePath - Ruta temporal a eliminar.
 */
export function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignorar errores de limpieza en archivos temporales.
  }
}

/**
 * Devuelve la extensión normalizada en minúsculas sin punto inicial.
 *
 * @param {string} filename - Nombre original del archivo.
 * @returns {string}
 */
export function getExtension(filename) {
  return path.extname(filename || "").replace(/^\./, "").toLowerCase();
}
