import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface MetricCardProps {
  label: string;
  value: string;
  sub?: string;
  subPositive?: boolean;
  icon?: ReactNode;
  loading?: boolean;
  accent?: boolean;
}

export default function MetricCard({
  label,
  value,
  sub,
  subPositive,
  icon,
  loading,
  accent,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-5 flex flex-col gap-3",
        accent
          ? "bg-wb-blue-dim border-wb-blue/30"
          : "bg-wb-surface border-wb-border"
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-wb-muted uppercase tracking-wider">
          {label}
        </p>
        {icon && (
          <div
            className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center",
              accent ? "bg-wb-blue/20 text-wb-blue" : "bg-wb-border text-wb-muted"
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="shimmer h-7 w-32 rounded-lg" />
          <div className="shimmer h-4 w-20 rounded" />
        </div>
      ) : (
        <>
          <p
            className={cn(
              "text-2xl font-semibold tracking-tight",
              accent ? "text-wb-blue" : "text-wb-text"
            )}
          >
            {value}
          </p>
          {sub && (
            <p
              className={cn(
                "text-xs font-medium",
                subPositive === true
                  ? "text-wb-green"
                  : subPositive === false
                  ? "text-wb-red"
                  : "text-wb-muted"
              )}
            >
              {sub}
            </p>
          )}
        </>
      )}
    </div>
  );
}
