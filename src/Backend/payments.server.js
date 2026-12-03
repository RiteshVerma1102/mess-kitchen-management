import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checkWorkspaceStaffAccessViaFirestore, fetchAuthorizedFirestoreInvoice, verifyFirebaseIdTokenFromRequest, } from "./firebase-jwt.server.js";
const ordersById = new Map();
const orderIdByIdempotencyKey = new Map();
const processedWebhookEventIds = new Set();
const rateWindow = new Map();
const RATE_LIMIT_PER_MIN = 30;
const MAX_PAYMENT_BODY_BYTES = 32_768;
const MAX_STORED_ORDERS = 5_000;
const MAX_RATE_ENTRIES = 2_000;
const DEFAULT_STORE_PATH = process.env["VERCEL"]
    ? path.join("/tmp", "foodflow-payments-store.json")
    : path.resolve(process.cwd(), ".data", "foodflow-payments-store.json");
let customStorePathForTests = null;
let storeLoadedFromDisk = false;
// Generated fresh per server process when RAZORPAY_KEY_SECRET is unset (Test Mode only).
const EPHEMERAL_TEST_HMAC_SECRET = crypto.randomBytes(32).toString("hex");
function resolveStorePath() {
    if (customStorePathForTests)
        return customStorePathForTests;
    const envPath = process.env["FOODFLOW_PAYMENT_STORE_PATH"]?.trim();
    return envPath || DEFAULT_STORE_PATH;
}
export function setPaymentStorePathForTests(filePath) {
    customStorePathForTests = filePath;
    storeLoadedFromDisk = false;
    ordersById.clear();
    orderIdByIdempotencyKey.clear();
    processedWebhookEventIds.clear();
}
function hydrateStoreFromDisk() {
    if (storeLoadedFromDisk)
        return;
    storeLoadedFromDisk = true;
    const targetPath = resolveStorePath();
    try {
        if (!fs.existsSync(targetPath))
            return;
        const raw = fs.readFileSync(targetPath, "utf8");
        if (!raw.trim())
            return;
        const parsed = JSON.parse(raw);
        ordersById.clear();
        orderIdByIdempotencyKey.clear();
        processedWebhookEventIds.clear();
        if (Array.isArray(parsed.orders)) {
            for (const order of parsed.orders) {
                if (order &&
                    typeof order.orderId === "string" &&
                    typeof order.idempotencyKey === "string") {
                    ordersById.set(order.orderId, order);
                    orderIdByIdempotencyKey.set(order.idempotencyKey, order.orderId);
                }
            }
        }
        if (Array.isArray(parsed.processedWebhookEventIds)) {
            for (const id of parsed.processedWebhookEventIds) {
                if (typeof id === "string")
                    processedWebhookEventIds.add(id);
            }
        }
    }
    catch (error) {
        console.warn("[payments.server] Could not hydrate payment store:", error);
    }
}
function persistStoreToDisk() {
    const targetPath = resolveStorePath();
    try {
        const dir = path.dirname(targetPath);
        fs.mkdirSync(dir, { recursive: true });
        const snapshot = {
            version: 1,
            orders: [...ordersById.values()],
            processedWebhookEventIds: [...processedWebhookEventIds.values()],
        };
        const tmpPath = `${targetPath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
        fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), "utf8");
        fs.renameSync(tmpPath, targetPath);
    }
    catch (error) {
        console.warn("[payments.server] Could not persist payment store:", error);
    }
}
function prunePaymentStores(now = Date.now()) {
    if (rateWindow.size > MAX_RATE_ENTRIES) {
        for (const [ip, entry] of rateWindow.entries()) {
            if (now >= entry.resetAt)
                rateWindow.delete(ip);
        }
        while (rateWindow.size > MAX_RATE_ENTRIES) {
            const oldestKey = rateWindow.keys().next().value;
            if (!oldestKey)
                break;
            rateWindow.delete(oldestKey);
        }
    }
    let evicted = false;
    while (ordersById.size > MAX_STORED_ORDERS) {
        const oldestId = ordersById.keys().next().value;
        if (!oldestId)
            break;
        const removed = ordersById.get(oldestId);
        ordersById.delete(oldestId);
        if (removed)
            orderIdByIdempotencyKey.delete(removed.idempotencyKey);
        evicted = true;
    }
    while (processedWebhookEventIds.size > MAX_STORED_ORDERS) {
        const oldestEvt = processedWebhookEventIds.values().next().value;
        if (!oldestEvt)
            break;
        processedWebhookEventIds.delete(oldestEvt);
        evicted = true;
    }
    if (evicted)
        persistStoreToDisk();
}
function jsonResponse(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
function getClientIp(request) {
    const fwd = request.headers.get("x-forwarded-for");
    if (fwd)
        return fwd.split(",")[0]?.trim() || "local";
    return request.headers.get("x-real-ip")?.trim() || "local";
}
function isRateLimited(ip, now = Date.now()) {
    prunePaymentStores(now);
    const entry = rateWindow.get(ip);
    if (!entry || now >= entry.resetAt) {
        rateWindow.set(ip, { count: 1, resetAt: now + 60_000 });
        return false;
    }
    entry.count += 1;
    return entry.count > RATE_LIMIT_PER_MIN;
}
function getRazorpayTestConfig() {
    const keyId = process.env["RAZORPAY_KEY_ID"]?.trim() ?? "";
    const keySecret = process.env["RAZORPAY_KEY_SECRET"]?.trim() ?? "";
    const sharedServerSecret = process.env["FOODFLOW_PAYMENT_SECRET"]?.trim() ?? "";
    const effectiveSecret = keySecret || sharedServerSecret || EPHEMERAL_TEST_HMAC_SECRET;
    const webhookSecret = process.env["RAZORPAY_WEBHOOK_SECRET"]?.trim() || effectiveSecret;
    if (keyId && !keyId.startsWith("rzp_test_")) {
        return {
            keyId,
            keySecret,
            webhookSecret,
            hasLiveGatewayKeys: false,
            error: "Live payment keys are disabled; Test Mode requires rzp_test_* key IDs only.",
        };
    }
    return {
        keyId: keyId || "rzp_test_foodflow_demo",
        keySecret: effectiveSecret,
        webhookSecret,
        hasLiveGatewayKeys: Boolean(keyId.startsWith("rzp_test_") && keySecret),
    };
}
export function signPaymentOrderToken(order, secret) {
    const payloadB64 = Buffer.from(JSON.stringify(order), "utf8").toString("base64url");
    const sig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
    return `${payloadB64}.${sig}`;
}
export function verifyPaymentOrderToken(token, secret) {
    const parts = token.trim().split(".");
    if (parts.length !== 2)
        return null;
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64)
        return null;
    const expectedSig = crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
    const a = Buffer.from(expectedSig, "utf8");
    const b = Buffer.from(sigB64, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b))
        return null;
    try {
        const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        if (!parsed ||
            typeof parsed.orderId !== "string" ||
            typeof parsed.workspaceId !== "string" ||
            typeof parsed.invoiceId !== "string" ||
            typeof parsed.payerUid !== "string" ||
            typeof parsed.amountPaise !== "number") {
            return null;
        }
        return parsed;
    }
    catch {
        return null;
    }
}
export function computeRazorpayOrderSignature(orderId, paymentId, secret) {
    return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}
export function verifyRazorpaySignature(params) {
    const expected = computeRazorpayOrderSignature(params.orderId, params.paymentId, params.secret);
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(params.signature.trim(), "utf8");
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
export function verifyWebhookSignature(rawBody, signatureHeader, webhookSecret) {
    const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(signatureHeader.trim(), "utf8");
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
function hasDisallowedCardFields(payload) {
    const forbidden = ["cardNumber", "card_number", "cvv", "cvc", "expiry", "pin"];
    return forbidden.some((k) => k in payload && payload[k] != null && String(payload[k]).trim() !== "");
}
export function resetPaymentTestStores(options) {
    ordersById.clear();
    orderIdByIdempotencyKey.clear();
    processedWebhookEventIds.clear();
    rateWindow.clear();
    storeLoadedFromDisk = false;
    if (options?.clearDisk !== false) {
        const targetPath = resolveStorePath();
        try {
            if (fs.existsSync(targetPath))
                fs.unlinkSync(targetPath);
        }
        catch {
            // ignore cleanup failures
        }
    }
}
export function simulatePaymentServerRestartForTests() {
    ordersById.clear();
    orderIdByIdempotencyKey.clear();
    processedWebhookEventIds.clear();
    storeLoadedFromDisk = false;
}
export function getPaymentOrderSnapshot(orderId) {
    hydrateStoreFromDisk();
    return ordersById.get(orderId) ?? null;
}
function getCapturedPaiseForInvoice(workspaceId, invoiceId) {
    let total = 0;
    for (const order of ordersById.values()) {
        if (order.workspaceId === workspaceId &&
            order.invoiceId === invoiceId &&
            order.status === "captured") {
            total += order.amountPaise;
        }
    }
    return total;
}
export async function handlePaymentsApiRequest(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/payments/"))
        return null;
    hydrateStoreFromDisk();
    if (isRateLimited(getClientIp(request))) {
        return jsonResponse({ error: "Too many payment requests. Please wait a minute." }, 429);
    }
    const cfg = getRazorpayTestConfig();
    if (cfg.error) {
        return jsonResponse({ error: cfg.error }, 400);
    }
    if (url.pathname === "/api/payments/order-status" && request.method === "GET") {
        const auth = await verifyFirebaseIdTokenFromRequest(request);
        if (!auth.ok) {
            return jsonResponse({ error: auth.error }, 401);
        }
        const orderId = url.searchParams.get("orderId")?.trim() ?? "";
        if (!orderId)
            return jsonResponse({ error: "Missing orderId." }, 400);
        const order = ordersById.get(orderId);
        if (!order)
            return jsonResponse({ error: "Order not found." }, 404);
        const workspaceId = url.searchParams.get("workspaceId")?.trim();
        if (workspaceId && order.workspaceId !== workspaceId) {
            return jsonResponse({ error: "Order not found." }, 404);
        }
        if (order.payerUid !== auth.user.uid) {
            const isStaff = await checkWorkspaceStaffAccessViaFirestore({
                workspaceId: order.workspaceId,
                uid: auth.user.uid,
                bearerToken: auth.user.token,
            });
            if (!isStaff) {
                return jsonResponse({ error: "Not authorized to view this payment order." }, 403);
            }
        }
        return jsonResponse({
            ok: true,
            order: {
                orderId: order.orderId,
                workspaceId: order.workspaceId,
                invoiceId: order.invoiceId,
                amountPaise: order.amountPaise,
                currency: order.currency,
                status: order.status,
                mode: order.mode,
                ...(order.receiptNo ? { receiptNo: order.receiptNo } : {}),
                updatedAt: order.updatedAt,
            },
        });
    }
    if (url.pathname === "/api/payments/create-order") {
        if (request.method !== "POST")
            return jsonResponse({ error: "Method not allowed" }, 405);
        const declaredLen = Number(request.headers.get("content-length") ?? "");
        if (Number.isFinite(declaredLen) && declaredLen > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Payment payload exceeds maximum allowed size." }, 413);
        }
        const rawText = await request.text();
        if (Buffer.byteLength(rawText, "utf8") > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Payment payload exceeds maximum allowed size." }, 413);
        }
        const auth = await verifyFirebaseIdTokenFromRequest(request);
        if (!auth.ok) {
            return jsonResponse({ error: auth.error }, 401);
        }
        let body;
        try {
            body = JSON.parse(rawText);
        }
        catch {
            return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }
        if (hasDisallowedCardFields(body)) {
            return jsonResponse({ error: "Raw card data is forbidden. Use UPI Test Mode checkout only." }, 400);
        }
        const workspaceId = String(body["workspaceId"] ?? "").trim();
        const invoiceId = String(body["invoiceId"] ?? "").trim();
        const vpa = String(body["vpa"] ?? "")
            .trim()
            .slice(0, 80);
        if (!workspaceId || !invoiceId) {
            return jsonResponse({ error: "workspaceId and invoiceId are required." }, 400);
        }
        // Fetch authoritative invoice directly via caller's Firebase ID token (enforces firestore.rules)
        const invoiceLookup = await fetchAuthorizedFirestoreInvoice({
            workspaceId,
            invoiceId,
            user: auth.user,
        });
        if (!invoiceLookup.ok) {
            return jsonResponse({ error: invoiceLookup.error }, invoiceLookup.status);
        }
        const authInvoice = invoiceLookup.invoice;
        const alreadyCapturedInStore = getCapturedPaiseForInvoice(workspaceId, invoiceId);
        const effectivePaidPaise = Math.max(authInvoice.paidPaise, alreadyCapturedInStore);
        const derivedAmountPaise = Math.max(0, authInvoice.totalPayablePaise - effectivePaidPaise);
        if (authInvoice.status === "paid" || derivedAmountPaise < 100) {
            return jsonResponse({
                error: "This invoice is already paid or has a captured payment awaiting reconciliation.",
            }, 409);
        }
        if (derivedAmountPaise > 10_000_000) {
            return jsonResponse({ error: "Invoice balance exceeds the ₹1,00,000 single UPI transaction limit." }, 400);
        }
        if (body["amountPaise"] !== undefined && body["amountPaise"] !== null) {
            const requestedAmountPaise = Math.round(Number(body["amountPaise"]));
            if (!Number.isFinite(requestedAmountPaise) || requestedAmountPaise !== derivedAmountPaise) {
                return jsonResponse({
                    error: `Payment amount (${requestedAmountPaise}) does not match authorized invoice balance (${derivedAmountPaise}).`,
                }, 400);
            }
        }
        const studentCode = (authInvoice.studentCode || String(body["studentCode"] ?? ""))
            .trim()
            .slice(0, 40);
        const studentName = (authInvoice.studentName || String(body["studentName"] ?? ""))
            .trim()
            .slice(0, 120);
        if (!studentCode || !studentName) {
            return jsonResponse({ error: "Authorized invoice is missing student details." }, 400);
        }
        const rawIdempotencyKey = String(body["idempotencyKey"] ?? "").trim() ||
            `${workspaceId}:${invoiceId}:${derivedAmountPaise}`;
        const scopedIdempotencyKey = `${auth.user.uid}:${rawIdempotencyKey}`;
        const existingOrderId = orderIdByIdempotencyKey.get(scopedIdempotencyKey);
        if (existingOrderId) {
            const existing = ordersById.get(existingOrderId);
            if (existing && existing.status !== "failed") {
                if (existing.workspaceId !== workspaceId ||
                    existing.invoiceId !== invoiceId ||
                    existing.amountPaise !== derivedAmountPaise) {
                    return jsonResponse({
                        error: "Idempotency key conflict: parameters do not match the original payment order.",
                    }, 409);
                }
                return jsonResponse({
                    ok: true,
                    idempotentHit: true,
                    keyId: cfg.keyId,
                    order: existing,
                    orderToken: signPaymentOrderToken(existing, cfg.keySecret),
                    ...(existing.mode === "simulated_test"
                        ? {
                            testCheckoutToken: {
                                paymentId: `pay_test_${existing.orderId.slice(-10)}`,
                                signature: computeRazorpayOrderSignature(existing.orderId, `pay_test_${existing.orderId.slice(-10)}`, cfg.keySecret),
                            },
                        }
                        : {}),
                });
            }
        }
        let orderId = "";
        let mode = "simulated_test";
        if (cfg.hasLiveGatewayKeys) {
            const authHeader = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64")}`;
            const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
                method: "POST",
                headers: {
                    authorization: authHeader,
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    amount: derivedAmountPaise,
                    currency: "INR",
                    receipt: `ff_${invoiceId.slice(0, 24)}`,
                    notes: {
                        workspaceId,
                        invoiceId,
                        studentCode,
                        payerUid: auth.user.uid,
                        mode: "TEST_UPI",
                    },
                }),
            });
            if (!rzpRes.ok) {
                const errText = await rzpRes.text();
                return jsonResponse({ error: `Razorpay Test Order API failed (${rzpRes.status}): ${errText.slice(0, 180)}` }, 502);
            }
            const rzpOrder = (await rzpRes.json());
            orderId = rzpOrder.id;
            mode = "razorpay_test";
        }
        else {
            const digest = crypto
                .createHash("sha256")
                .update(`${scopedIdempotencyKey}:${Date.now()}:${crypto.randomBytes(8).toString("hex")}`)
                .digest("hex")
                .slice(0, 14);
            orderId = `order_test_${digest}`;
        }
        const record = {
            orderId,
            idempotencyKey: scopedIdempotencyKey,
            workspaceId,
            invoiceId,
            payerUid: auth.user.uid,
            studentCode,
            studentName,
            amountPaise: derivedAmountPaise,
            currency: "INR",
            status: "created",
            mode,
            ...(vpa ? { vpa } : {}),
            updatedAt: new Date().toISOString(),
        };
        ordersById.set(orderId, record);
        orderIdByIdempotencyKey.set(scopedIdempotencyKey, orderId);
        persistStoreToDisk();
        const suggestedPaymentId = `pay_test_${orderId.slice(-10)}`;
        const simulatedSignature = mode === "simulated_test"
            ? computeRazorpayOrderSignature(orderId, suggestedPaymentId, cfg.keySecret)
            : undefined;
        return jsonResponse({
            ok: true,
            idempotentHit: false,
            keyId: cfg.keyId,
            order: record,
            orderToken: signPaymentOrderToken(record, cfg.keySecret),
            ...(mode === "simulated_test"
                ? {
                    testCheckoutToken: {
                        paymentId: suggestedPaymentId,
                        signature: simulatedSignature,
                    },
                }
                : {}),
        });
    }
    if (url.pathname === "/api/payments/verify-signature") {
        if (request.method !== "POST")
            return jsonResponse({ error: "Method not allowed" }, 405);
        const declaredLen = Number(request.headers.get("content-length") ?? "");
        if (Number.isFinite(declaredLen) && declaredLen > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Payment payload exceeds maximum allowed size." }, 413);
        }
        const rawText = await request.text();
        if (Buffer.byteLength(rawText, "utf8") > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Payment payload exceeds maximum allowed size." }, 413);
        }
        const auth = await verifyFirebaseIdTokenFromRequest(request);
        if (!auth.ok) {
            return jsonResponse({ error: auth.error }, 401);
        }
        let body;
        try {
            body = JSON.parse(rawText);
        }
        catch {
            return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }
        if (hasDisallowedCardFields(body)) {
            return jsonResponse({ error: "Raw card data is forbidden." }, 400);
        }
        const orderId = String(body["orderId"] ?? "").trim();
        const paymentId = String(body["paymentId"] ?? "").trim();
        const signature = String(body["signature"] ?? "").trim();
        const vpa = String(body["vpa"] ?? "success@razorpay")
            .trim()
            .toLowerCase();
        if (!orderId || !paymentId || !signature) {
            return jsonResponse({ error: "orderId, paymentId, and signature are required." }, 400);
        }
        let order = ordersById.get(orderId);
        if (!order && typeof body["orderToken"] === "string" && body["orderToken"].trim()) {
            const rehydrated = verifyPaymentOrderToken(body["orderToken"], cfg.keySecret);
            if (rehydrated && rehydrated.orderId === orderId) {
                ordersById.set(orderId, rehydrated);
                orderIdByIdempotencyKey.set(rehydrated.idempotencyKey, orderId);
                persistStoreToDisk();
                order = rehydrated;
            }
        }
        if (!order) {
            return jsonResponse({ error: `Order ${orderId} was not found on server.` }, 404);
        }
        if (order.payerUid !== auth.user.uid) {
            const isStaff = await checkWorkspaceStaffAccessViaFirestore({
                workspaceId: order.workspaceId,
                uid: auth.user.uid,
                bearerToken: auth.user.token,
            });
            if (!isStaff) {
                return jsonResponse({ error: "Not authorized to verify this payment order." }, 403);
            }
        }
        const validSig = verifyRazorpaySignature({
            orderId,
            paymentId,
            signature,
            secret: cfg.keySecret,
        });
        if (!validSig) {
            order.status = "failed";
            order.failureReason = "Invalid Razorpay HMAC-SHA256 signature.";
            order.updatedAt = new Date().toISOString();
            persistStoreToDisk();
            return jsonResponse({ ok: false, verified: false, error: order.failureReason, order }, 400);
        }
        if (order.status === "captured") {
            return jsonResponse({
                ok: true,
                verified: true,
                idempotentHit: true,
                order,
            });
        }
        if (vpa.startsWith("fail@")) {
            order.status = "failed";
            order.paymentId = paymentId;
            order.failureReason = "UPI Test VPA simulated bank decline (fail@razorpay).";
            order.updatedAt = new Date().toISOString();
            persistStoreToDisk();
            return jsonResponse({ ok: false, verified: true, order, error: order.failureReason }, 402);
        }
        if (vpa.startsWith("pending@")) {
            order.status = "pending";
            order.paymentId = paymentId;
            order.vpa = vpa;
            order.updatedAt = new Date().toISOString();
            persistStoreToDisk();
            return jsonResponse({
                ok: true,
                verified: true,
                order,
                message: "UPI collect request is pending confirmation from bank/webhook.",
            }, 202);
        }
        order.status = "captured";
        order.paymentId = paymentId;
        order.vpa = vpa;
        order.receiptNo =
            order.receiptNo ??
                `FF-UPI-${order.studentCode.replace(/[^A-Z0-9]/g, "")}-${orderId.slice(-6).toUpperCase()}`;
        order.updatedAt = new Date().toISOString();
        persistStoreToDisk();
        return jsonResponse({
            ok: true,
            verified: true,
            idempotentHit: false,
            order,
        });
    }
    if (url.pathname === "/api/payments/webhook") {
        if (request.method !== "POST")
            return jsonResponse({ error: "Method not allowed" }, 405);
        const declaredLen = Number(request.headers.get("content-length") ?? "");
        if (Number.isFinite(declaredLen) && declaredLen > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Webhook payload exceeds maximum allowed size." }, 413);
        }
        const rawBody = await request.text();
        if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYMENT_BODY_BYTES) {
            return jsonResponse({ error: "Webhook payload exceeds maximum allowed size." }, 413);
        }
        const signatureHeader = request.headers.get("x-razorpay-signature")?.trim() ?? "";
        if (!signatureHeader || !verifyWebhookSignature(rawBody, signatureHeader, cfg.webhookSecret)) {
            return jsonResponse({ error: "Invalid webhook signature." }, 401);
        }
        let event;
        try {
            event = JSON.parse(rawBody);
        }
        catch {
            return jsonResponse({ error: "Invalid webhook JSON." }, 400);
        }
        const eventName = event.event ?? "unknown";
        const entity = event.payload?.payment?.entity;
        const orderId = entity?.order_id?.trim() ?? "";
        const paymentId = entity?.id?.trim() ?? "";
        const dedupKey = `${eventName}:${orderId}:${paymentId}`;
        if (processedWebhookEventIds.has(dedupKey)) {
            return jsonResponse({
                ok: true,
                idempotentHit: true,
                order: ordersById.get(orderId) ?? null,
            });
        }
        processedWebhookEventIds.add(dedupKey);
        const order = ordersById.get(orderId);
        if (order) {
            if (eventName === "payment.captured" || eventName === "order.paid") {
                order.status = "captured";
                if (paymentId)
                    order.paymentId = paymentId;
                if (entity?.vpa)
                    order.vpa = entity.vpa;
                order.receiptNo =
                    order.receiptNo ??
                        `FF-UPI-${order.studentCode.replace(/[^A-Z0-9]/g, "")}-${orderId.slice(-6).toUpperCase()}`;
            }
            else if (eventName === "payment.failed") {
                if (order.status !== "captured") {
                    order.status = "failed";
                    if (paymentId)
                        order.paymentId = paymentId;
                    order.failureReason = entity?.error_description || "UPI payment failed at gateway.";
                }
            }
            order.updatedAt = new Date().toISOString();
        }
        persistStoreToDisk();
        return jsonResponse({ ok: true, idempotentHit: false, event: eventName, order: order ?? null });
    }
    return jsonResponse({ error: "Not found" }, 404);
}
