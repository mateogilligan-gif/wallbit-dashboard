"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CreditCard,
  LineChart,
  TrendingUp,
  ArrowLeftRight,
  FileBarChart,
  Vault,
  Bell,
  Coins,
  Wallet,
  LogOut,
  ChevronRight,
  ClipboardList,
  Menu,
  X,
  Bookmark,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTriggeredAlerts } from "@/hooks/use-triggered-alerts";

const NAV = [
  { href: "/dashboard", label: "Inicio", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/cuenta", label: "Cuenta", icon: Wallet },
  { href: "/dashboard/gastos", label: "Gastos", icon: CreditCard },
  { href: "/dashboard/portfolio", label: "Portafolio", icon: LineChart },
  { href: "/dashboard/performance", label: "Rendimiento", icon: TrendingUp },
  { href: "/dashboard/trades", label: "Operaciones", icon: ArrowLeftRight },
  { href: "/dashboard/orders", label: "Órdenes", icon: ClipboardList },
  { href: "/dashboard/dividendos", label: "Dividendos", icon: Coins },
  { href: "/dashboard/alertas", label: "Alertas", icon: Bell },
  { href: "/dashboard/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dashboard/reportes", label: "Reportes", icon: FileBarChart },
  { href: "/dashboard/cofres", label: "Cofres", icon: Vault, badge: "Pronto" },
];

export default function Sidebar({ isDemo = false }: { isDemo?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { count: alertCount } = useTriggeredAlerts();

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/");
  }

  async function handleExitDemo() {
    await fetch("/api/demo", { method: "DELETE" });
    router.push("/");
  }

  function isActive(item: (typeof NAV)[0]) {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  }

  function closeMobile() {
    setMobileOpen(false);
  }

  const navContent = (
    <>
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-wb-border">
        <div className="w-7 h-7 rounded-lg bg-wb-blue flex items-center justify-center shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M3 12h18M3 6h18M3 18h12" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
        <span className="text-wb-text font-semibold text-sm tracking-tight">Wallbit</span>

        {/* Close button — mobile only */}
        <button
          onClick={closeMobile}
          className="ml-auto md:hidden text-wb-muted hover:text-wb-text transition-colors"
          aria-label="Cerrar menú"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-3 px-3 space-y-0.5 overflow-y-auto">
        {NAV.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMobile}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors group",
                active ? "bg-wb-blue-dim text-wb-blue" : "text-wb-muted hover:text-wb-text hover:bg-wb-border"
              )}
            >
              <item.icon
                size={15}
                className={cn("shrink-0 transition-colors", active ? "text-wb-blue" : "text-wb-muted group-hover:text-wb-text")}
              />
              <span className="flex-1 text-[13px]">{item.label}</span>
              {item.href === "/dashboard/alertas" && alertCount > 0 ? (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-wb-red text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {alertCount}
                </span>
              ) : item.badge ? (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-wb-border text-wb-muted">
                  {item.badge}
                </span>
              ) : null}
              {active && <ChevronRight size={11} className="text-wb-blue" />}
            </Link>
          );
        })}
      </nav>

      {/* Logout / Exit demo */}
      <div className="px-3 pb-4 border-t border-wb-border pt-3">
        {isDemo ? (
          <button
            onClick={handleExitDemo}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-wb-amber hover:bg-wb-amber/10 transition-colors"
          >
            <Sparkles size={15} />
            <span className="text-[13px]">Salir del demo</span>
          </button>
        ) : (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-wb-muted hover:text-wb-red hover:bg-wb-red-dim transition-colors"
          >
            <LogOut size={15} />
            <span className="text-[13px]">Desconectar</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 w-56 bg-wb-surface border-r border-wb-border flex flex-col z-40 hidden md:flex">
        {navContent}
      </aside>

      {/* Mobile hamburger button */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-50 md:hidden bg-wb-surface border border-wb-border rounded-xl p-2.5 text-wb-muted hover:text-wb-text transition-colors shadow-lg"
        aria-label="Abrir menú"
      >
        <Menu size={18} />
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={closeMobile}
        />
      )}

      {/* Mobile slide-in sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 w-64 bg-wb-surface border-r border-wb-border flex flex-col z-50 md:hidden transition-transform duration-200",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {navContent}
      </aside>
    </>
  );
}
