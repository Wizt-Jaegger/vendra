import React, { useState } from "react";
import { useLanguage } from "../../../../LanguageContext";

/**
 * Gráfica de dona interactiva que muestra la distribución de ventas por método de pago.
 */
const DonutChart = ({ segments, size = 80 }) => {
  const { dict } = useLanguage();
  const gv = dict.ventas.gestion;
  const [hovered, setHovered] = useState(null);
  const r = 26;
  const cx = size / 2;
  const cy = size / 2;
  const C = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0);

  if (total === 0) {
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ececec" strokeWidth={10} />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#bbb">
          {gv.noDataChart}
        </text>
      </svg>
    );
  }

  let cumulative = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ececec" strokeWidth={10} />
      {segments
        .filter((s) => s.value > 0)
        .map((seg, i) => {
          const dash = (seg.value / total) * C;
          const offset = C * 0.25 - cumulative;
          cumulative += dash;
          const isActive = hovered?.key === seg.key;
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={isActive ? 14 : 10}
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={offset}
              pointerEvents="visibleStroke"
              style={{ cursor: "pointer", transition: "stroke-width 0.15s ease" }}
              onMouseEnter={() => setHovered(seg)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
      <text
        x={cx}
        y={cy - 6}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="14"
        fontWeight="bold"
        fill={hovered ? hovered.color : "#555"}
        style={{ transition: "fill 0.15s" }}
      >
        {hovered ? hovered.value : total}
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" dominantBaseline="middle" fontSize="7.5" fill="#999">
        {hovered ? hovered.label.substring(0, 10) : gv.salesUnit}
      </text>
    </svg>
  );
};

export default DonutChart;
