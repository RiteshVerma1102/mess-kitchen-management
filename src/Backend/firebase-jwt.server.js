import crypto from "node:crypto";
import firebaseConfig from "../../firebase-applet-config.json";
const GOOGLE_X509_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let cachedCerts = null;
let testTokenVerifier = null;
let testInvoiceResolver = null;
let testStaffAccessChecker = null;
export function setFirebaseTokenVerifierForTests(fn) {
    testTokenVerifier = fn;
}
export function setPaymentInvoiceResolverForTests(fn) {
    testInvoiceResolver = fn;
}
export function setWorkspaceStaffAccessCheckerForTests(fn) {
    testStaffAccessChecker = fn;
}
export function clearFirebaseServerAuthCachesForTests() {
    cachedCerts = null;
    testTokenVerifier = null;
    testInvoiceResolver = null;
    testStaffAccessChecker = null;
}
function decodeBase64UrlJson(segment) {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const decoded = Buffer.from(`${normalized}${pad}`, "base64").toString("utf8");
    return JSON.parse(decoded);
}
function decodeBase64UrlBuffer(segment) {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    return Buffer.from(`${normalized}${pad}`, "base64");
}
async function getGoogleSecureTokenCerts() {
    const now = Date.now();
    if (cachedCerts && now < cachedCerts.expiresAt) {
        return cachedCerts.certs;
    }
    const res = await fetch(GOOGLE_X509_CERTS_URL);
    if (!res.ok) {
        throw new Error(`Failed to fetch Firebase public certificates (${res.status}).`);
    }
    const cacheControl = res.headers.get("cache-control") ?? "";
    const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
    const maxAgeSeconds = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
    const certs = (await res.json());
    cachedCerts = {
        certs,
        expiresAt: now + maxAgeSeconds * 1000,
    };
    return certs;
}
export async function verifyFirebaseIdToken(token) {
    const trimmed = token.trim();
    if (!trimmed || trimmed.length > 8192) {
        return { ok: false, error: "Invalid Firebase authentication token." };
    }
    if (testTokenVerifier) {
        const resolved = await testTokenVerifier(trimmed);
        if (!resolved) {
            return { ok: false, error: "Invalid or expired authentication token." };
        }
        if (!resolved.emailVerified) {
            return { ok: false, error: "Please verify your email address before continuing." };
        }
        return {
            ok: true,
            user: { ...resolved, token: trimmed },
        };
    }
    const parts = trimmed.split(".");
    if (parts.length !== 3) {
        return { ok: false, error: "Malformed Firebase ID token." };
    }
    const [headerB64, payloadB64, sigB64] = parts;
    let header;
    let payload;
    try {
        header = decodeBase64UrlJson(headerB64);
        payload = decodeBase64UrlJson(payloadB64);
    }
    catch {
        return { ok: false, error: "Unreadable Firebase ID token." };
    }
    if (header.alg !== "RS256" || !header.kid) {
        return { ok: false, error: "Unsupported Firebase ID token algorithm." };
    }
    const projectId = firebaseConfig.projectId;
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
        return { ok: false, error: "Firebase token audience or issuer mismatch." };
    }
    if (!payload.sub || typeof payload.sub !== "string" || payload.sub.length > 128) {
        return { ok: false, error: "Firebase token missing valid subject." };
    }
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
        return { ok: false, error: "Firebase session expired. Please sign in again." };
    }
    if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
        return { ok: false, error: "Firebase token issued-at timestamp is invalid." };
    }
    if (typeof payload.auth_time === "number" && payload.auth_time > nowSec + 300) {
        return { ok: false, error: "Firebase auth_time timestamp is invalid." };
    }
    if (payload.email_verified !== true) {
        return { ok: false, error: "Verified email address is required." };
    }
    let certs;
    try {
        certs = await getGoogleSecureTokenCerts();
    }
    catch {
        return { ok: false, error: "Unable to verify Firebase token signature right now." };
    }
    const certPem = certs[header.kid];
    if (!certPem) {
        cachedCerts = null;
        try {
            certs = await getGoogleSecureTokenCerts();
        }
        catch {
            return { ok: false, error: "Unable to refresh Firebase signing keys." };
        }
        if (!certs[header.kid]) {
            return { ok: false, error: "Unknown Firebase token key identifier." };
        }
    }
    const pem = certs[header.kid];
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const validSig = verifier.verify(pem, decodeBase64UrlBuffer(sigB64));
    if (!validSig) {
        return { ok: false, error: "Firebase token signature verification failed." };
    }
    return {
        ok: true,
        user: {
            uid: payload.sub,
            email: typeof payload.email === "string" ? payload.email : null,
            emailVerified: true,
            name: typeof payload.name === "string" ? payload.name : null,
            token: trimmed,
        },
    };
}
export async function verifyFirebaseIdTokenFromRequest(request) {
    const authHeader = request.headers.get("authorization") ?? "";
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match?.[1]) {
        return {
            ok: false,
            status: 401,
            error: "Authentication required. Sign in with a verified FoodFlow account.",
        };
    }
    const verified = await verifyFirebaseIdToken(match[1]);
    if (!verified.ok) {
        return { ok: false, status: 401, error: verified.error };
    }
    return { ok: true, user: verified.user };
}
function readFsString(fields, key) {
    return String(fields[key]?.stringValue ?? "").trim();
}
function readFsInt(fields, key) {
    const raw = fields[key]?.integerValue ?? fields[key]?.doubleValue;
    const num = Number(raw ?? 0);
    return Number.isFinite(num) ? Math.round(num) : 0;
}
function isValidPathSegment(raw) {
    return /^[a-zA-Z0-9_-]{1,128}$/.test(raw);
}
export async function fetchAuthorizedFirestoreInvoice(params) {
    if (!isValidPathSegment(params.workspaceId) || !isValidPathSegment(params.invoiceId)) {
        return { ok: false, status: 404, error: "Invalid workspace or invoice identifier." };
    }
    if (testInvoiceResolver) {
        return testInvoiceResolver(params);
    }
    const projectId = encodeURIComponent(firebaseConfig.projectId);
    const databaseId = encodeURIComponent(firebaseConfig.firestoreDatabaseId);
    const wsId = encodeURIComponent(params.workspaceId);
    const invId = encodeURIComponent(params.invoiceId);
    const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/workspaces/${wsId}/invoices/${invId}`;
    let res;
    try {
        res = await fetch(endpoint, {
            method: "GET",
            headers: {
                authorization: `Bearer ${params.user.token}`,
                "content-type": "application/json",
            },
        });
    }
    catch {
        return {
            ok: false,
            status: 502,
            error: "Could not reach Firestore to verify invoice balance.",
        };
    }
    if (res.status === 401 || res.status === 403) {
        return { ok: false, status: 403, error: "You are not authorized to pay this invoice." };
    }
    if (res.status === 404) {
        return { ok: false, status: 404, error: "Invoice was not found in this workspace." };
    }
    if (!res.ok) {
        return {
            ok: false,
            status: 502,
            error: `Invoice verification failed (${res.status}).`,
        };
    }
    const docJson = (await res.json());
    const fields = docJson.fields ?? {};
    const statusRaw = readFsString(fields, "status");
    const status = statusRaw === "paid" || statusRaw === "partial" ? statusRaw : "unpaid";
    return {
        ok: true,
        invoice: {
            invoiceId: params.invoiceId,
            workspaceId: readFsString(fields, "workspaceId") || params.workspaceId,
            studentCode: readFsString(fields, "studentCode"),
            studentName: readFsString(fields, "studentName"),
            studentUid: readFsString(fields, "studentUid") || null,
            totalPayablePaise: Math.max(0, readFsInt(fields, "totalPayablePaise")),
            paidPaise: Math.max(0, readFsInt(fields, "paidPaise")),
            status,
        },
    };
}
export async function checkWorkspaceStaffAccessViaFirestore(params) {
    if (!isValidPathSegment(params.workspaceId) || !isValidPathSegment(params.uid)) {
        return false;
    }
    if (testStaffAccessChecker) {
        return testStaffAccessChecker(params);
    }
    const projectId = encodeURIComponent(firebaseConfig.projectId);
    const databaseId = encodeURIComponent(firebaseConfig.firestoreDatabaseId);
    const wsId = encodeURIComponent(params.workspaceId);
    const uid = encodeURIComponent(params.uid);
    const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/workspaces/${wsId}/members/${uid}`;
    try {
        const res = await fetch(endpoint, {
            method: "GET",
            headers: {
                authorization: `Bearer ${params.bearerToken}`,
            },
        });
        if (!res.ok)
            return false;
        const docJson = (await res.json());
        const fields = docJson.fields ?? {};
        const role = readFsString(fields, "role");
        const status = readFsString(fields, "status");
        return (status === "active" &&
            (role === "admin" || role === "accountant" || role === "super_admin" || role === "mess_admin"));
    }
    catch {
        return false;
    }
}
