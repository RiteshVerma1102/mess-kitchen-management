import { beforeEach, describe, expect, it, vi } from "vitest";
const mockAuth = { currentUser: null };
const mockDb = {};
const signInWithPopupMock = vi.fn();
const signInWithRedirectMock = vi.fn();
const getRedirectResultMock = vi.fn();
const setPersistenceMock = vi.fn();
const getDocFromServerMock = vi.fn();
const getDocMock = vi.fn();
const setDocMock = vi.fn();
vi.mock("firebase/app", () => ({
    getApps: () => [{}],
    getApp: () => ({}),
    initializeApp: () => ({}),
}));
vi.mock("firebase/auth", () => ({
    browserLocalPersistence: { type: "LOCAL" },
    browserSessionPersistence: { type: "SESSION" },
    inMemoryPersistence: { type: "NONE" },
    confirmPasswordReset: vi.fn(),
    connectAuthEmulator: vi.fn(),
    createUserWithEmailAndPassword: vi.fn(),
    getAuth: () => mockAuth,
    getRedirectResult: (...args) => getRedirectResultMock(...args),
    GoogleAuthProvider: class {
        setCustomParameters = vi.fn();
    },
    sendEmailVerification: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
    setPersistence: (...args) => setPersistenceMock(...args),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: (...args) => signInWithPopupMock(...args),
    signInWithRedirect: (...args) => signInWithRedirectMock(...args),
    signOut: vi.fn(),
    updateProfile: vi.fn(),
    verifyPasswordResetCode: vi.fn(),
}));
vi.mock("firebase/firestore", () => ({
    collection: vi.fn(),
    connectFirestoreEmulator: vi.fn(),
    doc: (_db, ...segments) => ({ path: segments.join("/") }),
    getDoc: (...args) => getDocMock(...args),
    getDocFromServer: (...args) => getDocFromServerMock(...args),
    getFirestore: () => mockDb,
    initializeFirestore: () => mockDb,
    onSnapshot: vi.fn(),
    persistentLocalCache: vi.fn(),
    persistentMultipleTabManager: vi.fn(),
    query: vi.fn(),
    serverTimestamp: () => "SERVER_TS",
    setDoc: (...args) => setDocMock(...args),
    updateDoc: vi.fn(),
    where: vi.fn(),
}));
describe("FoodFlow Firebase Auth Handlers & Concurrency", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });
    it("invokes signInWithPopup synchronously for default persistence without awaiting setPersistence first", async () => {
        const fakeUser = { uid: "u-google-1", email: "user@campus.edu", emailVerified: true };
        signInWithPopupMock.mockResolvedValueOnce({ user: fakeUser });
        const { signInWithGooglePopup } = await import("../JavaScript/lib/firebase.js");
        const result = await signInWithGooglePopup(true);
        expect(result.uid).toBe("u-google-1");
        expect(setPersistenceMock).not.toHaveBeenCalled();
        expect(signInWithPopupMock).toHaveBeenCalledTimes(1);
    });
    it("tags popup-blocked redirect fallbacks with auth/redirecting-to-google", async () => {
        signInWithPopupMock.mockRejectedValueOnce({ code: "auth/popup-blocked" });
        signInWithRedirectMock.mockResolvedValueOnce(undefined);
        const { signInWithGooglePopup } = await import("../JavaScript/lib/firebase.js");
        await expect(signInWithGooglePopup(true)).rejects.toMatchObject({
            code: "auth/redirecting-to-google",
        });
        expect(signInWithRedirectMock).toHaveBeenCalledTimes(1);
    });
    it("surfaces redirect errors via consumeGoogleRedirectResultDetailed", async () => {
        getRedirectResultMock.mockRejectedValueOnce({ code: "auth/unauthorized-domain" });
        const { consumeGoogleRedirectResultDetailed } = await import("../JavaScript/lib/firebase.js");
        const outcome = await consumeGoogleRedirectResultDetailed();
        expect(outcome.user).toBeNull();
        expect(outcome.error).toEqual({ code: "auth/unauthorized-domain" });
    });
    it("deduplicates concurrent ensureUserProfile calls and skips unverified users", async () => {
        const { ensureUserProfile } = await import("../JavaScript/lib/firebase.js");
        await ensureUserProfile({ uid: "u-unverified", emailVerified: false });
        expect(getDocFromServerMock).not.toHaveBeenCalled();
        expect(setDocMock).not.toHaveBeenCalled();
        let resolveGet;
        getDocFromServerMock.mockImplementationOnce(() => new Promise((resolve) => {
            resolveGet = resolve;
        }));
        setDocMock.mockResolvedValueOnce(undefined);
        const verifiedUser = {
            uid: "u-verified-1",
            email: "Staff@Campus.EDU",
            displayName: "Hostel Admin",
            emailVerified: true,
        };
        const p1 = ensureUserProfile(verifiedUser);
        const p2 = ensureUserProfile(verifiedUser);
        resolveGet({ exists: () => false });
        await Promise.all([p1, p2]);
        expect(getDocFromServerMock).toHaveBeenCalledTimes(1);
        expect(setDocMock).toHaveBeenCalledTimes(1);
    });
    it("falls back through auth persistence tiers when browser storage is blocked", async () => {
        setPersistenceMock
            .mockRejectedValueOnce(new Error("SecurityError: localStorage disabled"))
            .mockRejectedValueOnce(new Error("SecurityError: sessionStorage disabled"))
            .mockResolvedValueOnce(undefined);
        vi.resetModules();
        const { applyAuthPersistence } = await import("../JavaScript/lib/firebase.js");
        await applyAuthPersistence(true);
        expect(setPersistenceMock).toHaveBeenCalledTimes(3);
        expect(setPersistenceMock.mock.calls[0]?.[1]).toEqual({ type: "LOCAL" });
        expect(setPersistenceMock.mock.calls[1]?.[1]).toEqual({ type: "SESSION" });
        expect(setPersistenceMock.mock.calls[2]?.[1]).toEqual({ type: "NONE" });
    });
    it("does not render false offline banner during Node 24 SSR when navigator.onLine is undefined", async () => {
        const { renderToStaticMarkup } = await import("react-dom/server");
        const { OfflineIndicator } = await import("../React/components/pwa-controls.jsx");
        const React = await import("react");
        const origDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "onLine");
        Object.defineProperty(globalThis.navigator, "onLine", {
            value: undefined,
            configurable: true,
        });
        try {
            const html = renderToStaticMarkup(React.createElement(OfflineIndicator));
            expect(html).toBe("");
        }
        finally {
            if (origDescriptor) {
                Object.defineProperty(globalThis.navigator, "onLine", origDescriptor);
            }
        }
    });
});
