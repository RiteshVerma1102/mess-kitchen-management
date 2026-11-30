import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { FirebaseProvider } from "../components/firebase-provider";
import { PublicSiteShell } from "../components/public-site-shell";
import { ThemeProvider } from "../lib/theme";
import { OfflineIndicator } from "../components/pwa-controls";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <PublicSiteShell>
      <div className="mx-auto flex min-h-[68vh] max-w-2xl items-center justify-center px-4 py-16">
        <div className="w-full rounded-[28px] border border-border bg-card p-8 text-center shadow-sm sm:p-12">
          <p className="text-xs font-extrabold tracking-widest text-primary uppercase">
            Error 404 · Page Not Found
          </p>
          <h1 className="font-display mt-3 text-6xl font-bold text-foreground">404</h1>
          <h2 className="mt-3 text-xl font-bold text-foreground">
            We couldn&apos;t find that FoodFlow page
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            The link may be outdated or mistyped. Jump back to the homepage, open the Help Center,
            or sign in to your campus mess workspace.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Back to Home
            </Link>
            <Link
              to="/help"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Help Center
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </PublicSiteShell>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error("[FoodFlow Error]", error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover",
      },
      { name: "theme-color", content: "#0b5d55" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "FoodFlow" },
      { title: "FoodFlow — Mess & canteen management" },
      {
        name: "description",
        content: "FoodFlow runs mess kitchens for Indian colleges, hostels, schools and canteens.",
      },
      { name: "author", content: "FoodFlow" },
      { property: "og:title", content: "FoodFlow — Mess & canteen management" },
      {
        property: "og:description",
        content: "FoodFlow runs mess kitchens for Indian colleges, hostels, schools and canteens.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=Manrope:wght@400..800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/brand/foodflow-mark.svg", type: "image/svg+xml" },
      { rel: "alternate icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("foodflow_theme");var isDark=t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(isDark){document.documentElement.classList.add("dark");}}catch(e){}})();`,
          }}
        />
        <HeadContent />
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker" in navigator&&window.location.protocol==="https:"){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(function(reg){if(reg&&typeof reg.update==="function"){reg.update().catch(function(){});}}).catch(function(e){console.warn("[SW] Registration failed:",e);});});}`,
          }}
        />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <FirebaseProvider>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <OfflineIndicator />
        </FirebaseProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
