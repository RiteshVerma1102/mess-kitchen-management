import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Check, CheckCircle2, MessageSquareQuote } from "lucide-react";

import { ContactInquiryForm } from "@/components/contact-inquiry-form";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { ProductMockup } from "./product-mockup";
import {
  AUDIENCES,
  FAQS,
  FEATURE_VISUALS,
  FEATURES,
  LOOP,
  OUTCOMES,
  PLACEHOLDER_TESTIMONIALS,
  PLANS,
  PROBLEM_SOLUTION_PAIRS,
  STEPS,
} from "./content";

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-hero">
      <div className="grain pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
        <div className="animate-fade-up">
          <p className="mb-4 inline-block rounded-md border border-saffron/40 bg-saffron-soft px-3 py-1 text-xs font-semibold text-saffron-foreground">
            The operating system for Indian mess kitchens
          </p>
          <h1 className="text-balance text-5xl font-semibold leading-[1.02] sm:text-6xl lg:text-7xl">
            Cook what gets <em className="font-normal italic text-primary">eaten.</em>
            <br />
            Not a plate more.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            FoodFlow plans your menu, forecasts every meal, tells you exactly what to buy and tracks
            every plate — so hostels, colleges and canteens cut waste and cost per plate without the
            registers.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button asChild variant="saffron" size="xl" className="min-h-[48px]">
              <Link to="/signup">
                Start Free Trial <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="glass" size="xl" className="min-h-[48px]">
              <a href="#how">See how it works</a>
            </Button>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Veg · Non-veg · Jain", "English + हिन्दी", "Works offline", "GST-ready bills"].map(
              (t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="size-4 text-success" /> {t}
                </li>
              ),
            )}
          </ul>
        </div>
        <div className="animate-fade-up [animation-delay:150ms]">
          <ProductMockup />
        </div>
      </div>
    </section>
  );
}

