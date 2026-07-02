"use client";

import Image from "next/image";
import {
  formatCurrency,
  formatShares,
  formatPct,
  pnlColor,
  pnlBg,
} from "@/lib/utils";
import type { PortfolioPosition } from "@/lib/types";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface HoldingsTableProps {
  positions: PortfolioPosition[];
  loading?: boolean;
  onSelect?: (symbol: string) => void;
  selectedSymbol?: string;
}

export default function HoldingsTable({
  positions,
  loading,
  onSelect,
  selectedSymbol,
}: HoldingsTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <div className="shimmer w-9 h-9 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <div className="shimmer h-4 w-20 rounded" />
              <div className="shimmer h-3 w-32 rounded" />
            </div>
            <div className="shimmer h-4 w-24 rounded" />
            <div className="shimmer h-4 w-16 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!positions.length) {
    return (
      <p className="text-wb-muted text-sm text-center py-8">
        No positions in portfolio
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-wb-border">
            <th className="text-left text-xs font-medium text-wb-muted py-2 pr-4">
              Asset
            </th>
            <th className="text-right text-xs font-medium text-wb-muted py-2 px-4">
              Shares
            </th>
            <th className="text-right text-xs font-medium text-wb-muted py-2 px-4">
              Price
            </th>
            <th className="text-right text-xs font-medium text-wb-muted py-2 px-4">
              Value
            </th>
            <th className="text-right text-xs font-medium text-wb-muted py-2 px-4">
              P&amp;L
            </th>
            <th className="text-right text-xs font-medium text-wb-muted py-2 pl-4">
              30d Forecast
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-wb-border">
          {positions.map((pos) => {
            const selected = selectedSymbol === pos.symbol;
            return (
              <tr
                key={pos.symbol}
                onClick={() => onSelect?.(pos.symbol)}
                className={`group transition-colors cursor-pointer ${
                  selected
                    ? "bg-wb-blue-dim"
                    : "hover:bg-wb-border/50"
                }`}
              >
                {/* Asset */}
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    {pos.logo_url ? (
                      <Image
                        src={pos.logo_url}
                        alt={pos.symbol}
                        width={32}
                        height={32}
                        className="rounded-full bg-white p-0.5"
                        unoptimized
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-wb-border flex items-center justify-center text-xs font-bold text-wb-muted">
                        {pos.symbol.slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-wb-text">{pos.symbol}</p>
                      {pos.name && (
                        <p className="text-xs text-wb-muted truncate max-w-[140px]">
                          {pos.name}
                        </p>
                      )}
                    </div>
                  </div>
                </td>

                {/* Shares */}
                <td className="py-3 px-4 text-right text-wb-muted tabular-nums">
                  {formatShares(pos.shares)}
                </td>

                {/* Price */}
                <td className="py-3 px-4 text-right text-wb-text tabular-nums font-medium">
                  {formatCurrency(pos.currentPrice)}
                </td>

                {/* Value */}
                <td className="py-3 px-4 text-right text-wb-text tabular-nums font-semibold">
                  {formatCurrency(pos.currentValue)}
                </td>

                {/* P&L */}
                <td className="py-3 px-4 text-right">
                  {pos.pnl !== undefined ? (
                    <div className="flex flex-col items-end gap-0.5">
                      <span
                        className={`font-semibold tabular-nums ${pnlColor(pos.pnl)}`}
                      >
                        {pos.pnl >= 0 ? "+" : ""}
                        {formatCurrency(pos.pnl)}
                      </span>
                      {pos.pnlPct !== undefined && (
                        <span
                          className={`text-xs px-1.5 py-0.5 rounded ${pnlBg(pos.pnlPct)}`}
                        >
                          {formatPct(pos.pnlPct)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-wb-muted">—</span>
                  )}
                </td>

                {/* Forecast */}
                <td className="py-3 pl-4 text-right">
                  {pos.forecastChange !== undefined ? (
                    <div className="flex items-center justify-end gap-1.5">
                      {pos.forecastChange > 0 ? (
                        <TrendingUp size={13} className="text-wb-green" />
                      ) : pos.forecastChange < 0 ? (
                        <TrendingDown size={13} className="text-wb-red" />
                      ) : (
                        <Minus size={13} className="text-wb-muted" />
                      )}
                      <span
                        className={`text-xs font-semibold ${pnlColor(
                          pos.forecastChange
                        )}`}
                      >
                        {formatPct(pos.forecastChange)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-wb-muted text-xs">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
