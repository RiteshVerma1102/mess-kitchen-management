# SmartMess FoodFlow — Production Operations Runbook

> **Scope**: Multi-tenant campus hostel mess platform on Firebase Auth, Cloud Firestore (`ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a`), TanStack Start / Vite, and Razorpay UPI Checkout.

---

## 1. Firestore Backups & Disaster Recovery

1. **Automated Daily Export Schedule (Cloud Scheduler + GCS)**:
   - Configure a regional Cloud Storage bucket (e.g. `gs://foodflow-firestore-backups-in`) in `asia-south1` (Mumbai) with 30-day retention lock and Object Versioning enabled.
   - Run daily exports for database `ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a`:
     ```bash
     gcloud firestore exports gs://foodflow-firestore-backups-in/$(date +%F) \
       --database="ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a" \
       --project="gen-lang-client-0718668900"
     ```
   - Enable Point-in-Time Recovery (PITR) on the Firestore database for 7-day minute-level restore granularity.

2. **Pre-Migration / Pre-Release Snapshot**:
   - Before deploying breaking schema or `firestore.rules` changes, run a manual export and verify completion in GCP Operations Logging.

3. **Workspace-Level Export**:
   - Workspace Admins can download an instant JSON backup of their tenant collections from **Settings -> Full Workspace Backup (`Export All Data (.json)`)**.

---

## 2. Rollback Procedure (App & Security Rules)

1. **Firestore Rules Rollback**:
   - Open Firebase Console -> Firestore -> Rules -> Version History (or check out the previous commit of `firestore.rules` in Git).
   - Select the last known-good revision and deploy immediately.
   - Re-run `npx vitest run src/lib/domain/firestore-rules.test.ts` before re-deploying any forward fix.

2. **Application Rollback**:
   - Redeploy the previous container / Nitro build artifact without database schema downtime because new optional fields (`donationLogs`, `mealSlots`, `gatewayStatus`, etc.) are backward-compatible.
   - If a client cache issue occurs after deploy, purge CDN edge cache and notify users to reload.

---

## 3. Razorpay UPI Live Onboarding Checklist (Moving from Test Mode)

> Currently, `src/lib/payments.server.ts` strictly enforces **Test Mode (`rzp_test_*` only)** and rejects live `rzp_live_*` keys to prevent accidental real charges before compliance sign-off.

Before enabling live UPI collections:
1. **Merchant KYC & Settlement Bank Account**:
   - Complete Razorpay business KYC with campus trust / society / institution PAN, GSTIN (if applicable), and mess bank account details.
   - Confirm merchant fee schedule (UPI MDR vs standard PG rates) on the Razorpay dashboard before enabling live checkout.
2. **Switch Keys Server-Side Only**:
   - Store `RAZORPAY_KEY_ID` (`rzp_live_*`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in server environment secrets (never prefix with `VITE_`).
   - Update `getRazorpayTestConfig()` in `src/lib/payments.server.ts` only after explicit owner sign-off to allow `rzp_live_*` in production.
3. **Authoritative Webhook Endpoint**:
   - Register `https://<your-domain>/api/payments/webhook` in Razorpay Dashboard -> Webhooks.
   - Subscribe to `payment.captured`, `order.paid`, and `payment.failed`.
   - Verify HMAC-SHA256 `x-razorpay-signature` on raw request body (already implemented) and persist webhook updates via Firebase Admin SDK so student invoices transition `unpaid -> paid` even if the student closes their browser mid-UPI app switch.
4. **Card Data Prohibition**:
   - Maintain UPI-first checkout; never collect or persist raw card PAN, CVV, or expiry numbers anywhere in logs, React state, or Firestore.

---

## 4. Firebase Console & Auth Hardening Checklist

1. **Authorized Domains**:
   - In Firebase Console -> Authentication -> Settings -> Authorized domains, add your production domain (e.g. `foodflow.campus.in`) and remove unused staging preview domains.
2. **Email Templates & Deliverability**:
   - Configure custom SMTP / SPF / DKIM records for Firebase email verification and password reset links so `@campus.edu.in` mail servers do not spam-filter verification links.
3. **App Check & Quota Alerts**:
   - Enable Firebase App Check (reCAPTCHA Enterprise) for Web to throttle automated abuse against Firestore and Auth.
   - Set GCP billing budget alerts at 50%, 80%, and 100% of monthly forecast.
4. **Gemini Server Proxy & Stateless UPI Token Secret**:
   - Ensure `GEMINI_API_KEY` is only configured server-side (`process.env.GEMINI_API_KEY`) and never exposed as a `VITE_` variable.
   - Set `FOODFLOW_PAYMENT_SECRET` (random 32-byte hex string) in Vercel / server environment variables so stateless `orderToken` signatures verify seamlessly across cold-started serverless function instances.

---

## 5. Pre-Deploy Verification Gate

Run all of the following cleanly before every release:
```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run start
```
