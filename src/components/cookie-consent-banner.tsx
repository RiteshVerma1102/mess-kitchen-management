import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getConsentChoice, setConsentChoice, trackNonPiiEvent } from "@/lib/public-analytics";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = getConsentChoice();
    if (!existing) {
      setVisible(true);
    } else if (existing === "accepted") {
      trackNonPiiEvent("page_view", window.location.pathname);
    }
  }, []);

  if (!visible) return null;

  return (
    <aside
      aria-label="Cookie and privacy consent"
      className="fixed bottom-2.5 left-2.5 right-2.5 z-50 mx-auto max-w-3xl rounded-xl border border-border bg-card/95 px-3.5 py-2.5 shadow-lg backdrop-blur sm:bottom-4 sm:left-4 sm:right-4 sm:rounded-2xl sm:p-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 hidden size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:flex">
            <ShieldCheck className="size-4" />
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">
            <span className="font-semibold text-foreground">Privacy-first storage:</span> Essential
            session &amp; offline QR storage only; optional page counts collect zero PII.{" "}
            <Link to="/privacy" className="font-semibold text-primary underline underline-offset-2">
              Privacy Policy
            </Link>
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-border px-3 text-xs font-semibold text-foreground sm:h-9"
            onClick={() => {
              setConsentChoice("essential");
              setVisible(false);
            }}
          >
            Essential only
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:h-9"
            onClick={() => {
              setConsentChoice("accepted");
              trackNonPiiEvent("page_view", window.location.pathname);
              setVisible(false);
            }}
          >
            Accept
          </Button>
        </div>
      </div>
    </aside>
  );
}
