# FoodFlow Live Deployment Report

## 1. Live URLs & Project Links
- **Production Website URL**: `https://mess-kitchen-management.vercel.app`
- **Production Deployment URL**: `https://mess-kitchen-management-2rj1906uv-riteshverma1102s-projects.vercel.app`
- **Vercel Project Dashboard**: `https://vercel.com/riteshverma1102s-projects/mess-kitchen-management`
- **GitHub Repository**: `https://github.com/RiteshVerma1102/mess-kitchen-management` (Production branch: `main`, GitHub auto-deploy connected to `prj_LIH2kZZGfvYUUCh1wT4GZgPBVM1J`)

---

## 2. Deployment & Runtime Configuration
- **Framework Preset**: TanStack Start (`NITRO_PRESET=vercel` via `vercel.json`, Node.js `26.x`)
- **Upload Hygiene**: `.vercelignore` excludes `node_modules`, `.output`, `.vercel`, `.aistudio`, `.playwright-cli`, `.data`, local `.env*`, and `public/assets/aistudio`
- **Environment Variables Configured on Vercel (`Production` & `Preview`)**:
  - `APP_CURRENCY` = `INR`
  - `APP_LOCALE` = `en-IN`
  - `APP_TIMEZONE` = `Asia/Kolkata`
  - `VITE_GOOGLE_AUTH_ENABLED` = `true`
  - `FOODFLOW_PAYMENT_SECRET` = 32-byte server-side HMAC-SHA256 secret (stored as Secret)
- **Optional Keys Not Yet Added** (safe fallbacks active):
  - `GEMINI_API_KEY`: Deterministic kitchen intelligence fallback active until added as a Secret on Vercel.
  - `RAZORPAY_KEY_ID` (`rzp_test_*`) / `RAZORPAY_KEY_SECRET`: Built-in HMAC-SHA256 UPI Test Mode simulator active.

---

## 3. Firebase Configuration Notes
- **Firebase Project**: `gen-lang-client-0718668900`
- **Cloud Firestore Database ID**: `ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a`
- **Google Sign-In Domain Checklist**: In Firebase Console -> **Authentication -> Settings -> Authorized domains**, ensure `mess-kitchen-management.vercel.app` is listed so Google Sign-In works on the live domain (email/password signup and sign-in work across origins immediately).

---

## 4. Verification Summary
- **Production Build & Serverless Deploy**: Ready in `29s` (`https://mess-kitchen-management.vercel.app` aliased cleanly).
- **Backend & SSR Routes Verified**: `/api/health` (`HTTP 200`), `/`, `/status`, `/login`, `/signup`, `/about`, `/contact`, `/privacy`, `/terms`, `/overview`, `/student` (`HTTP 200`), and Firebase JWT auth enforcement on `/api/gemini/ask` & `/api/payments/create-order` (`HTTP 401` unauthenticated).
- **Browser QA (`playwright-cli`)**: Verified desktop (`1440x900`) and mobile (`390x844`) views on the live production URL with **0 console errors and 0 warnings**.
