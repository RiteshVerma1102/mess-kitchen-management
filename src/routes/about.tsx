import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChefHat, QrCode, Scale, ShieldCheck } from "lucide-react";

import { PublicSiteShell } from "@/components/public-site-shell";
import { Button } from "@/components/ui/button";
import { foodFlowHead } from "@/lib/foodflow-route-head";

export const Route = createFileRoute("/about")({
  head: () =>
    foodFlowHead(
      "About FoodFlow",
      "Learn how SmartMess FoodFlow helps Indian college hostels, wardens, kitchen heads, and students replace paper registers with waste-aware kitchen operations.",
    ),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PublicSiteShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            About SmartMess FoodFlow
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Built for Indian hostel kitchens, from morning prep to monthly mess bills.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Every evening across Indian campuses, mess supervisors guess how many students will eat
            lunch tomorrow, chefs cook by habit instead of scaled recipes, and leftover dal or rice
            is never linked back to next week&apos;s raw grocery indent. SmartMess FoodFlow connects
            the student meal calendar, kitchen prep sheet, FIFO store ledger, QR check-in counter,
            and whole-paise student billing inside one shared workspace.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {[
            {
              icon: ChefHat,
              title: "Cook by exact kilogram & portion",
              body: "Turn expected diners, campus holidays, and weather alerts directly into scaled raw rice, dal, and sabzi quantities for the kitchen team.",
            },
            {
              icon: QrCode,
              title: "Offline-ready QR attendance",
              body: "Dining halls in basement or concrete blocks keep scanning passes even when Wi-Fi drops, syncing cleanly via IndexedDB without duplicate counts.",
            },
            {
              icon: Scale,
              title: "Waste & surplus accountability",
              body: "Log prepared, served, leftover, and spoiled weight after service alongside safe surplus food handovers to campus or community charities.",
            },
            {
              icon: ShieldCheck,
              title: "Role-isolated & bilingual",
              body: "Dedicated views and permissions for Admin, Kitchen Head, Store Keeper, Accountant, Warden, and Student across English and Hindi.",
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-border bg-card p-6 shadow-xs"
            >
              <item.icon className="size-6 text-primary" />
              <h2 className="mt-4 font-display text-xl font-bold text-foreground">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 rounded-3xl border border-primary/15 bg-primary-soft p-8 sm:flex sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Project Ownership &amp; Campus Pilots
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Engineered and maintained by Ritesh Kumar for Indian colleges, coaching hostels, and
              residential dining halls. Start with a 2-week pilot on a single dining block.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-0">
            <Button
              asChild
              className="min-h-[44px] rounded-full bg-primary px-6 text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/contact">
                Request Pilot <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-[44px] rounded-full border-border bg-card px-6"
            >
              <Link to="/overview">Try Live Workspace</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicSiteShell>
  );
}
