import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, HelpCircle, LifeBuoy, QrCode, Receipt, Utensils } from "lucide-react";

import { PublicSiteShell } from "@/components/public-site-shell";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { foodFlowHead } from "@/lib/foodflow-route-head";

export const Route = createFileRoute("/help")({
  head: () =>
    foodFlowHead(
      "Help Center",
      "Guides and troubleshooting for FoodFlow onboarding, holiday meal forecasts, bulk CSV student import, offline QR check-in, and billing exports.",
    ),
  component: HelpPage,
});

const HELP_TOPICS = [
  {
    icon: Utensils,
    title: "Forecast & Kitchen Prep",
    desc: "Select Campus holiday or Exam day in Forecast or Overview, then check Prep Sheet for scaled kg quantities of raw rice, dal, and vegetables.",
  },
  {
    icon: QrCode,
    title: "Offline QR Attendance",
    desc: "Scans saved without internet remain in IndexedDB with duplicate detection and auto-sync when connectivity returns.",
  },
  {
    icon: BookOpen,
    title: "Bulk CSV Student Import",
    desc: "Download the sample student CSV template on the Students screen, upload your sheet, fix flagged validation errors, and import valid rows cleanly.",
  },
  {
    icon: Receipt,
    title: "Billing, Dues & UPI Test Mode",
    desc: "Generate monthly bills with automatic leave rebates + 5% GST, export Dues lists, download PDF receipts, or test Razorpay UPI payments.",
  },
];

const HELP_FAQS = [
  {
    q: "Why does an invited staff member see 'Missing or insufficient permissions'?",
    a: "Ensure the user verified their email address and signed in with the same email listed on the invite (case-insensitive), or entered the 6-character FF-XXXXXX invite code during onboarding.",
  },
  {
    q: "Can a student edit meals after the IST cut-off time?",
    a: "No. Once the meal slot's Asia/Kolkata cut-off passes, student bookings lock automatically so kitchen prep quantities stay reliable.",
  },
  {
    q: "How do I switch between English and Hindi?",
    a: "Use the language toggle in the top header of the operations dashboard or Student Portal, or set the workspace default language in Settings.",
  },
  {
    q: "How do I export all workspace records before ending a pilot?",
    a: "Go to Settings → Data Export & Account to download a complete workspace JSON bundle, or use Reports for Excel (.xls), CSV, and printable PDF reports.",
  },
];

function HelpPage() {
  return (
    <PublicSiteShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-md bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            <HelpCircle className="size-3.5" />
            <span>Help Center &amp; Operator Guides</span>
          </div>
          <h1 className="mt-4 font-display text-4xl font-extrabold text-foreground sm:text-5xl">
            How can we help your dining team?
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Step-by-step workflows for mess managers, kitchen heads, store keepers, accountants,
            wardens, and students.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {HELP_TOPICS.map((topic) => (
            <article
              key={topic.title}
              className="rounded-2xl border border-border bg-card p-6 shadow-xs"
            >
              <topic.icon className="size-6 text-primary" />
              <h2 className="mt-3 font-display text-lg font-bold text-foreground">{topic.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{topic.desc}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-8">
          <h2 className="font-display text-2xl font-bold text-foreground">
            Frequently Asked Operational Questions
          </h2>
          <Accordion type="single" collapsible className="mt-4">
            {HELP_FAQS.map((item, idx) => (
              <AccordionItem key={item.q} value={`help-${idx}`}>
                <AccordionTrigger className="text-left text-sm font-semibold text-foreground">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-saffron/40 bg-saffron-soft p-6">
          <div className="flex items-center gap-3">
            <LifeBuoy className="size-6 text-warning" />
            <div>
              <h2 className="text-base font-bold text-foreground">Still stuck?</h2>
              <p className="text-xs text-muted-foreground">
                Send an inquiry directly to our engineering team or check live service health.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              asChild
              className="min-h-[44px] rounded-full bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/contact">Contact Support</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-[44px] rounded-full bg-card px-5">
              <Link to="/status">System Status</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicSiteShell>
  );
}
