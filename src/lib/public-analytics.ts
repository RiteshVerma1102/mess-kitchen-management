export type ConsentChoice = "accepted" | "essential" | null;

export interface AnalyticsAggregateSummary {
  totalPageViews: number;
  lastPath: string | null;
  events: Record<string, number>;
}

const CONSENT_KEY = "foodflow_consent_v1";
const ANALYTICS_KEY = "foodflow_analytics_events_v1";

export function getConsentChoice(): ConsentChoice {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(CONSENT_KEY);
    return val === "accepted" || val === "essential" ? val : null;
  } catch {
    return null;
  }
}

export function setConsentChoice(choice: Exclude<ConsentChoice, null>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // ignore storage errors
  }
}

export function trackNonPiiEvent(eventName: string, path?: string): void {
  if (typeof window === "undefined") return;
  if (getConsentChoice() !== "accepted") return;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const parsed: AnalyticsAggregateSummary = raw
      ? (JSON.parse(raw) as AnalyticsAggregateSummary)
      : { totalPageViews: 0, lastPath: null, events: {} };
    const safeName = eventName.replace(/[^a-zA-Z0-9_:-]/g, "_").slice(0, 64);
    parsed.events[safeName] = (parsed.events[safeName] ?? 0) + 1;
    if (safeName === "page_view") {
      parsed.totalPageViews += 1;
      parsed.lastPath = path ? (path.split("?")[0] ?? "/") : window.location.pathname;
    }
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
}

export function readNonPiiAnalyticsSummary(): AnalyticsAggregateSummary {
  if (typeof window === "undefined") {
    return { totalPageViews: 0, lastPath: null, events: {} };
  }
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    return raw
      ? (JSON.parse(raw) as AnalyticsAggregateSummary)
      : { totalPageViews: 0, lastPath: null, events: {} };
  } catch {
    return { totalPageViews: 0, lastPath: null, events: {} };
  }
}
