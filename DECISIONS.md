# Architecture Decisions Log — SmartMess FoodFlow

1. **Force `NODE_ENV=production` inside `vite.config.ts` during non-dev builds**  
   *Reason*: Teammates running `npm run build` in shells with `NODE_ENV=development` previously generated SSR chunks referencing `jsxDEV`, crashing Nitro SSR with HTTP 500. Normalizing inside `vite.config.ts` fixes builds cross-platform (Linux, macOS, Windows) without requiring manual shell flags.

2. **Route `npm run preview` and `npm run start` through Nitro (`node .output/server/index.mjs`)**  
   *Reason*: `vite preview` does not host Nitro `/api/*` handlers. Serving `.output/server/index.mjs` ensures collaborators testing production builds locally get full `/api/health`, `/api/gemini/*`, `/api/payments/*`, and SSR support.

3. **Add `orderToken` HMAC fallback alongside `/tmp` disk persistence in `src/lib/payments.server.ts`**  
   *Reason*: Vercel Serverless Functions may dispatch `create-order` and `verify-signature` to different ephemeral instances. Signing an `orderToken` with `FOODFLOW_PAYMENT_SECRET` / `RAZORPAY_KEY_SECRET` allows stateless cross-instance verification without dropping disk-based idempotency checks.

4. **Keep both `package-lock.json` and `bun.lock` synchronized**  
   *Reason*: Collaborators commonly run `npm install` / `npm ci`, while `.github/workflows/ci.yml` executes `bun install --frozen-lockfile`. Keeping both lockfiles in sync prevents CI breakages and collaborator drift.

5. **Commit `firebase.json`, `.firebaserc`, and `firestore.indexes.json` plus explicit UI error surfacing**  
   *Reason*: Prevents silent empty dashboards when compound Firestore queries lack indexes or when domain/network/rules block hydration, and unlocks local Firebase Emulator workflows for teammates.
