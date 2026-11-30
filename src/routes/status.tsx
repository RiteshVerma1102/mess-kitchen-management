import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";

import { PublicSiteShell } from "@/components/public-site-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { foodFlowHead } from "@/lib/foodflow-route-head";

export const Route = createFileRoute("/status")({
  head: () =>
    foodFlowHead(
      "System Status",
      "Live operational health check for SmartMess FoodFlow server endpoints, AI forecast fallback readiness, and payment gateway configuration.",
    ),
  component: StatusPage,
});

interface HealthPayload {
  status?: string;
  service?: string;
  timestamp?: string;
  geminiConfigured?: boolean;
  razorpayTestModeConfigured?: boolean;
}

function StatusPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runCheck = async () => {
    setLoading(true);
    setError(null);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as HealthPayload;
      setHealth(json);
      setLatencyMs(Math.round(performance.now() - t0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Health check unreachable");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runCheck();
  }, []);

  return (
    <PublicSiteShell>
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
              <Activity className="size-3.5" />
              <span>Live Service Health</span>
            </div>
            <h1 className="mt-3 font-display text-4xl font-extrabold text-foreground">
              SmartMess FoodFlow Status
            </h1>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void runCheck()}
            disabled={loading}
            className="min-h-[44px] rounded-full px-5"
          >
            <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh Check
          </Button>
        </div>

        <div className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8">
          {error ? (
            <div className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive-soft p-4 text-destructive">
              <ShieldAlert className="mt-0.5 size-5 shrink-0" />
              <div>
                <h2 className="text-sm font-bold">API Health Endpoint Degraded</h2>
                <p className="mt-1 text-xs">{error}</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-success/25 bg-success-soft p-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="size-6 text-success" />
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    {loading ? "Checking /api/health..." : "Core API & Web App Operational"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Service: {health?.service ?? "smartmess-foodflow"} · Checked:{" "}
                    {health?.timestamp ? new Date(health.timestamp).toLocaleString("en-IN") : "—"}
                  </p>
                </div>
              </div>
              {latencyMs !== null && (
                <Badge className="bg-primary text-primary-foreground">
                  {latencyMs} ms response
                </Badge>
              )}
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border p-4">
              <h3 className="text-sm font-bold text-foreground">Offline QR Queue (IndexedDB)</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Active client-side resilience — check-ins continue even without internet.
              </p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <h3 className="text-sm font-bold text-foreground">Online UPI Gateway (Test Mode)</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {health?.razorpayTestModeConfigured
                  ? "Razorpay Test Mode keys active on server."
                  : "Running built-in HMAC-SHA256 Test Mode UPI simulator (no live keys set)."}
              </p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <h3 className="text-sm font-bold text-foreground">AI Insights Proxy (/api/gemini)</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {health?.geminiConfigured
                  ? "Server-side Gemini proxy configured (30 req/min limit)."
                  : "Deterministic kitchen fallback active until GEMINI_API_KEY is configured."}
              </p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <h3 className="text-sm font-bold text-foreground">Data Health Diagnostics</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Workspace admins can run live read/write Firestore checks inside{" "}
                <Link to="/settings" className="font-semibold text-primary underline">
                  Settings &rarr; Data Health
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicSiteShell>
  );
}
