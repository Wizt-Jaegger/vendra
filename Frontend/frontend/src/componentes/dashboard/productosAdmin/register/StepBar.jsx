import React from "react";
import { Check } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

const STEP_KEYS = ["code", "name", "photo", "description", "classification", "inventory"];

/**
 * Barra de progreso de 6 pasos para el registro de productos.
 */
export function StepBar({ current }) {
  const { dict } = useLanguage();
  const labels = dict.productos.register.steps;

  return (
    <div className="rp-stepbar">
      {STEP_KEYS.map((key, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <React.Fragment key={n}>
            <div className={`rp-step${active ? " active" : done ? " done" : ""}`}>
              <div className="rp-step-dot">{done ? <Check size={12} /> : <span>{n}</span>}</div>
              <span className="rp-step-label">{labels[key]}</span>
            </div>
            {i < STEP_KEYS.length - 1 && <div className={`rp-step-line${done ? " done" : ""}`} />}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * Control numérico incremental con botones menos y más para cantidades de stock.
 */
export function QuantityStepper({ value, onChange }) {
  return (
    <div className="rp-stepper">
      <button
        type="button"
        className="rp-stepper-btn"
        onClick={() => {
          if (value > 0) onChange(value - 1);
        }}
        disabled={value <= 0}
      >
        −
      </button>
      <input
        type="number"
        className="rp-stepper-input"
        value={value}
        onChange={(e) => onChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
        min={0}
      />
      <button type="button" className="rp-stepper-btn" onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}
