"use client";

import { Vault, Lock, Sparkles, Target, TrendingUp, Shield, Clock } from "lucide-react";

const MOCK_CHESTS = [
  {
    id: "1",
    name: "Fondo de Emergencia",
    icon: Shield,
    goal: 10000,
    current: 6240,
    color: "#22c55e",
    description: "3-6 meses de gastos fijos",
    target_date: "Dic 2025",
  },
  {
    id: "2",
    name: "Vacaciones 2025",
    icon: Target,
    goal: 3000,
    current: 1450,
    color: "#0b99ff",
    description: "Viaje a Japón",
    target_date: "Jun 2025",
  },
  {
    id: "3",
    name: "MacBook Pro",
    icon: TrendingUp,
    goal: 2500,
    current: 800,
    color: "#a78bfa",
    description: "Laptop con chip M de nueva generación",
    target_date: "Mar 2025",
  },
];

export default function CofresPage() {
  return (
    <div className="p-8 fade-in">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <h1 className="text-2xl font-semibold text-wb-text">Cofres</h1>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-wb-blue-dim text-wb-blue border border-wb-blue/30">
            Próximamente
          </span>
        </div>
        <p className="text-wb-muted text-sm">
          Bóvedas de ahorro automatizadas — fijá objetivos, automatizá aportes, seguí tu progreso
        </p>
      </div>

      {/* Coming soon banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-wb-blue/10 to-wb-surface border border-wb-blue/20 rounded-2xl p-8 mb-8">
        <div className="absolute top-0 right-0 w-64 h-64 bg-wb-blue opacity-[0.04] rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-wb-blue flex items-center justify-center shrink-0">
            <Vault size={22} className="text-white" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-wb-text mb-2">
              Cofres llegan a Wallbit
            </h2>
            <p className="text-wb-muted text-sm leading-relaxed max-w-xl">
              Wallbit está construyendo los Cofres — bóvedas de ahorro por objetivos que te permiten
              compartimentar tu dinero, configurar aportes automáticos y seguir el progreso hacia tus
              metas financieras. Este panel se conectará directamente a la API de Cofres cuando esté disponible.
            </p>
            <div className="flex items-center gap-2 mt-4">
              <Sparkles size={13} className="text-wb-blue" />
              <span className="text-xs text-wb-blue font-medium">
                Con forecasting de TimesFM, vamos a predecir exactamente cuándo alcanzás cada objetivo
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feature highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {[
          {
            icon: Target,
            title: "Ahorro por Objetivo",
            desc: "Creá cofres para metas específicas — fondo de emergencia, vacaciones, una compra grande. Cada cofre tiene su propio objetivo.",
          },
          {
            icon: Clock,
            title: "Contribuciones Automáticas",
            desc: "Configurá transferencias recurrentes a cada cofre. Semanal, mensual — Wallbit mueve el dinero automáticamente.",
          },
          {
            icon: Sparkles,
            title: "Forecast de IA",
            desc: "TimesFM analizará tus patrones de ingreso y predecirá exactamente cuándo vas a alcanzar cada objetivo.",
          },
        ].map((f) => (
          <div
            key={f.title}
            className="bg-wb-surface border border-wb-border rounded-2xl p-5"
          >
            <div className="w-9 h-9 rounded-xl bg-wb-border flex items-center justify-center mb-3">
              <f.icon size={16} className="text-wb-muted" />
            </div>
            <h3 className="text-sm font-semibold text-wb-text mb-1">{f.title}</h3>
            <p className="text-xs text-wb-muted leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* Mock UI Preview */}
      <div className="bg-wb-surface border border-wb-border rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <Lock size={14} className="text-wb-muted" />
          <h2 className="text-sm font-semibold text-wb-text">Preview</h2>
          <span className="text-xs text-wb-muted">(Datos de ejemplo — no son saldos reales)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 opacity-60 pointer-events-none select-none">
          {MOCK_CHESTS.map((chest) => {
            const pct = (chest.current / chest.goal) * 100;
            return (
              <div
                key={chest.id}
                className="border border-wb-border rounded-xl p-5"
              >
                <div className="flex items-center justify-between mb-4">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ background: chest.color + "22" }}
                  >
                    <chest.icon
                      size={16}
                      style={{ color: chest.color }}
                    />
                  </div>
                  <span className="text-xs text-wb-muted">{chest.target_date}</span>
                </div>

                <h3 className="text-sm font-semibold text-wb-text mb-0.5">
                  {chest.name}
                </h3>
                <p className="text-xs text-wb-muted mb-4">{chest.description}</p>

                {/* Progress */}
                <div className="mb-3">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-wb-muted">
                      ${chest.current.toLocaleString()}
                    </span>
                    <span className="text-wb-muted">
                      ${chest.goal.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-wb-border rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        background: chest.color,
                      }}
                    />
                  </div>
                </div>

                <p
                  className="text-xs font-semibold"
                  style={{ color: chest.color }}
                >
                  {pct.toFixed(0)}% completado
                </p>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-wb-muted text-center mt-6">
          Esta UI será completamente funcional cuando Wallbit lance la API de Cofres.{" "}
          <a
            href="https://wallbit.io"
            target="_blank"
            rel="noopener noreferrer"
            className="text-wb-blue hover:underline"
          >
            Seguí a Wallbit para novedades →
          </a>
        </p>
      </div>
    </div>
  );
}
