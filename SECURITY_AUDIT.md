# Security Audit — SmartMess FoodFlow

**Date:** November 30, 2026  
**Scope:** Full-stack server entry (`src/server.ts`), Firebase JWT verification (`src/lib/firebase-jwt.server.ts`), Gemini server proxy (`src/lib/gemini.server.ts`), UPI Test-Mode payment routes (`src/lib/payments.server.ts`), and Cloud Firestore security rules (`firestore.rules`).

---

## 1. Verified Security Safeguards

1. **API Keys & Secrets Boundary**:
   - `GEMINI_API_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `FOODFLOW_PAYMENT_SECRET` are read strictly on the server via `process.env` and never prefixed with `VITE_`.
   - `firebase-applet-config.json` contains only public Firebase Web App identifiers and client API key, protected by Firestore Security Rules and Firebase Auth.
   - `public/assets/aistudio/` is excluded in `.gitignore`.
2. **Server-Side Authentication & Authorization**:
   - All `/api/gemini/*` and `/api/payments/*` routes require a valid Firebase ID token verified against Google's RS256 public X.509 certificates (`verifyFirebaseIdTokenFromRequest`), enforcing `email_verified === true`, `aud`, `iss`, `exp`, `iat`, and `auth_time`.
   - `/api/payments/create-order` fetches the authoritative invoice from Firestore REST using the caller's Bearer token (`fetchAuthorizedFirestoreInvoice`), enforcing `firestore.rules` ownership and preventing client-side amount tampering.
3. **Multi-Tenant Firestore Isolation (`firestore.rules`)**:
   - Default-deny catch-all at root, `email_verified == true` requirement, `isWorkspaceMember(wsId)` gate on all tenant subcollections, strict student UID filtering, and append-only guarantees on `auditLogs`, `donationLogs`, `payments`, `wasteLogs`, `attendance`, and `serviceActuals`.
   - Verified with `@firebase/eslint-plugin-security-rules` and `src/lib/domain/firestore-rules.test.ts`.
4. **Payment Hardening**:
   - Raw card fields (`cardNumber`, `cvv`, `expiry`, `pin`) are rejected with HTTP `400`.
   - Live Razorpay keys (`rzp_live_*`) are explicitly blocked in Test Mode.
   - `verifyPaymentOrderToken` uses `crypto.timingSafeEqual` over HMAC-SHA256 signatures, and `webhook` verifies `x-razorpay-signature` with replay deduplication.
5. **Transport & HTTP Headers**:
   - Every response from `src/server.ts` attaches `x-content-type-options: nosniff` and `referrer-policy: strict-origin-when-cross-origin`; API responses enforce `cache-control: no-store`.
   - Rate limiting (30 req/min per IP and per UID) protects `/api/gemini/*` and `/api/payments/*`.

---

## 2. Operational Recommendations

- Enable Firebase App Check (reCAPTCHA Enterprise) before high-traffic campus rollout.
- Add the live `.vercel.app` and custom production domain to Firebase Console -> Authentication -> Settings -> Authorized domains.
- Keep `FOODFLOW_PAYMENT_SECRET` configured in Vercel Production & Preview environment variables.
