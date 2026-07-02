"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/utils";
import { CHART_COLORS } from "@/lib/utils";
import type { PortfolioPosition } from "@/lib/types";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: { pct: number } }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="custom-tooltip">
      <p className="font-semibold text-wb-text">{d.name}</p>
      <p className="text-wb-muted text-xs mt-1">
        {formatCurrency(d.value)} — {d.payload.pct.toFixed(1)}%
      </p>
    </div>
  );
}

interface PortfolioChartProps {
  positions: PortfolioPosition[];
  loading?: boolean;
}

export default function PortfolioChart({ positions, loading }: PortfolioChartProps) {
  if (loading) return <div className="shimmer h-48 rounded-xl" />;

  const total = positions.reduce((s, p) => s + p.currentValue, 0);
  if (total === 0) return <p className="text-wb-muted text-sm text-center py-8">No positions to display</p>;

  // Top 10 + group the rest as "Other"
  const sorted = [...positions]
    .filter((p) => p.currentValue > 0)
    .sort((a, b) => b.currentValue - a.currentValue);

  const top = sorted.slice(0, 10);
  const rest = sorted.slice(10);
  const otherValue = rest.reduce((s, p) => s + p.currentValue, 0);

  const data = [
    ...top.map((p) => ({ name: p.symbol, value: p.currentValue, pct: (p.currentValue / total) * 100 })),
    ...(otherValue > 0 ? [{ name: "Other", value: otherValue, pct: (otherValue / total) * 100 }] : []),
  ];

  return (
    <div>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={78} paddingAngle={2} dataKey="value">
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="transparent" />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
        </PieChart>
      </ResponsiveContainer>

      {/* Custom legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1.5 justify-center mt-3">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="text-xs text-wb-muted">{d.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
