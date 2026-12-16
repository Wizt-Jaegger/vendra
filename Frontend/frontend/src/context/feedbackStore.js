import { createContext, useContext } from "react";

export const FeedbackContext = createContext(null);

/**
 * Hook para mostrar notificaciones toast y diálogos modales no bloqueantes (confirm / prompt)
 * sin utilizar window.alert/confirm/prompt nativos en Electron.
 *
 * @returns {{ notify: Function, confirm: Function, prompt: Function }}
 */
export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback debe utilizarse dentro de FeedbackProvider.");
  }
  return ctx;
}
