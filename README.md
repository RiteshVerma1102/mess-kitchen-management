# SmartMess FoodFlow

> **Operating System for Indian University Messes, Hostels, and Institutional Dining Kitchens.**
> Plan Menu &rarr; Forecast Demand &rarr; Procure Real Stock &rarr; Cook to Station Kanban &rarr; Instant QR Attendance &rarr; Eliminate Food Waste.

---

## 1. System Architecture

- **Full-Stack Runtime**: TanStack Start + React 19 + Nitro server (`src/server.ts`) serving both SSR/SPA routes and `/api/*` backend endpoints (`/api/health`, `/api/gemini/*`, `/api/payments/*`)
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
