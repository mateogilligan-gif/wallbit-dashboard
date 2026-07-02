"use client";

import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
} from "recharts";
import { formatCurrency, formatDateShort } from "@/lib/utils";

interface ForecastPoint {
  date: string;
  historical?: number;
  forecast?: number;
  lower?: number;
  upper?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="text-wb-muted text-xs mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-xs">
          <div
            className="w-2 h-2 rounded-full"
            style={{ background: p.color }}
          />
          <span className="text-wb-muted capitalize">{p.name}:</span>
          <span className="font-medium">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

interface ForecastChartProps {
  historicalData: Array<{ date: string; value: number }>;
  forecastData: Array<{
    date: string;
    forecast: number;
    lower: number;
    upper: number;
  }>;
  loading?: boolean;
  yLabel?: string;
  color?: string;
  isPrice?: boolean;  // true for stock prices, false for spending
}

export default function ForecastChart({
  historicalData,
  forecastData,
  loading,
  color = "#0b99ff",
  isPrice = false,
}: ForecastChartProps) {
  if (loading) {
    return <div className="shimmer h-72 rounded-xl" />;
  }

  // Merge historical + forecast into one data array
  const combined: ForecastPoint[] = [
    ...historicalData.map((d) => ({
      date: formatDateShort(d.date),
      historical: d.value,
    })),
    // Overlap point (last historical = first forecast) for a connected line
    ...(historicalData.length > 0 && forecastData.length > 0
      ? [
          {
            date: formatDateShort(forecastData[0].date),
            historical: historicalData[historicalData.length - 1].value,
            forecast: forecastData[0].forecast,
            lower: forecastData[0].lower,
            upper: forecastData[0].upper,
          },
        ]
      : []),
    ...forecastData.slice(1).map((d) => ({
      date: formatDateShort(d.date),
      forecast: d.forecast,
      lower: d.lower,
      upper: d.upper,
    })),
  ];

  // The x-index where the forecast begins (for reference line)
  const splitIdx = historicalData.length;

  const formatter = isPrice
    ? (v: number) => `$${v.toFixed(0)}`
    : (v: number) => `$${(v / 1000).toFixed(1)}k`;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart
        data={combined}
        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
      >
        <defs>
          <linearGradient id="histGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.15} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="confGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.1} />
            <stop offset="95%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>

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
          tickFormatter={formatter}
          width={56}
        />
        <Tooltip content={<CustomTooltip />} />

        {/* Confidence band (upper - lower area) */}
        <Area
          dataKey="upper"
          stroke="none"
          fill={`url(#confGrad)`}
          fillOpacity={1}
          legendType="none"
          name="upper"
          dot={false}
          activeDot={false}
        />
        <Area
          dataKey="lower"
          stroke="none"
          fill="transparent"
          fillOpacity={0}
          legendType="none"
          name="lower"
          dot={false}
          activeDot={false}
        />

        {/* Historical line */}
        <Area
          dataKey="historical"
          stroke={color}
          strokeWidth={2}
          fill="url(#histGrad)"
          dot={false}
          activeDot={{ r: 4, fill: color }}
          name="actual"
        />

        {/* Forecast line (dashed) */}
        <Line
          dataKey="forecast"
          stroke={color}
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          activeDot={{ r: 4, fill: color }}
          name="forecast"
        />

        {/* Divider between historical and forecast */}
        {combined.length > splitIdx && (
          <ReferenceLine
            x={combined[splitIdx]?.date}
            stroke="#2a2a2a"
            strokeDasharray="3 3"
            label={{
              value: "Today",
              fill: "#52525b",
              fontSize: 10,
              position: "insideTopLeft",
            }}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
