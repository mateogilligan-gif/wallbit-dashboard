"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [apiKey, setApiKey] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState("");

  async function handleDemo() {
    setLoadingDemo(true);
    await fetch("/api/demo", { method: "POST" });
    router.push("/dashboard");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });

      if (!res.ok) {
        const body = await res.json();
        setError(body.error ?? "Authentication failed");
        return;
      }

      router.push("/dashboard");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-wb-bg flex items-center justify-center p-4">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-wb-blue opacity-[0.04] rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md fade-in">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-10">
          <div className="w-9 h-9 rounded-xl bg-wb-blue flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 12h18M3 6h18M3 18h12"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="text-wb-text font-semibold text-lg tracking-tight">
            Wallbit Dashboard
          </span>
        </div>

        {/* Card */}
        <div className="bg-wb-surface border border-wb-border rounded-2xl p-8">
          <h1 className="text-2xl font-semibold text-wb-text mb-1">
            Connect your account
          </h1>
          <p className="text-wb-muted text-sm mb-8">
            Enter your Wallbit API key to access your financial dashboard.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-wb-muted uppercase tracking-wider mb-2 block">
                API Key
              </label>
              <div className="relative">
                <input
                  type={show ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="wb_live_••••••••••••••••"
                  className="w-full bg-wb-bg border border-wb-border rounded-xl px-4 py-3 pr-12
                    text-wb-text placeholder-wb-muted text-sm
                    focus:outline-none focus:border-wb-blue focus:ring-1 focus:ring-wb-blue
                    transition-colors"
                  autoComplete="off"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-wb-muted hover:text-wb-text transition-colors"
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-wb-red text-sm bg-wb-red-dim rounded-lg px-4 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !apiKey.trim()}
              className="w-full bg-wb-blue hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed
                text-white font-medium rounded-xl py-3 px-4
                flex items-center justify-center gap-2
                transition-all duration-150"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  Connect
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Demo button */}
          <div className="mt-4">
            <div className="relative flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-wb-border" />
              <span className="text-xs text-wb-muted">o</span>
              <div className="flex-1 h-px bg-wb-border" />
            </div>
            <button
              type="button"
              onClick={handleDemo}
              disabled={loadingDemo}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl
                border border-wb-amber/40 bg-wb-amber/5 text-wb-amber
                hover:bg-wb-amber/10 hover:border-wb-amber/60
                text-sm font-medium transition-all disabled:opacity-50"
            >
              {loadingDemo ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Sparkles size={15} />
              )}
              Try Demo — no API key needed
            </button>
          </div>

          <div className="mt-6 pt-6 border-t border-wb-border flex items-start gap-3">
            <ShieldCheck size={15} className="text-wb-green mt-0.5 shrink-0" />
            <p className="text-xs text-wb-muted leading-relaxed">
              Your API key is stored in a secure httpOnly cookie and never
              exposed to JavaScript. Get yours at{" "}
              <a
                href="https://developer.wallbit.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-wb-blue hover:underline"
              >
                developer.wallbit.io
              </a>
            </p>
          </div>
        </div>

        <p className="text-center text-wb-muted text-xs mt-6">
          Wallbit Dashboard — Open source financial intelligence
        </p>
      </div>
    </div>
  );
}
