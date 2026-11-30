# Collaborator Setup Guide — SmartMess FoodFlow

This guide explains how any GitHub collaborator can clone `mess-kitchen-management` and run the **complete full-stack application** (frontend, SSR routes, `/api/*` backend endpoints, Firebase Auth, Cloud Firestore, and Test-Mode UPI payments) locally with zero hidden AI Studio dependencies.

---

## Why Collaborators Previously Saw "Frontend Only"

1. **Production build under `NODE_ENV=development`**: Previously, running `npm run build` when a developer's shell had `NODE_ENV=development` embedded `jsxDEV` into Nitro SSR bundles, crashing SSR routes with HTTP 500. `vite.config.ts` now forces `NODE_ENV=production` during production builds automatically.
2. **Static `vite preview` vs Full-Stack Nitro Server**: Running plain `vite preview` does not run Nitro `/api/*` handlers (`/api/health`, `/api/gemini/*`, `/api/payments/*`). `package.json` now provides `npm run start` (`node .output/server/index.mjs`) and updates `npm run preview` to launch the full Nitro server.
3. **Firebase Emulators & Composite Indexes**: The repo now includes `firebase.json`, `.firebaserc`, and `firestore.indexes.json` so teammates can run local Firebase Emulators (`VITE_USE_FIREBASE_EMULATORS=true`) or connect to the shared project cleanly.
4. **Actionable Diagnostics**: Workspace hydration and Firestore listener errors now surface directly in the UI (`FoodFlowApp` error banner and `Settings -> Data Health`) instead of silently showing empty tables.

---

## Option A — Run Locally Against Shared Dev Firebase (Fastest)

```bash
git clone https://github.com/RiteshVerma1102/mess-kitchen-management.git
cd mess-kitchen-management
cp .env.example .env
npm install
npm run dev
```

1. Open **`http://localhost:3000`** in your browser (use `localhost`, **not** a raw `192.168.x.x` LAN IP, because `localhost` is already allowlisted in Firebase Auth Authorized Domains).
2. Verify `/api/health` returns HTTP `200` at **`http://localhost:3000/status`**.
3. Sign up with your email + verify your email address, or sign in with Google, then create a new campus workspace on `/onboarding` or accept an invite link (`/join/<code>`).
4. Inside the dashboard, open **Settings -> Data Health** and run **Run Test Read** and **Run Test Write** to confirm live Firestore access.

---

## Option B — Run Locally With Firebase Emulators (Isolated Offline Sandbox)

```bash
cp .env.example .env
# Set VITE_USE_FIREBASE_EMULATORS=true in .env
npx firebase-tools emulators:start --only auth,firestore
# In a second terminal:
npm run dev
```

In emulator mode, `src/lib/firebase.ts` automatically connects Auth to `127.0.0.1:9099` and Firestore to `127.0.0.1:8080`.

---

## Option C — Test Full-Stack Production Build Locally

```bash
npm run build
npm run start
```

Check:
- `http://localhost:3000/` (Landing)
- `http://localhost:3000/status` (Backend `/api/health` check)
- `http://localhost:3000/login` (Firebase Auth + Sample Preview)

---

## Common Issues & Fixes

- **`auth/unauthorized-domain`**: Access the app via `http://localhost:3000` (not `127.0.0.1` or a LAN IP unless added to Firebase Console -> Authentication -> Settings -> Authorized domains).
- **AI features return formula fallback**: Add a valid `GEMINI_API_KEY` in `.env` on the server and restart `npm run dev` / `npm run start`. Core forecasts and Ask FoodFlow still work offline via deterministic fallbacks.
- **Permission-denied or missing index in Firestore**: Deploy `firestore.rules` and `firestore.indexes.json` using Firebase CLI (`firebase deploy --only firestore:rules,firestore:indexes`).
