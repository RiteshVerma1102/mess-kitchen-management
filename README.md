# FoodFlow — React + JavaScript (complete full-stack project)

This is one reorganized application, not a frontend-only export. The existing TanStack Start, Vite, React, Nitro and Firebase architecture is retained.

## Source folders

- `src/React/App.jsx`: actual root UI (providers, routed pages and offline indicator).
- `src/React/`: React pages, components, hooks, UI features, router.
- `src/JavaScript/`: JavaScript utilities, Firebase client, forecasting, data and application logic.
- `src/Backend/`: server entry, middleware, Gemini, Firebase JWT verification and payment APIs.
- `src/CSS/`: original styling.
- `src/Tests/`: migrated test code.
- `src/router.jsx`, `src/server.js`, `src/start.js`: small framework entry adapters.
- `public/`, Firebase configuration/rules, Vercel configuration, package lock and original documentation are retained.
- `SOURCE-MAP.json`: original-to-reorganized file mapping.
- `Original-Source.zip`: exact original archive, including removed TypeScript type declarations. It is a backup only, not a second runnable folder.

## Run locally

Install Node.js 22.12+ (or a compatible version for the locked dependencies). Open this folder in VS Code, then run:

```bash
npm ci
npm run dev
```

Open http://localhost:3000. The original full-stack server serves both the UI and API endpoints. Use `.env.example` and the Firebase setup documentation to configure required external services. Never put server credentials in client code.

To test/build: `npm test`, `npm run build`. The original deployment configuration is retained.

## Verification and limitations

- All 228 original files are mapped to the reorganized project; the exact archive is also preserved.
- 170 JS/JSX source files parsed successfully; 416 runtime local module references and their named/default imports checked; no unresolved references or detected frontend-to-Backend local import paths.
- All original source tests are retained as JS/JSX. They were not executed: npm registry DNS failed (`EAI_AGAIN`), so dependencies could not be installed and live build/browser behavior is unverified.
- TypeScript-only declarations were erased in the JS conversion; original types remain in the backup. `vite.config.ts` and `vitest.config.ts` remain build-tool configs. The existing `typecheck` script now checks configuration rather than full JS type correctness (`checkJs: false`). Historical reports/docs may refer to pre-conversion filenames; consult SOURCE-MAP.json.
- External Firebase, AI and payment operations still require their original service configuration. React components may still contain UI event handling and hooks; this is separation by source file responsibility, not an extraction of every JavaScript expression from JSX.

---

## Original project documentation

# SmartMess FoodFlow

> **Operating System for Indian University Messes, Hostels, and Institutional Dining Kitchens.**
> Plan Menu &rarr; Forecast Demand &rarr; Procure Real Stock &rarr; Cook to Station Kanban &rarr; Instant QR Attendance &rarr; Eliminate Food Waste.

---

## 1. System Architecture

- **Full-Stack Runtime**: TanStack Start + React 19 + Nitro server (`src/Backend/server.js`) serving both SSR/SPA routes and `/api/*` backend endpoints (`/api/health`, `/api/gemini/*`, `/api/payments/*`)
- **UI & Styling**: Strict TypeScript + Tailwind CSS v4 + Radix UI + Lucide + Recharts + Three.js (`kitchen-3d`)
- **Authentication & Database**: Firebase Authentication (Google OAuth + Email/Password + Email Verification + Password Reset) and Cloud Firestore (`ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a`) with multi-tenant `workspaces/{workspaceId}` security rules (`firestore.rules`) and composite indexes (`firestore.indexes.json`)
- **Payments (Test Mode Only)**: Server-authoritative `/api/payments/*` (`create-order`, `verify-signature`, `order-status`, `webhook`) with HMAC-SHA256 stateless `orderToken` support for multi-instance serverless deployments
- **AI & Weather (Free Tier Only)**:
  - Server-side `/api/gemini/*` endpoints calling Gemini (`gemini-4-hydrogen`, `gemini-3.1-flash-lite`) with `GEMINI_API_KEY` kept strictly on the server
  - Automatic deterministic formula-based fallbacks when quota is exceeded or `GEMINI_API_KEY` is unset
  - Keyless Open-Meteo weather integration for tomorrow's meal turnout adjustments

---

## 2. Roles & Permissions

- **Admin**: Full workspace, team invites, billing, purchasing, kitchen, and audit access
- **Kitchen Head**: Menus, recipes, kitchen prep, waste logs, attendance, feedback, and forecasts
- **Store Keeper**: Inventory stock, FEFO expiry alerts, vendors, purchase orders, and stock movements
- **Accountant**: Monthly student billing, rebates, payments ledger, PO cost reviews, and financial reports
- **Hostel Warden (`warden`)**: Student roster, dining attendance, feedback moderation, complaints, and leave approvals
- **Student**: View menus, skip meals before IST cut-off, display rotating QR pass, request leave, and view/pay own bill

---

## 3. Environment Variables

Copy `.env.example` to `.env` for local overrides (optional for core Firebase client features because `firebase-applet-config.json` is committed in the repo):

```bash
APP_CURRENCY=INR
APP_LOCALE=en-IN
APP_TIMEZONE=Asia/Kolkata
GEMINI_API_KEY=
VITE_GOOGLE_AUTH_ENABLED=true
VITE_USE_FIREBASE_EMULATORS=false
# Razorpay Test Mode Only (keys must start with rzp_test_)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
FOODFLOW_PAYMENT_SECRET=
```

---

## 4. Collaborator Quickstart & Full-Stack Commands

```bash
npm install
npm run dev          # Full-stack dev server (UI + SSR + /api/*) on http://localhost:3000
```

> **Important for Teammates**: Always open `http://localhost:3000` (not a raw LAN IP or `vite preview` SPA-only mode). To test a production build locally with full `/api/*` backend routes:

```bash
npm run build
npm run start        # Serves full Nitro server (.output/server/index.mjs)
```

Verification & quality gates:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

See [COLLABORATOR_SETUP.md](./COLLABORATOR_SETUP.md), [docs/DEVELOPER_SETUP.md](./docs/DEVELOPER_SETUP.md), [docs/FIREBASE_SETUP.md](./docs/FIREBASE_SETUP.md), and [docs/PRODUCTION_RUNBOOK.md](./docs/PRODUCTION_RUNBOOK.md) for full setup and deployment guidance.
