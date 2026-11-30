import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  inMemoryPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type { MealSlot } from "./domain/mess-ops";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;
let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;
let lastSuccessfulWriteIso: string | null = null;
let lastAppliedRememberBrowser: boolean | null = null;
const ensureProfileLocks = new Map<string, Promise<void>>();

function shouldUseFirebaseEmulators(): boolean {
  if (typeof window === "undefined") return false;
  return import.meta.env?.["VITE_USE_FIREBASE_EMULATORS"] === "true";
}

export function recordLastWriteSuccess(): string {
  lastSuccessfulWriteIso = new Date().toISOString();
  return lastSuccessfulWriteIso;
}

export function getLastSuccessfulWriteIso(): string | null {
  return lastSuccessfulWriteIso;
}

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getFirebaseDb(): Firestore {
  if (!cachedDb) {
    const app = getFirebaseApp();
    if (typeof window !== "undefined") {
      try {
        cachedDb = initializeFirestore(
          app,
          {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          },
          firebaseConfig.firestoreDatabaseId,
        );
      } catch {
        cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
      }
    } else {
      cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
    if (shouldUseFirebaseEmulators() && !firestoreEmulatorConnected) {
      firestoreEmulatorConnected = true;
      try {
        connectFirestoreEmulator(cachedDb, "127.0.0.1", 8080);
      } catch {
        // already connected during HMR
      }
    }
  }
  return cachedDb;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
    if (shouldUseFirebaseEmulators() && !authEmulatorConnected) {
      authEmulatorConnected = true;
      try {
        connectAuthEmulator(cachedAuth, "http://127.0.0.1:9099", { disableWarnings: true });
      } catch {
        // already connected during HMR
      }
    }
  }
  return cachedAuth;
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const message = error instanceof Error ? error.message : String(error ?? "");
  const host = typeof window !== "undefined" ? window.location.hostname : "this domain";

  if (code === "auth/unauthorized-domain" || message.includes("auth/unauthorized-domain")) {
    return `Domain "${host}" is not authorized for Firebase sign-in. In Firebase Console -> Authentication -> Settings -> Authorized domains, add "${host}".`;
  }
  if (code === "auth/operation-not-allowed" || message.includes("operation-not-allowed")) {
    return "This sign-in method is not enabled yet. In Firebase Console -> Authentication -> Sign-in method, enable Email/Password and Google.";
  }
  if (code === "auth/popup-blocked" || code === "auth/redirecting-to-google") {
    return "Popup was blocked by the browser. Redirecting to Google sign-in...";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Google sign-in popup was closed before completing.";
  }
  if (code === "auth/cancelled-popup-request") {
    return "Google sign-in popup was interrupted by another sign-in attempt. Please try again.";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "An account already exists with this email using a different sign-in method. Sign in with your existing method first.";
  }
  if (code === "auth/user-disabled") {
    return "This account has been disabled. Contact your FoodFlow workspace administrator.";
  }
  if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") {
    return "This verification or password reset link is invalid or has expired. Request a new link and try again.";
  }
  if (code === "auth/unauthorized-continue-uri") {
    return `The redirect URL domain "${host}" is not allowlisted in Firebase Authorized Domains.`;
  }
  if (code === "auth/requires-recent-login") {
    return "For security, please sign out and sign in again before completing this action.";
  }
  if (code === "auth/user-not-found") {
    return "No account was found with that email address.";
  }
  if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
    return "Incorrect email or password. Check your credentials or use Forgot password.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account already exists with this email. Please sign in instead.";
  }
  if (code === "auth/weak-password") {
    return "Password is too weak. Use at least 8 characters.";
  }
  if (code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many requests from this device. Please wait a few minutes and try again.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error while contacting Firebase Authentication. Check your connection.";
  }
  return message || "Authentication failed. Please try again.";
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error("Firestore Error:", serialized);
  throw new Error(serialized);
}

export interface FirestoreConnectionStatus {
  connected: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export async function testFirestoreConnectionDetailed(): Promise<FirestoreConnectionStatus> {
  if (typeof window === "undefined") return { connected: false, errorCode: "ssr" };
  try {
    await getDocFromServer(doc(getFirebaseDb(), "test", "connection"));
    return { connected: true };
  } catch (error) {
    const errorCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : undefined;
    const errorMessage = error instanceof Error ? error.message : String(error ?? "");
    if (errorMessage.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
    return {
      connected: false,
      ...(errorCode ? { errorCode } : {}),
      ...(errorMessage ? { errorMessage } : {}),
    };
  }
}

export async function testFirestoreConnection(): Promise<boolean> {
  const status = await testFirestoreConnectionDetailed();
  return status.connected;
}

const REDIRECT_PENDING_KEY = "foodflow_google_redirect_pending";

function markGoogleRedirectPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(REDIRECT_PENDING_KEY, "1");
  } catch {
    // Ignore storage errors in restricted private browsing modes
  }
}

function clearGoogleRedirectPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasPendingGoogleRedirect(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname === "/auth/callback") return true;
  const search = window.location.search || "";
  if (/(?:[?&])(state|code|firebaseError)=/.test(search)) {
    return true;
  }
  try {
    return window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === "1";
  } catch {
    return true;
  }
}

export async function applyAuthPersistence(rememberBrowser: boolean): Promise<void> {
  if (typeof window === "undefined") return;
  if (lastAppliedRememberBrowser === rememberBrowser) return;
  const auth = getFirebaseAuth();
  const candidates = rememberBrowser
    ? [browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]
    : [browserSessionPersistence, inMemoryPersistence];
  let lastErr: unknown;
  for (const persistence of candidates) {
    try {
      await setPersistence(auth, persistence);
      lastAppliedRememberBrowser = rememberBrowser;
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function signInWithGooglePopup(rememberBrowser = true): Promise<User> {
  const auth = getFirebaseAuth();
  // Keep signInWithPopup synchronous inside the click gesture when using default local persistence
  // or when persistence was already applied on toggle, so browsers do not block the popup.
  if (
    lastAppliedRememberBrowser !== rememberBrowser &&
    !(rememberBrowser && lastAppliedRememberBrowser === null)
  ) {
    await applyAuthPersistence(rememberBrowser);
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      markGoogleRedirectPending();
      try {
        await signInWithRedirect(auth, provider);
      } catch (redirectError) {
        clearGoogleRedirectPending();
        throw redirectError;
      }
      const redirectErr = new Error("Redirecting to Google sign-in...") as Error & {
        code?: string;
      };
      redirectErr.code = "auth/redirecting-to-google";
      throw redirectErr;
    }
    throw error;
  }
}

export async function consumeGoogleRedirectResultDetailed(): Promise<{
  user: User | null;
  error: unknown | null;
}> {
  if (typeof window === "undefined") return { user: null, error: null };
  try {
    const result = await getRedirectResult(getFirebaseAuth());
    return { user: result?.user ?? null, error: null };
  } catch (error) {
    console.warn("[auth] getRedirectResult:", formatFirebaseAuthError(error));
    return { user: null, error };
  } finally {
    clearGoogleRedirectPending();
  }
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  const { user } = await consumeGoogleRedirectResultDetailed();
  return user;
}

export async function signUpWithEmailPassword(params: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  const auth = getFirebaseAuth();
  await applyAuthPersistence(true);
  const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
  if (params.name.trim()) {
    await updateProfile(cred.user, { displayName: params.name.trim() });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithEmailPassword(params: {
  email: string;
  password: string;
  rememberBrowser: boolean;
}): Promise<User> {
  const auth = getFirebaseAuth();
  await applyAuthPersistence(params.rememberBrowser);
  const cred = await signInWithEmailAndPassword(auth, params.email, params.password);
  return cred.user;
}

export async function resendVerificationForCurrentUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth.currentUser) {
    throw new Error("Please sign in first to resend your verification email.");
  }
  await sendEmailVerification(auth.currentUser);
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function verifyAndConfirmPasswordReset(
  oobCode: string,
  newPassword: string,
): Promise<void> {
  const auth = getFirebaseAuth();
  await verifyPasswordResetCode(auth, oobCode);
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(getFirebaseAuth());
}

function sanitizeId(raw: string, fallback = "doc"): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 96);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const existingTask = ensureProfileLocks.get(user.uid);
  if (existingTask) return existingTask;

  const task = (async () => {
    const db = getFirebaseDb();
    const profileRef = doc(db, "users", user.uid);
    const displayName = (
      user.displayName?.trim() ||
      user.email?.split("@")[0] ||
      "Mess Member"
    ).slice(0, 120);
    const email = (user.email || "member@foodflow.in").trim().toLowerCase().slice(0, 160);
    const photo = (user.photoURL || "").slice(0, 500);

    try {
      let existing;
      try {
        existing = await getDocFromServer(profileRef);
      } catch {
        existing = await getDoc(profileRef);
      }
      if (!existing.exists()) {
        try {
          await setDoc(profileRef, {
            uid: user.uid,
            name: displayName,
            email,
            photo,
            defaultWorkspaceId: null,
            language: "en",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          recordLastWriteSuccess();
        } catch (writeError) {
          // If another tab created the profile concurrently, verify on server before failing.
          const verify = await getDocFromServer(profileRef).catch(() => null);
          if (!verify?.exists()) {
            throw writeError;
          }
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  })();

  ensureProfileLocks.set(user.uid, task);
  try {
    await task;
  } finally {
    ensureProfileLocks.delete(user.uid);
  }
}

export interface MealSkipDoc {
  id: string;
  userId: string;
  studentCode: string;
  serviceDate: string;
  mealType: MealSlot;
  status: "booked" | "skipped" | "locked";
  guestCount: number;
  note?: string;
}

export async function upsertMealSkipRecord(params: {
  userId: string;
  studentCode: string;
  serviceDate: string;
  mealType: MealSlot;
  status: "booked" | "skipped";
  guestCount: number;
  note?: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const docId = sanitizeId(`${params.userId}_${params.serviceDate}_${params.mealType}`);
  const path = `meal_skips/${docId}`;
  const ref = doc(db, "meal_skips", docId);
  const safeStudentCode = sanitizeId(params.studentCode, "STU001").slice(0, 32);
  const safeGuestCount = Math.max(0, Math.min(5, Math.round(params.guestCount)));
  const cleanNote = params.note?.trim().slice(0, 240);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: params.userId,
        studentCode: safeStudentCode,
        serviceDate: params.serviceDate,
        mealType: params.mealType,
        status: params.status,
        guestCount: safeGuestCount,
        ...(cleanNote ? { note: cleanNote } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: params.status,
        guestCount: safeGuestCount,
        ...(cleanNote !== undefined ? { note: cleanNote } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    recordLastWriteSuccess();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitMealFeedbackRecord(params: {
  userId: string;
  mealType: MealSlot;
  serviceDate: string;
  rating: number;
  category: "taste" | "hygiene" | "portion" | "timing" | "other";
  comment: string;
}): Promise<void> {
  const db = getFirebaseDb();
  const docId = sanitizeId(
    `${params.userId}_${params.serviceDate}_${params.mealType}_${Date.now()}`,
  );
  const path = `meal_feedback/${docId}`;
  try {
    await setDoc(doc(db, "meal_feedback", docId), {
      userId: params.userId,
      mealType: params.mealType,
      serviceDate: params.serviceDate,
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      category: params.category,
      comment: params.comment.trim().slice(0, 500),
      status: "open",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    recordLastWriteSuccess();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface VoiceLogDoc {
  id: string;
  userId: string;
  category: "waste" | "inventory" | "feedback" | "general";
  transcript: string;
  summary?: string;
}

export async function saveVoiceLogRecord(params: {
  userId: string;
  category: "waste" | "inventory" | "feedback" | "general";
  transcript: string;
  summary?: string;
}): Promise<string> {
  const db = getFirebaseDb();
  const docId = sanitizeId(`${params.userId}_voice_${Date.now()}`);
  const path = `voice_logs/${docId}`;
  const transcript = params.transcript.trim().slice(0, 1500) || "Audio memo recorded";
  const summary = params.summary?.trim().slice(0, 400);

  try {
    await setDoc(doc(db, "voice_logs", docId), {
      userId: params.userId,
      category: params.category,
      transcript,
      ...(summary ? { summary } : {}),
      createdAt: serverTimestamp(),
    });
    recordLastWriteSuccess();
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToMyMealSkips(
  userId: string,
  onData: (rows: MealSkipDoc[]) => void,
): Unsubscribe {
  const q = query(collection(getFirebaseDb(), "meal_skips"), where("userId", "==", userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: MealSkipDoc[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<MealSkipDoc, "id">;
        return { id: d.id, ...raw };
      });
      onData(rows);
    },
    (error) => {
      console.warn("Meal skips listener warning:", error.message);
    },
  );
}

export function subscribeToMyVoiceLogs(
  userId: string,
  onData: (rows: VoiceLogDoc[]) => void,
): Unsubscribe {
  const q = query(collection(getFirebaseDb(), "voice_logs"), where("userId", "==", userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: VoiceLogDoc[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<VoiceLogDoc, "id">;
        return { id: d.id, ...raw };
      });
      onData(rows);
    },
    (error) => {
      console.warn("Voice logs listener warning:", error.message);
    },
  );
}
