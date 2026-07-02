"use client";

import { formatCurrency, formatDate, txTypeLabel } from "@/lib/utils";
import type { Transaction } from "@/lib/types";
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from "lucide-react";

const EXPENSE_TYPES = new Set([
  "WITHDRAWAL_LOCAL",
  "WITHDRAWAL_CRYPTO",
  "CARD_PAYMENT",
  "FEE",
]);

const INCOME_TYPES = new Set(["DEPOSIT", "DEPOSIT_CRYPTO", "DIVIDEND"]);

function TxIcon({ type }: { type: string }) {
  if (INCOME_TYPES.has(type))
    return (
      <div className="w-8 h-8 rounded-full bg-wb-green-dim flex items-center justify-center shrink-0">
        <ArrowDownLeft size={14} className="text-wb-green" />
      </div>
    );
  if (EXPENSE_TYPES.has(type))
    return (
      <div className="w-8 h-8 rounded-full bg-wb-red-dim flex items-center justify-center shrink-0">
        <ArrowUpRight size={14} className="text-wb-red" />
      </div>
    );
  return (
    <div className="w-8 h-8 rounded-full bg-wb-border flex items-center justify-center shrink-0">
      <RefreshCw size={14} className="text-wb-muted" />
    </div>
  );
}

function statusColor(status: string) {
  if (status === "COMPLETED") return "text-wb-green";
  if (status === "PENDING") return "text-wb-amber";
  if (status === "FAILED") return "text-wb-red";
  return "text-wb-muted";
}

interface TransactionListProps {
  transactions: Transaction[];
  loading?: boolean;
}

export default function TransactionList({
  transactions,
  loading,
}: TransactionListProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <div className="shimmer w-8 h-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <div className="shimmer h-4 w-40 rounded" />
              <div className="shimmer h-3 w-24 rounded" />
            </div>
            <div className="shimmer h-4 w-20 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!transactions.length) {
    return (
      <p className="text-wb-muted text-sm text-center py-8">
        No transactions found
      </p>
    );
  }

  return (
    <div className="divide-y divide-wb-border">
      {transactions.map((tx) => {
        const isIncome = INCOME_TYPES.has(tx.type);
        const amount = tx.dest_amount ?? tx.source_amount;
        const currency = tx.dest_currency?.code || tx.source_currency?.code;

        return (
          <div key={tx.uuid} className="flex items-center gap-3 py-3">
            <TxIcon type={tx.type} />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-wb-text truncate">
                {txTypeLabel(tx.type)}
                {tx.external_address && (
                  <span className="text-wb-muted font-normal">
                    {" "}
                    · {tx.external_address}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-wb-muted">
                  {formatDate(tx.created_at, "MMM d, HH:mm")}
                </span>
                <span
                  className={`text-[10px] font-medium uppercase tracking-wide ${statusColor(tx.status)}`}
                >
                  {tx.status}
                </span>
              </div>
            </div>

            <p
              className={`text-sm font-semibold tabular-nums shrink-0 ${
                isIncome ? "text-wb-green" : "text-wb-text"
              }`}
            >
              {isIncome ? "+" : ""}
              {formatCurrency(amount, currency || "USD")}
            </p>
          </div>
        );
      })}
    </div>
  );
}
