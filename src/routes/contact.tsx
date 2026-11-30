import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail, MapPin, ShieldCheck } from "lucide-react";

import { ContactInquiryForm } from "@/components/contact-inquiry-form";
import { PublicSiteShell } from "@/components/public-site-shell";
import { foodFlowHead } from "@/lib/foodflow-route-head";

export const Route = createFileRoute("/contact")({
  head: () =>
    foodFlowHead(
      "Contact & Campus Pilot",
      "Contact SmartMess FoodFlow to launch a 2-week hostel mess pilot, request a kitchen walkthrough, or configure campus billing.",
    ),
  component: ContactPage,
});

function ContactPage() {
  return (
    <PublicSiteShell>
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Campus Pilot &amp; Support
            </p>
            <h1 className="mt-3 font-display text-4xl font-extrabold text-foreground">
              Talk to the FoodFlow team
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Launching a 2-week pilot for 20–30 students or migrating a multi-hall hostel mess?
              Submit your institutional details here—your inquiry is saved directly to Firestore
              with strict validation.
            </p>

            <div className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <h2 className="text-sm font-bold text-foreground">Project Owner</h2>
                  <p className="text-xs text-muted-foreground">Ritesh Kumar</p>
                  <a
                    href="mailto:vermaritesh24106867@gmail.com"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    vermaritesh24106867@gmail.com
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <h2 className="text-sm font-bold text-foreground">Operating Timezone</h2>
                  <p className="text-xs text-muted-foreground">
                    Asia/Kolkata (IST) · Campus Dining Hours
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <h2 className="text-sm font-bold text-foreground">Security &amp; Compliance</h2>
                  <p className="text-xs text-muted-foreground">
                    Read our{" "}
                    <Link to="/security" className="font-semibold text-primary underline">
                      Security Overview
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" className="font-semibold text-primary underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-foreground">
              Send an institutional inquiry
            </h2>
            <p className="mt-1 mb-6 text-xs text-muted-foreground">
              Saved to Firestore `contactInquiries` · We keep your entered form fields if a network
              retry is needed.
            </p>
            <ContactInquiryForm />
          </div>
        </div>
      </section>
    </PublicSiteShell>
  );
}
