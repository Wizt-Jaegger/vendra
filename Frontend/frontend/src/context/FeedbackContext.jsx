import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useLanguage } from "../LanguageContext";
import { FeedbackContext } from "./feedbackStore";
import "./feedback.css";

const DEFAULT_TOAST_MS = 4500;

/**
 * Proveedor global de notificaciones toast y diálogos modales nativos (<dialog>)
 * para reemplazar alert(), confirm() y prompt() sin romper el foco de teclado en Electron.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const FeedbackProvider = ({ children }) => {
  const { dict } = useLanguage();
  const fb = dict.common.feedback;

  const [toasts, setToasts] = useState([]);
  const [dialogState, setDialogState] = useState(null);
  const [promptValue, setPromptValue] = useState("");

  const dialogRef = useRef(null);
  const promptInputRef = useRef(null);
  const safeBtnRef = useRef(null);
  const resolverRef = useRef(null);
  const timersRef = useRef(new Map());
  const toastIdCounter = useRef(0);
  const dialogTitleId = useId();
  const dialogDescId = useId();

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleToastDismiss = useCallback(
    (id, durationMs) => {
      if (durationMs <= 0) return;
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  const pauseToastTimer = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  /**
   * Muestra una notificación toast no bloqueante.
   *
   * @param {string} message - Texto visible de la notificación.
   * @param {"info"|"success"|"warning"|"error"} [type="info"] - Tipo visual.
   * @param {{ duration?: number }} [options] - Opciones adicionales.
   */
  const notify = useCallback(
    (message, type = "info", options = {}) => {
      const text = String(message ?? "").trim();
      if (!text) return;
      const id = ++toastIdCounter.current;
      const duration =
        typeof options.duration === "number"
          ? options.duration
          : type === "error"
            ? 6000
            : DEFAULT_TOAST_MS;

      setToasts((prev) => [...prev.slice(-4), { id, text, type, duration }]);
      scheduleToastDismiss(id, duration);
    },
    [scheduleToastDismiss]
  );

  const settleDialog = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialogState(null);
    if (dialogRef.current?.open) {
      dialogRef.current.returnValue = "";
      dialogRef.current.close();
    }
    if (resolve) resolve(result);
  }, []);

  /**
   * Muestra un diálogo modal de confirmación asíncrono basado en <dialog>.
   *
   * @param {string|object} messageOrOptions - Mensaje o configuración detallada.
   * @returns {Promise<boolean>}
   */
  const confirm = useCallback((messageOrOptions) => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    const opts =
      typeof messageOrOptions === "string"
        ? { message: messageOrOptions }
        : messageOrOptions || {};

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialogState({
        kind: "confirm",
        title: opts.title || fb.confirmTitle,
        message: String(opts.message || ""),
        confirmLabel: opts.confirmLabel || dict.common.accept,
        cancelLabel: opts.cancelLabel || dict.common.cancel,
        destructive: Boolean(opts.destructive),
      });
    });
  }, [dict.common.accept, dict.common.cancel, fb.confirmTitle]);

  /**
   * Muestra un diálogo modal con campo de entrada asíncrono basado en <dialog>.
   *
   * @param {string|object} messageOrOptions - Mensaje o configuración detallada.
   * @param {string} [defaultValue=""] - Valor inicial del campo.
   * @returns {Promise<string|null>}
   */
  const prompt = useCallback(
    (messageOrOptions, defaultValue = "") => {
      if (resolverRef.current) {
        resolverRef.current(null);
        resolverRef.current = null;
      }
      const opts =
        typeof messageOrOptions === "string"
          ? { message: messageOrOptions, defaultValue }
          : messageOrOptions || {};

      setPromptValue(String(opts.defaultValue ?? defaultValue ?? ""));

      return new Promise((resolve) => {
        resolverRef.current = resolve;
        setDialogState({
          kind: "prompt",
          title: opts.title || fb.promptTitle,
          message: String(opts.message || ""),
          placeholder: opts.placeholder || "",
          inputType: opts.inputType || "text",
          confirmLabel: opts.confirmLabel || dict.common.accept,
          cancelLabel: opts.cancelLabel || dict.common.cancel,
        });
      });
    },
    [dict.common.accept, dict.common.cancel, fb.promptTitle]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dialogState) {
      if (!dialog.open) {
        dialog.showModal();
      }
      requestAnimationFrame(() => {
        if (dialogState.kind === "prompt") {
          promptInputRef.current?.focus();
          promptInputRef.current?.select?.();
        } else {
          safeBtnRef.current?.focus();
        }
      });
    } else if (dialog.open) {
      dialog.returnValue = "";
      dialog.close();
    }
  }, [dialogState]);

  const handleDialogCancel = (event) => {
    event.preventDefault();
    settleDialog(dialogState?.kind === "prompt" ? null : false);
  };

  const handleDialogBackdropPointerDown = (event) => {
    const dialog = dialogRef.current;
    if (!dialog || !dialogState) return;
    const rect = dialog.getBoundingClientRect();
    const isOutside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (isOutside) {
      settleDialog(dialogState.kind === "prompt" ? null : false);
    }
  };

  const handleDialogSubmit = (event) => {
    event.preventDefault();
    if (!dialogState) return;
    if (dialogState.kind === "prompt") {
      settleDialog(promptValue);
    } else {
      settleDialog(true);
    }
  };

  const value = useMemo(
    () => ({
      notify,
      confirm,
      prompt,
    }),
    [notify, confirm, prompt]
  );

  const renderToastIcon = (type) => {
    if (type === "success") return <CheckCircle2 size={18} aria-hidden="true" />;
    if (type === "error") return <AlertCircle size={18} aria-hidden="true" />;
    if (type === "warning") return <AlertTriangle size={18} aria-hidden="true" />;
    return <Info size={18} aria-hidden="true" />;
  };

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <div
        className="tt-toast-region"
        role="region"
        aria-label={fb.notificationsLabel}
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`tt-toast tt-toast-${toast.type}`}
            onMouseEnter={() => pauseToastTimer(toast.id)}
            onMouseLeave={() => scheduleToastDismiss(toast.id, toast.duration)}
            onFocus={() => pauseToastTimer(toast.id)}
            onBlur={() => scheduleToastDismiss(toast.id, toast.duration)}
          >
            <span className="tt-toast-icon">{renderToastIcon(toast.type)}</span>
            <span className="tt-toast-message">{toast.text}</span>
            <button
              type="button"
              className="tt-toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label={dict.common.close}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        className="tt-feedback-dialog"
        aria-labelledby={dialogTitleId}
        aria-describedby={dialogDescId}
        onCancel={handleDialogCancel}
        onPointerDown={handleDialogBackdropPointerDown}
      >
        {dialogState && (
          <form onSubmit={handleDialogSubmit} className="tt-feedback-form">
            <h1 id={dialogTitleId} className="tt-feedback-title">
              {dialogState.title}
            </h1>
            <p id={dialogDescId} className="tt-feedback-message">
              {dialogState.message}
            </p>

            {dialogState.kind === "prompt" && (
              <input
                ref={promptInputRef}
                type={dialogState.inputType}
                className="tt-feedback-input"
                value={promptValue}
                placeholder={dialogState.placeholder}
                onChange={(e) => setPromptValue(e.target.value)}
              />
            )}

            <div className="tt-feedback-actions">
              <button
                ref={safeBtnRef}
                type="button"
                className="tt-feedback-btn tt-feedback-btn-cancel"
                onClick={() => settleDialog(dialogState.kind === "prompt" ? null : false)}
              >
                {dialogState.cancelLabel}
              </button>
              <button
                type="submit"
                className={`tt-feedback-btn ${
                  dialogState.destructive ? "tt-feedback-btn-danger" : "tt-feedback-btn-primary"
                }`}
              >
                {dialogState.confirmLabel}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </FeedbackContext.Provider>
  );
};
