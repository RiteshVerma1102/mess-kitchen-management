import { ShieldAlert, ShieldCheck } from "lucide-react";

import { PublicSiteShell } from "@/components/public-site-shell";

interface LegalSection {
  heading: string;
  body: string[];
}

export function LegalDocumentPage({
  eyebrow,
  title,
  effectiveDate,
  summary,
  sections,
  draftNotice = "Draft, to be reviewed by a lawyer",
}: {
  eyebrow: string;
  title: string;
  effectiveDate: string;
  summary: string;
  sections: LegalSection[];
  draftNotice?: string;
}) {
  return (
    <PublicSiteShell>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-10">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" />
              <span>{eyebrow}</span>
            </div>
            {draftNotice && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-saffron-soft px-3 py-1 text-xs font-semibold text-saffron-foreground">
                <ShieldAlert className="size-3.5 text-warning" />
                <span>{draftNotice}</span>
              </div>
            )}
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-xs font-medium text-muted-foreground">
            Effective date: {effectiveDate} · SmartMess FoodFlow | Campus Kitchen · {draftNotice}
          </p>
          <p className="mt-5 rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-foreground">
            {summary}
          </p>

          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="font-display text-xl font-semibold text-foreground">
                  {section.heading}
                </h2>
                {section.body.map((paragraph, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </article>
      </div>
    </PublicSiteShell>
  );
}
