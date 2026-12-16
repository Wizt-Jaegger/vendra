import { createContext, useContext } from "react";

export const DesktopContext = createContext(null);

/**
 * Hook de acceso al estado de escritorio Electron, descubrimiento LAN y desconexión segura.
 *
 * @returns {object}
 */
export function useDesktop() {
  const ctx = useContext(DesktopContext);
  if (!ctx) {
    throw new Error("useDesktop debe utilizarse dentro de DesktopProvider.");
  }
  return ctx;
}