export function AudienceMarquee() {
  const list = [...AUDIENCES, ...AUDIENCES];
  return (
    <section aria-label="Who uses FoodFlow" className="border-y bg-card py-6">
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <div className="flex w-max animate-marquee gap-12">
          {list.map((a, i) => (
            <span key={i} className="whitespace-nowrap font-display text-lg text-muted-foreground">
              {a} <span className="ml-12 text-saffron">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHead({
  eyebrow,
  title,
  body,
  center,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  center?: boolean;
}) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-4xl font-semibold leading-tight sm:text-5xl">
        {title}
      </h2>
      {body && <p className="mt-4 text-lg text-muted-foreground">{body}</p>}
    </div>
  );
}

export function ProblemSolutionSection() {
  return (
    <section id="problem-solution" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionHead
        center
        eyebrow="Why campuses switch"
        title="Replace kitchen guesswork and paper mess registers."
        body="Every wasted pan of dal or missed leave rebate starts with disconnected sheets."
      />
      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {PROBLEM_SOLUTION_PAIRS.map((item, idx) => (
          <article key={idx} className="flex flex-col rounded-3xl border bg-card p-6 shadow-xs">
            <div className="flex items-start gap-2.5 rounded-2xl bg-destructive-soft p-4">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-destructive">
                  The Problem
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground/90">{item.problem}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-1 items-start gap-2.5 rounded-2xl bg-primary-soft p-4">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                  The FoodFlow Fix
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground">{item.solution}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function LoopSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <SectionHead
        center
        eyebrow="One loop, every day"
        title="From tomorrow's menu to tonight's leftovers."
        body="Every step feeds the next, so each day's numbers make tomorrow's plan sharper."
      />
      <ol className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {LOOP.map((s, i) => (
          <li
            key={s.label}
            className="group relative rounded-2xl border bg-card p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
          >
            <span className="text-xs font-semibold tabular text-muted-foreground">0{i + 1}</span>
            <s.icon className="mt-6 size-7 text-primary transition-colors group-hover:text-saffron" />
            <p className="mt-3 font-display text-lg font-semibold">{s.label}</p>
            {i < LOOP.length - 1 && (
              <ArrowRight className="absolute -right-3.5 top-1/2 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-background text-muted-foreground lg:block" />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const toneClass = {
  teal: "bg-primary-soft text-primary",
  saffron: "bg-saffron-soft text-accent-foreground",
  ink: "bg-ink text-ink-foreground",
} as const;

export function Features() {
  return (
    <section id="features" className="bg-secondary/40 py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHead
          eyebrow="Built for real mess halls"
          title="Everything a mess manager touches, in one place."
        />
        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article
              key={f.title}
              className="flex flex-col justify-between rounded-3xl border bg-card p-7 shadow-xs transition-all hover:shadow-md"
            >
              <div>
                <span
                  className={cn(
                    "inline-flex size-11 items-center justify-center rounded-2xl",
                    toneClass[f.tone],
                  )}
                >
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-5 text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            </article>
          ))}
        </div>

        {/* Visual Previews with lazy-loading & explicit dimensions to avoid CLS */}
        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {FEATURE_VISUALS.map((vis) => (
            <figure
              key={vis.title}
              className="overflow-hidden rounded-3xl border bg-card p-4 shadow-xs"
            >
              <img
                src={vis.src}
                alt={vis.alt}
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="aspect-video w-full rounded-2xl border bg-muted object-cover"
              />
              <figcaption className="mt-4 px-1">
                <h3 className="font-display text-lg font-bold text-foreground">{vis.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{vis.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead eyebrow="How it works" title="Three steps from campus setup to zero waste." />
      <div className="mt-14 grid gap-8 md:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="relative rounded-3xl border bg-card p-7 shadow-xs">
            <span className="font-display text-4xl font-semibold text-primary">{s.n}</span>
            <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Outcomes() {
  return (
    <section className="bg-ink py-24 text-ink-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-saffron">
            What changes
          </p>
          <h2 className="mt-3 text-balance text-4xl font-semibold leading-tight sm:text-5xl">
            Real outcomes from the first full cycle menu.
          </h2>
        </div>
        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {OUTCOMES.map((o) => (
            <div
              key={o.k}
              className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xs"
            >
              <p className="font-display text-4xl font-semibold text-saffron sm:text-5xl">{o.v}</p>
              <p className="mt-2 text-base font-semibold text-white">{o.k}</p>
              <p className="mt-1 text-xs text-ink-foreground/75">{o.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <SectionHead
        center
        eyebrow="Pricing"
        title="Simple plans. Pays for itself in saved food."
        body="All prices exclude GST. Every plan starts with a 14-day free trial."
      />
      <div className="mt-14 grid gap-6 lg:grid-cols-3">
        {PLANS.map((p) => {
          const isCustom = p.price === "Custom";
          const planSlug = p.name.toLowerCase();

          return (
            <article
              key={p.name}
              className={cn(
                "relative flex flex-col rounded-3xl border bg-card p-8 shadow-xs",
                p.featured && "border-primary shadow-lg ring-1 ring-primary lg:-translate-y-3",
              )}
            >
              {p.featured && (
                <Badge variant="saffron" className="absolute -top-3 left-8 rounded-full px-3 py-1">
                  Most popular
                </Badge>
              )}
              <h3 className="text-2xl font-semibold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="font-display text-5xl font-semibold tabular">{p.price}</span>
                <span className="text-muted-foreground">{p.cadence}</span>
              </p>
              <ul className="mt-8 grid flex-1 gap-3 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" /> {f}
                  </li>
                ))}
              </ul>
              {isCustom ? (
                <Button asChild variant="outline" size="lg" className="mt-8 min-h-[44px] w-full">
                  <Link to="/contact">Talk to us</Link>
                </Button>
              ) : (
                <Button
                  asChild
                  variant={p.featured ? "saffron" : "outline"}
                  size="lg"
                  className="mt-8 min-h-[44px] w-full"
                >
                  <Link to="/signup" search={{ plan: planSlug }}>
                    Start free trial
                  </Link>
                </Button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  return (
    <section className="border-t bg-card py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead
            eyebrow="Campus Feedback (Placeholder Drafts)"
            title="How wardens, chefs, and accounts teams evaluate FoodFlow."
          />
          <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900">
            Placeholder copy — replace with signed campus testimonials after pilot
          </Badge>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLACEHOLDER_TESTIMONIALS.map((t) => (
            <blockquote
              key={t.author}
              className="flex flex-col justify-between rounded-3xl border bg-background p-6 shadow-xs"
            >
              <div>
                <MessageSquareQuote className="size-6 text-primary" />
                <p className="mt-4 text-sm leading-relaxed text-foreground/85">{t.quote}</p>
              </div>
              <footer className="mt-6 border-t pt-4">
                <p className="text-sm font-bold text-foreground">{t.author}</p>
                <p className="text-xs text-muted-foreground">{t.role}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="bg-secondary/50 py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <SectionHead eyebrow="FAQ" title="Questions mess managers ask us." />
        <Accordion type="single" collapsible className="rounded-2xl border bg-card px-6">
          {FAQS.map((f, i) => (
            <AccordionItem
              key={f.q}
              value={`q${i}`}
              className={i === FAQS.length - 1 ? "border-b-0" : undefined}
            >
              <AccordionTrigger className="py-5 text-left text-base font-semibold">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-base leading-relaxed text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section id="contact" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <div className="grid gap-10 rounded-[2rem] border bg-card p-6 shadow-sm sm:p-10 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl bg-teal-gradient p-8 text-primary-foreground lg:col-span-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-saffron">
              2-Week Campus Pilot
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold leading-tight sm:text-4xl">
              See your own mess on FoodFlow in 20 minutes.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-primary-foreground/85">
              Share your hostel plate count and dining schedule. We save your inquiry directly to
              Firestore and prepare a tailored walkthrough or 20–30 student pilot workspace.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="saffron" size="lg" className="min-h-[44px]">
              <Link to="/signup">
                Start Free Trial <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            <Button asChild variant="glass" size="lg" className="min-h-[44px]">
              <Link to="/overview">Open Live Demo</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <h3 className="font-display text-2xl font-bold text-foreground">
            Request a Campus Pilot or Demo
          </h3>
          <p className="mt-1 mb-5 text-xs text-muted-foreground">
            Saved directly to Firestore `contactInquiries` · Developed by Ritesh Kumar
          </p>
          <ContactInquiryForm compact />
        </div>
      </div>
    </section>
  );
}
