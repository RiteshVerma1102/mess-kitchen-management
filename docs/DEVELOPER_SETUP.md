# Developer Setup & Architecture Guide

## Tech Stack

- **Framework**: TanStack Start (`@tanstack/react-start`) + TanStack Router (`src/routes/`)
- **Server Runtime**: Nitro + `src/server.ts` custom fetch handler
- **Database & Auth**: Firebase v13 Client SDK (`src/lib/firebase.ts`, `src/lib/workspace-firestore.ts`) + REST/JWT verification on server (`src/lib/firebase-jwt.server.ts`)
- **AI Integration**: `@google/genai` server proxy (`src/lib/gemini.server.ts`) + formula fallback (`src/lib/ai-client.ts`)
- **Payments (Test Mode)**: `src/lib/payments.server.ts` with Razorpay Test Mode (`rzp_test_*`) or deterministic HMAC-SHA256 simulator and stateless `orderToken`

---

## Project Layout

- `src/routes/` — TanStack file routes (marketing pages, `/login`, `/signup`, `/overview`, `/student`, `/status`, `/settings`, etc.)
- `src/components/foodflow-app.tsx` — Multi-tenant workspace state & Firestore live listener orchestration
- `src/components/foodflow-dashboard.tsx` — Modular operational dashboard views
- `src/components/modules/lazy-modules.tsx` — Lazy-loaded Analytics, Billing UPI Checkout, Feedback, and Data Health diagnostics
- `src/lib/domain/` — Pure domain logic (FEFO recipe deductions, monthly invoice billing, QR rotating passes, forecasts, RBAC, formatting)
- `src/tests/` — Vitest unit & integration suites

---

## Backend Endpoints (`src/server.ts`)

| Endpoint | Method | Purpose | Auth |
|---|---|---|---|
| `/api/health` | `GET`, `HEAD` | Returns service status, Gemini readiness, Razorpay Test Mode status | Public |
| `/api/gemini/chat` | `POST` | Sanitized Ask FoodFlow copilot proxy | Verified Firebase ID token |
| `/api/gemini/forecast` | `POST` | AI meal demand prediction | Verified Firebase ID token |
| `/api/gemini/insights` | `POST` | Menu, waste, and feedback insights | Verified Firebase ID token |
| `/api/gemini/search` | `POST` | Search-grounded market & FSSAI insights | Verified Firebase ID token |
| `/api/gemini/transcribe` | `POST` | Audio memo transcription | Verified Firebase ID token |
| `/api/payments/create-order` | `POST` | Creates server-authorized UPI Test order + signed `orderToken` | Verified Firebase ID token + invoice auth |
| `/api/payments/verify-signature` | `POST` | Verifies HMAC signature (with stateless `orderToken` fallback) | Verified Firebase ID token |
| `/api/payments/order-status` | `GET` | Reads order status for payer or workspace staff | Verified Firebase ID token |
| `/api/payments/webhook` | `POST` | Handles Razorpay Test webhooks with idempotent dedup | `x-razorpay-signature` HMAC |

---

## Verification Commands

```bash
npm run lint        # ESLint + Firebase security rules lint + Prettier
npm run typecheck   # tsc --noEmit
npm run test        # Vitest suite (16 files)
npm run build       # Production Vite + Nitro build (forces NODE_ENV=production)
npm run start       # Runs .output/server/index.mjs
```
