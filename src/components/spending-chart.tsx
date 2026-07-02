"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import type { DailySpending } from "@/lib/types";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="text-wb-muted text-xs mb-1">{label}</p>
      <p className="font-semibold">{formatCurrency(payload[0].value)}</p>
    </div>
  );
}

interface SpendingChartProps {
  data: DailySpending[];
  loading?: boolean;
}

export default function SpendingChart({ data, loading }: SpendingChartProps) {
  if (loading) {
    return <div className="shimmer h-48 rounded-xl" />;
  }

  const chartData = data.map((d) => ({
    date: formatDateShort(d.date),
    amount: d.amount,
  }));

  const maxAmount = Math.max(...data.map((d) => d.amount), 1);

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={chartData} barSize={8} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
        <XAxis
          dataKey="date"
          tick={{ fill: "#71717a", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fill: "#71717a", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "#1c1c1c" }} />
        <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, i) => (
            <Cell
              key={i}
              fill={
                entry.amount > maxAmount * 0.8
                  ? "#f43f5e"
                  : entry.amount > maxAmount * 0.5
                  ? "#0b99ff"
                  : "#2a2a2a"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
