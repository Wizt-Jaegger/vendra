import { Banknote, CreditCard, ArrowRightLeft } from "lucide-react";

export const COMISION_POR_TIPO = {
  transferencia: 0.001,
  debito: 0.02,
  credito: 0.05,
};

export const CHART_COLORS = {
  efectivo: "#06b6d4",
  debito: "#3b82f6",
  credito: "#f59e0b",
  transferencia: "#10b981",
};

export const TIPO_VENTA_CONFIG = {
  efectivo: { label: "Efectivo", Icon: Banknote },
  debito: { label: "Débito", Icon: CreditCard },
  credito: { label: "Crédito", Icon: CreditCard },
  transferencia: { label: "Transferencia", Icon: ArrowRightLeft },
};

/**
 * Elimina acentos y convierte texto a minúsculas para comparaciones de búsqueda.
 */
export function quitarAcentos(texto) {
  return texto
    ? String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    : "";
}
