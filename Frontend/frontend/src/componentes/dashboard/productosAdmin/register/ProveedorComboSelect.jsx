import React, { useState, useEffect, useRef } from "react";
import { Package, Search, X, Check, Plus, Truck, Building2, ChevronDown } from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Selector de proveedor agrupado entre directorio registrado y nombres usados en productos.
 */
function ProveedorComboSelect({ value, onChange, proveedores = [], productNames = [] }) {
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

  const regNames = new Set(proveedores.map((p) => p.nombre?.trim().toLowerCase()));
  const unregNames = productNames.filter((n) => n && !regNames.has(n.trim().toLowerCase()));

  const allItems = [
    ...proveedores.map((p) => ({ label: p.nombre, type: "registered" })),
    ...unregNames.map((n) => ({ label: n, type: "product" })),
  ];

  const filtered = filter.trim()
    ? allItems.filter((i) => i.label.toLowerCase().includes(filter.toLowerCase()))
    : allItems;

  const regFiltered = filtered.filter((i) => i.type === "registered");
  const prodFiltered = filtered.filter((i) => i.type === "product");
  const exactMatch = allItems.some((i) => i.label.toLowerCase() === filter.trim().toLowerCase());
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
        <Truck size={15} className="rp-combo-icon" />
        <span className={`rp-combo-value${!value ? " placeholder" : ""}`}>
          {value || r.provSelectPlaceholder}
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
        <div className="rp-combo-menu rp-combo-menu-lg">
          <div className="rp-combo-search-row">
            <Search size={13} className="rp-combo-search-icon" />
            <input
              ref={inputRef}
              type="text"
              className="rp-combo-search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={r.provFilterPlaceholder}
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
            {regFiltered.length > 0 && (
              <>
                <div className="rp-combo-group-label">
                  <Building2 size={10} /> {r.provRegisteredGroup}
                </div>
                {regFiltered.map((i) => (
                  <button
                    key={i.label}
                    type="button"
                    className={`rp-combo-opt${value === i.label ? " selected" : ""}`}
                    onClick={() => select(i.label)}
                  >
                    <Check size={12} className="rp-combo-opt-check" />
                    <span className="rp-combo-opt-text">{i.label}</span>
                    <span className="rp-combo-badge">{r.provRegisteredBadge}</span>
                  </button>
                ))}
              </>
            )}

            {prodFiltered.length > 0 && (
              <>
                <div className="rp-combo-group-label">
                  <Package size={10} /> {r.provProductsGroup}
                </div>
                {prodFiltered.map((i) => (
                  <button
                    key={i.label}
                    type="button"
                    className={`rp-combo-opt${value === i.label ? " selected" : ""}`}
                    onClick={() => select(i.label)}
                  >
                    <Check size={12} className="rp-combo-opt-check" />
                    {i.label}
                  </button>
                ))}
              </>
            )}

            {filtered.length === 0 && !showAdd && (
              <div className="rp-combo-empty">
                {filter
                  ? t("productos.register.comboNoResultsFor", { query: filter })
                  : r.comboNoResults}
              </div>
            )}

            {showAdd && (
              <button
                type="button"
                className="rp-combo-opt rp-combo-opt-new"
                onClick={() => select(filter)}
              >
                <Plus size={12} />
                <span>{t("productos.register.provUseName", { query: filter })}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ProveedorComboSelect;
