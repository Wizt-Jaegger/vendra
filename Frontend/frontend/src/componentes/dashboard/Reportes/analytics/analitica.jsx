import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  Tag,
  DollarSign,
  Users,
  Package,
  Truck,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
} from "lucide-react";
import { useLanguage } from "../../../../LanguageContext";
import Reporte1 from "../reports/Reporte1";
import Reporte2 from "../reports/Reporte2";
import Reporte3 from "../reports/Reporte3";
import Reporte4 from "../reports/Reporte4";
import Reporte5 from "../reports/Reporte5";
import Reporte6 from "../reports/Reporte6";
import Reporte7 from "../reports/Reporte7";

const TODOS_LOS_REPORTES = [
  { id: "r1", Icon: TrendingUp, roles: ["cajero", "admin", "superAdmin"], component: <Reporte1 key="r1" /> },
  { id: "r2", Icon: Tag, roles: ["cajero", "admin", "superAdmin"], component: <Reporte2 key="r2" /> },
  { id: "r3", Icon: DollarSign, roles: ["admin", "superAdmin"], component: <Reporte3 key="r3" /> },
  { id: "r4", Icon: Users, roles: ["cajero", "admin", "superAdmin"], component: <Reporte4 key="r4" /> },
  { id: "r5", Icon: Package, roles: ["cajero", "admin", "superAdmin"], component: <Reporte5 key="r5" /> },
  { id: "r6", Icon: Truck, roles: ["admin", "superAdmin"], component: <Reporte6 key="r6" /> },
  { id: "r7", Icon: PackageOpen, roles: ["cajero", "admin", "superAdmin"], component: <Reporte7 key="r7" /> },
];

const navStyle = {
  position: "sticky",
  top: 60,
  zIndex: 400,
  background: "var(--bg-surface)",
  borderBottom: "1px solid var(--border-subtle)",
  display: "flex",
  alignItems: "center",
  paddingLeft: 296,
  paddingRight: 16,
  gap: 6,
  height: 54,
  overflowX: "auto",
  fontFamily: "var(--font-sans)",
};

const tabBase = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  padding: "7px 14px",
  border: "1px solid transparent",
  cursor: "pointer",
  fontSize: "0.82rem",
  fontWeight: 500,
  borderRadius: "var(--radius-ui, 22px)",
  transition: "background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease",
  whiteSpace: "nowrap",
  background: "transparent",
  fontFamily: "var(--font-sans)",
};

const tabActive = {
  ...tabBase,
  fontWeight: 700,
  color: "var(--accent)",
  background: "var(--accent-soft)",
  border: "1px solid var(--accent-border)",
};

const tabInactive = { ...tabBase, color: "var(--text-secondary)" };

const arrowBtn = {
  width: 32,
  height: 32,
  borderRadius: "var(--radius-ui, 22px)",
  border: "1px solid var(--border-subtle)",
  background: "var(--bg-elevated)",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--accent)",
  transition: "background-color 0.15s ease, border-color 0.15s ease",
  padding: 0,
};

const dotBase = {
  height: 8,
  borderRadius: 22,
  border: "none",
  cursor: "pointer",
  padding: 0,
  transition: "all 0.2s ease",
};

/**
 * Contenedor con navegación por pestañas entre los distintos reportes analíticos según el rol.
 */
const Analitica = () => {
  const { dict } = useLanguage();
  const rp = dict.reportes;
  const [indexActual, setIndexActual] = useState(0);
  const [userRol, setUserRol] = useState("");

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const p = JSON.parse(userData);
      setUserRol(p.rol || p.role || "cajero");
    }
  }, []);

  const reportesFiltrados = TODOS_LOS_REPORTES.filter((r) => r.roles.includes(userRol));
  const idx = Math.min(indexActual, Math.max(reportesFiltrados.length - 1, 0));
  const siguiente = () => setIndexActual((i) => (i + 1) % reportesFiltrados.length);
  const anterior = () => setIndexActual((i) => (i - 1 + reportesFiltrados.length) % reportesFiltrados.length);

  return (
    <div style={{ position: "relative", flex: 1 }}>
      <div style={navStyle}>
        {reportesFiltrados.map((r, i) => {
          const Icon = r.Icon;
          return (
            <button key={r.id} onClick={() => setIndexActual(i)} style={i === idx ? tabActive : tabInactive}>
              <Icon size={15} strokeWidth={i === idx ? 2.5 : 2} />
              {rp.tabs[r.id]}
            </button>
          );
        })}

        <div style={{ marginLeft: "auto", display: "flex", gap: 6, flexShrink: 0 }}>
          <button onClick={anterior} style={arrowBtn} aria-label={rp.prevLabel}>
            <ChevronLeft size={16} />
          </button>
          <button onClick={siguiente} style={arrowBtn} aria-label={rp.nextLabel}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div style={{ minHeight: "calc(100vh - 114px)" }}>{reportesFiltrados[idx]?.component}</div>

      <div
        style={{
          position: "fixed",
          bottom: 24,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          gap: 7,
          zIndex: 400,
          background: "var(--bg-surface)",
          borderRadius: "var(--radius-ui, 22px)",
          padding: "8px 16px",
          border: "1px solid var(--border-subtle)",
          boxShadow: "var(--shadow-md)",
        }}
      >
        {reportesFiltrados.map((r, i) => (
          <button
            key={r.id}
            onClick={() => setIndexActual(i)}
            title={rp.tabs[r.id]}
            style={{
              ...dotBase,
              width: i === idx ? 22 : 8,
              background: i === idx ? "var(--accent)" : "var(--border-strong)",
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default Analitica;
