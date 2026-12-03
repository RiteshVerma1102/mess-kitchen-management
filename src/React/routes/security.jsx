import { createFileRoute, Link } from "@tanstack/react-router";
import { Database, FileCheck2, KeyRound, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { PublicSiteShell } from "../components/public-site-shell.jsx";
import { Button } from "../components/ui/button.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/security")({
    head: () => foodFlowHead("Security Overview", "Multi-tenant Firestore isolation, six-role RBAC enforcement, append-only audit logs, HMAC-verified Test UPI webhooks, and DPDP privacy controls in FoodFlow."),
    component: SecurityPage,
});
function SecurityPage() {
    const pillars = [
        {
            icon: Lock,
            title: "1. Multi-Tenant Firestore Isolation",
            body: "Every hostel mess stores records under workspaces/{workspaceId}. Server-side Firestore Security Rules verify request.auth.token.email_verified == true and active membership inside workspaces/{workspaceId}/members/{uid} on every get, list, create, update, and delete.",
        },
        {
            icon: KeyRound,
            title: "2. Six-Role Least-Privilege Access",
            body: "Admin, Kitchen Head, Store Keeper, Accountant, Warden, and Student roles are enforced in both UI route guards and Firestore Rules. Students cannot view inventory ledgers, other students' records, or staff audit logs, and cannot self-escalate roles.",
        },
        {
            icon: FileCheck2,
            title: "3. Immutable Audit Trail & Append-Only Ledgers",
            body: "Sensitive actions (invites, role changes, inventory adjustments, invoice generation, payments) append tamper-evident records to auditLogs. Attendance, waste logs, donation records, and service actuals forbid silent updates.",
        },
        {
            icon: Database,
            title: "4. Server-Side Secrets & Non-PII AI",
            body: "Gemini and Razorpay credentials stay exclusively in server environment variables (/api/gemini/*, /api/payments/*) with rate limiting (30 req/min) and no-store cache headers. Student emails and phone numbers are redacted before AI prompt dispatch.",
        },
        {
            icon: ShieldCheck,
            title: "5. Idempotent Payment Signature & Webhook Verification",
            body: "Online UPI payments compute HMAC-SHA256 signatures on the Node backend and treat verified webhooks as the source of truth without ever storing raw card numbers or CVV.",
        },
        {
            icon: ShieldAlert,
            title: "6. Verified Transport & Security Headers",
            body: "The production server sets X-Content-Type-Options: nosniff, X-Frame-Options, Referrer-Policy, and strict Content-Security headers alongside Firebase Auth verification.",
        },
    ];
    return (<PublicSiteShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="inline-flex items-center gap-2 rounded-full border border-warning/30 bg-saffron-soft px-3 py-1 text-xs font-semibold text-saffron-foreground">
          <span>
            Security Architecture Brief · Legal compliance draft, to be reviewed by a lawyer
          </span>
        </div>
        <h1 className="mt-4 font-display text-4xl font-extrabold text-foreground sm:text-5xl">
          How SmartMess FoodFlow secures campus dining data
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
          Built for hostels handling student attendance, dietary notes, vendor purchase orders, and
          monthly fee ledgers. Security boundaries live on the server and in Firestore Security
          Rules—never in browser flags alone.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {pillars.map((item) => (<article key={item.title} className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <item.icon className="size-6 text-primary"/>
              <h2 className="mt-3 font-display text-lg font-bold text-foreground">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild className="min-h-[44px] rounded-full bg-primary px-6 text-primary-foreground hover:bg-primary/90">
            <Link to="/status">Check Live System Status</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px] rounded-full border-border bg-card px-6">
            <Link to="/contact">Report a Security Concern</Link>
          </Button>
        </div>
      </section>
    </PublicSiteShell>);
}
