# Firebase & Firestore Setup Reference

## Project Identifiers (`firebase-applet-config.json`)

- **Project ID**: `gen-lang-client-0718668900`
- **Named Firestore Database ID**: `ai-studio-smartmesskitchen-97c84652-339d-4845-acae-a46a0255340a`
- **Auth Domain**: `gen-lang-client-0718668900.firebaseapp.com`

---

## Security Rules & Composite Indexes

- **Rules**: `firestore.rules` enforces email verification (`email_verified == true`), multi-tenant workspace membership (`isWorkspaceMember(wsId)`), RBAC role gates, and append-only audit/waste/payment logs.
- **Indexes**: `firestore.indexes.json` defines all required composite indexes:
  - `auditLogs`: `workspaceId ASC, createdAt DESC`
  - `emailInvites`: `email ASC, status ASC`
  - `invoices`: `workspaceId ASC, monthKey ASC` and `workspaceId ASC, studentUid ASC`
  - `students`, `bookings`, `payments`, `feedback`, `complaints`, `leaveRequests`: `workspaceId ASC` + owner UID field

To deploy rules or indexes with Firebase CLI:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project gen-lang-client-0718668900
```

---

## Authorized Domains (Production & Collaborators)

In **Firebase Console -> Authentication -> Settings -> Authorized domains**:
- `localhost` is allowlisted for local development (`http://localhost:3000`).
- Every live deployment domain (such as `<project>.vercel.app` or a custom campus domain) must be listed in Authorized Domains for Google Popup/Redirect sign-in to succeed.

---

## Local Emulator Workflow

1. Start Firebase Auth (`:9099`) and Firestore (`:8080`) emulators:
   ```bash
   npx firebase-tools emulators:start --only auth,firestore
   ```
2. Set `VITE_USE_FIREBASE_EMULATORS=true` in `.env`.
3. Start the app with `npm run dev`.
