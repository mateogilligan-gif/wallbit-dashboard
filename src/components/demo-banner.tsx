"use client";

import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";

export default function DemoBanner() {
  const router = useRouter();

  async function exitDemo() {
    await fetch("/api/demo", { method: "DELETE" });
    router.push("/");
  }

  return (
    <div className="flex items-center justify-center gap-2.5 bg-wb-amber/10 border-b border-wb-amber/25 px-4 py-2">
      <Sparkles size={12} className="text-wb-amber shrink-0" />
      <span className="text-xs font-semibold tracking-wide text-wb-amber">
        DEMO MODE
      </span>
      <span className="text-xs text-wb-amber/60">·</span>
      <span className="text-xs text-wb-amber/70">
        Estás viendo datos ficticios
      </span>
      <button
        onClick={exitDemo}
        className="ml-1 text-xs font-semibold text-wb-amber underline underline-offset-2 hover:text-wb-amber/80 transition-colors"
      >
        Salir
      </button>
    </div>
  );
}
