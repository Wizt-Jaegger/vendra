import axios from "axios";
import { getApiUrl } from "../../../../config";

/**
 * Descarga una hoja de cálculo binaria desde un endpoint GET del servidor como archivo adjunto.
 */
export async function downloadProductSpreadsheet(endpointPath, fallbackFilename) {
    const res = await axios.get(`${getApiUrl()}${endpointPath}`, { responseType: "blob" });
    const disposition = res.headers["content-disposition"] || "";
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
    const filename = match ? match[1].replace(/['"]/g, "") : fallbackFilename;

    const blobUrl = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
}

/**
 * Sube una hoja de cálculo .xlsx, .xml o .csv a /api/productos/importar y devuelve el resumen.
 */
export async function importProductSpreadsheet(file) {
    const formData = new FormData();
    formData.append("file", file);
    const token = localStorage.getItem("token");

    const res = await axios.post(`${getApiUrl()}/api/productos/importar`, formData, {
        headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${token}`,
        },
    });

    return res.data;
}

/**
 * Extrae un mensaje legible a partir de una respuesta de error de importación.
 */
export function formatImportError(error) {
    return (
        error.response?.data?.error ||
        (error.response?.data?.errors
            ? Object.values(error.response.data.errors).flat().join("\n")
            : null) ||
        error.response?.data?.message ||
        error.message
    );
}
