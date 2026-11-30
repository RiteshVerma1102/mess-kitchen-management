import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRight, Menu } from "lucide-react";

import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BrandLogo } from "@/features/marketing/brand";
import { trackNonPiiEvent } from "@/lib/public-analytics";
import { ThemeToggle } from "@/lib/theme";
import { PWAInstallButton } from "@/components/pwa-controls";

const PUBLIC_NAV_LINKS = [
  { label: "Home", to: "/" as const },
  { label: "About", to: "/about" as const },
  { label: "Security", to: "/security" as const },
  { label: "Help", to: "/help" as const },
  { label: "Contact", to: "/contact" as const },
];

export function PublicSiteShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    trackNonPiiEvent("page_view", pathname);
  }, [pathname]);

  const isActive = (target: string) =>
    target === "/" ? pathname === "/" : pathname === target || pathname.startsWith(`${target}/`);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-saffron/25">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0" aria-label="SmartMess FoodFlow home">
            <BrandLogo />
          </Link>

          <nav aria-label="Primary public navigation" className="hidden items-center gap-1 md:flex">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary underline decoration-primary/50 decoration-2 underline-offset-4"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <a
              href="/#pricing"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Pricing
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeToggle />
            <PWAInstallButton />
            <Button
              asChild
              variant="ghost"
              className="min-h-[44px] rounded-xl px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Link to="/login">Sign In</Link>
            </Button>
            <Button
              asChild
              className="min-h-[44px] rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              <Link to="/signup">
                Start Free <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="min-h-[44px] min-w-[44px] rounded-xl border-border bg-card"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="size-5 text-foreground" />
            </Button>
          </div>
        </div>
      </header>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-[82vw] max-w-xs bg-background p-6">
          <SheetTitle className="font-display text-lg font-bold text-foreground">
            SmartMess FoodFlow
          </SheetTitle>
          <nav aria-label="Mobile public navigation" className="mt-6 flex flex-col gap-2">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold ${
                    active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <a
              href="/#pricing"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Pricing
            </a>
            <Link
              to="/status"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              System Status
            </Link>
          </nav>
          <div className="mt-6 flex flex-col gap-2.5 border-t border-border pt-5">
            <PWAInstallButton className="w-full justify-center" />
            <Button
              asChild
              variant="outline"
              className="min-h-[44px] w-full rounded-xl border-border bg-card font-semibold"
            >
              <Link to="/login" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
            </Button>
            <Button
              asChild
              className="min-h-[44px] w-full rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/signup" onClick={() => setMobileOpen(false)}>
                Start Free Trial
              </Link>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <main>{children}</main>

      <footer className="border-t border-white/10 bg-ink py-12 text-ink-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="col-span-2 md:col-span-1">
              <BrandLogo className="text-white [&_.text-ink]:text-white [&_.text-primary]:text-saffron" />
              <p className="mt-3 text-xs leading-relaxed text-ink-foreground/75">
                Campus kitchen and hostel mess operating system built for Indian colleges, wardens,
                kitchen teams, and students.
              </p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-saffron">Platform</p>
              <ul className="mt-3 space-y-2.5 text-xs text-ink-foreground/85">
                <li>
                  <Link to="/about" className="hover:text-white hover:underline">
                    About FoodFlow
                  </Link>
                </li>
                <li>
                  <Link to="/help" className="hover:text-white hover:underline">
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white hover:underline">
                    Contact &amp; Campus Pilot
                  </Link>
                </li>
                <li>
                  <Link to="/status" className="hover:text-white hover:underline">
                    System Status
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-saffron">Workspace</p>
              <ul className="mt-3 space-y-2.5 text-xs text-ink-foreground/85">
                <li>
                  <Link to="/overview" className="hover:text-white hover:underline">
                    Operations Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/student" className="hover:text-white hover:underline">
                    Student Dining Portal
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white hover:underline">
                    Staff &amp; Student Login
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-white hover:underline">
                    Create Mess Workspace
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-saffron">
                Security &amp; Legal
              </p>
              <ul className="mt-3 space-y-2.5 text-xs text-ink-foreground/85">
                <li>
                  <Link to="/security" className="hover:text-white hover:underline">
                    Security Overview
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-white hover:underline">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-white hover:underline">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link to="/refund-policy" className="hover:text-white hover:underline">
                    Refund &amp; Cancellation
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-ink-foreground/75 sm:flex-row">
            <p>&copy; 2026 SmartMess FoodFlow | Campus Kitchen · Developed by Ritesh Kumar</p>
            <p>Built for Indian Hostels &amp; University Dining Halls.</p>
          </div>
        </div>
      </footer>

      <CookieConsentBanner />
    </div>
  );
}
