import React, { useState, useEffect, useRef } from "react";
import { Search, X, Check, Plus, ChevronDown } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Selector desplegable con búsqueda y opción de crear un valor nuevo.
 */
function ComboSelect({ value, onChange, options = [], placeholder, icon: Icon }) {
  const { dict, t } = useLanguage();
  const r = dict.productos.register;
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setFilter("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = filter.trim()
    ? options.filter((o) => o.toLowerCase().includes(filter.toLowerCase()))
    : options;

  const exactMatch = options.some((o) => o.toLowerCase() === filter.trim().toLowerCase());
  const showAdd = open && filter.trim() && !exactMatch;

  function openDropdown() {
    setFilter("");
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 10);
  }

  function select(val) {
    onChange(val);
    setOpen(false);
    setFilter("");
  }

  function clear(e) {
    e.stopPropagation();
    onChange("");
    setFilter("");
    setOpen(false);
  }

  return (
    <div className="rp-combo" ref={wrapRef}>
      <div
        className={`rp-combo-trigger${open ? " open" : ""}${value ? " has-value" : ""}`}
        onClick={openDropdown}
        role="combobox"
        aria-expanded={open}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") openDropdown();
        }}
      >
        {Icon && <Icon size={15} className="rp-combo-icon" />}
        <span className={`rp-combo-value${!value ? " placeholder" : ""}`}>
          {value || placeholder}
        </span>
        {value ? (
          <button type="button" className="rp-combo-clear" onClick={clear}>
            <X size={13} />
          </button>
        ) : (
          <ChevronDown size={14} className={`rp-combo-arrow${open ? " rotated" : ""}`} />
        )}
      </div>

      {open && (
        <div className="rp-combo-menu">
          <div className="rp-combo-search-row">
            <Search size={13} className="rp-combo-search-icon" />
            <input
              ref={inputRef}
              type="text"
              className="rp-combo-search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={r.comboFilterPlaceholder}
              autoComplete="off"
            />
            {filter && (
              <button
                type="button"
                className="rp-combo-search-clear"
                onClick={() => setFilter("")}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="rp-combo-list">
            {filtered.length > 0 ? (
              filtered.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`rp-combo-opt${value === opt ? " selected" : ""}`}
                  onClick={() => select(opt)}
                >
                  <Check size={12} className="rp-combo-opt-check" />
                  {opt}
                </button>
              ))
            ) : (
              !showAdd && (
                <div className="rp-combo-empty">
                  {filter
                    ? t("productos.register.comboNoResultsFor", { query: filter })
                    : r.comboNoResults}
                </div>
              )
            )}
            {showAdd && (
              <button
                type="button"
                className="rp-combo-opt rp-combo-opt-new"
                onClick={() => select(filter)}
              >
                <Plus size={12} />
                <span>{t("productos.register.comboAdd", { query: filter })}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ComboSelect;
