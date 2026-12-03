import { afterEach, beforeEach, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearFirebaseServerAuthCachesForTests, setFirebaseTokenVerifierForTests, setPaymentInvoiceResolverForTests, setWorkspaceStaffAccessCheckerForTests, } from "../Backend/firebase-jwt.server.js";
import { computeRazorpayOrderSignature, handlePaymentsApiRequest, resetPaymentTestStores, setPaymentStorePathForTests, simulatePaymentServerRestartForTests, verifyRazorpaySignature, verifyWebhookSignature, } from "../Backend/payments.server.js";
const TEST_INVOICES = {
    "ws-1:inv-2026-04-24CS101": {
        invoiceId: "inv-2026-04-24CS101",
        workspaceId: "ws-1",
        studentCode: "24CS101",
        studentName: "Aarav Sharma",
        studentUid: "uid-aarav",
        totalPayablePaise: 325000,
        paidPaise: 0,
        status: "unpaid",
    },
    "ws-1:inv-pending": {
        invoiceId: "inv-pending",
        workspaceId: "ws-1",
        studentCode: "24CS999",
        studentName: "Priya",
        studentUid: "uid-priya",
        totalPayablePaise: 120000,
        paidPaise: 0,
        status: "unpaid",
    },
    "ws-1:inv-fail": {
        invoiceId: "inv-fail",
        workspaceId: "ws-1",
        studentCode: "24CS500",
        studentName: "Rohan",
        studentUid: "uid-rohan",
        totalPayablePaise: 200000,
        paidPaise: 0,
        status: "unpaid",
    },
    "ws-1:inv-already-paid": {
        invoiceId: "inv-already-paid",
        workspaceId: "ws-1",
        studentCode: "24CS101",
        studentName: "Aarav Sharma",
        studentUid: "uid-aarav",
        totalPayablePaise: 420000,
        paidPaise: 420000,
        status: "paid",
    },
};
function authHeaders(token = "tok-aarav") {
    return {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
    };
}
async function callApi(pathName, init) {
    const req = new Request(`http://localhost:3000${pathName}`, init);
    const res = await handlePaymentsApiRequest(req);
    if (!res)
        throw new Error(`Route ${pathName} returned null`);
    return res;
}
describe("Online UPI Test Mode Payment Endpoints", () => {
    let tmpStorePath = "";
    beforeEach(() => {
        tmpStorePath = path.join(os.tmpdir(), `foodflow-pay-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
        setPaymentStorePathForTests(tmpStorePath);
        resetPaymentTestStores();
        delete process.env["RAZORPAY_KEY_ID"];
        delete process.env["RAZORPAY_KEY_SECRET"];
        delete process.env["RAZORPAY_WEBHOOK_SECRET"];
        delete process.env["FOODFLOW_PAYMENT_SECRET"];
        setFirebaseTokenVerifierForTests(async (tok) => {
            if (tok === "tok-aarav") {
                return { uid: "uid-aarav", email: "aarav@campus.edu", emailVerified: true, name: "Aarav" };
            }
            if (tok === "tok-priya") {
                return { uid: "uid-priya", email: "priya@campus.edu", emailVerified: true, name: "Priya" };
            }
            if (tok === "tok-rohan") {
                return { uid: "uid-rohan", email: "rohan@campus.edu", emailVerified: true, name: "Rohan" };
            }
            if (tok === "tok-other") {
                return { uid: "uid-other", email: "other@campus.edu", emailVerified: true, name: "Other" };
            }
            return null;
        });
        setPaymentInvoiceResolverForTests(async ({ workspaceId, invoiceId, user }) => {
            const inv = TEST_INVOICES[`${workspaceId}:${invoiceId}`];
            if (!inv)
                return { ok: false, status: 404, error: "Invoice not found." };
            if (inv.studentUid !== user.uid) {
                return { ok: false, status: 403, error: "Forbidden for this student." };
            }
            return { ok: true, invoice: inv };
        });
        setWorkspaceStaffAccessCheckerForTests(async () => false);
    });
    afterEach(() => {
        resetPaymentTestStores();
        setPaymentStorePathForTests(null);
        clearFirebaseServerAuthCachesForTests();
        try {
            if (tmpStorePath && fs.existsSync(tmpStorePath))
                fs.unlinkSync(tmpStorePath);
        }
        catch {
            // ignore cleanup
        }
    });
    it("rejects unauthenticated requests to create-order, verify-signature, and order-status with 401", async () => {
        const resCreate = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ workspaceId: "ws-1", invoiceId: "inv-2026-04-24CS101" }),
        });
        expect(resCreate.status).toBe(401);
        const resVerify = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderId: "ord_1", paymentId: "pay_1", signature: "abc" }),
        });
        expect(resVerify.status).toBe(401);
        const resStatus = await callApi("/api/payments/order-status?orderId=ord_1", {
            method: "GET",
        });
        expect(resStatus.status).toBe(401);
    });
    it("rejects live Razorpay keys when Test Mode only is enforced", async () => {
        process.env["RAZORPAY_KEY_ID"] = "rzp_live_blocked_123";
        const res = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
            }),
        });
        expect(res.status).toBe(400);
        const data = (await res.json());
        expect(data.error).toContain("rzp_test_*");
    });
    it("never accepts raw card fields on payment endpoints", async () => {
        const res = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
                cardNumber: "4111111111111111",
            }),
        });
        expect(res.status).toBe(400);
        const data = (await res.json());
        expect(data.error.toLowerCase()).toContain("card data is forbidden");
    });
    it("derives amount from authorized invoice and rejects tampered client amounts or cross-student orders", async () => {
        // Student tampering with amountPaise (trying to pay ₹1 instead of ₹3250)
        const tampered = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
                amountPaise: 100,
            }),
        });
        expect(tampered.status).toBe(400);
        // Different student trying to create order for Aarav's invoice -> 403
        const crossStudent = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-other"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
            }),
        });
        expect(crossStudent.status).toBe(403);
        // Already paid invoice -> 409 Conflict
        const paidRes = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-already-paid",
            }),
        });
        expect(paidRes.status).toBe(409);
    });
    it("creates idempotent orders, persists across server restarts, and prevents double-capture", async () => {
        const payload = {
            workspaceId: "ws-1",
            invoiceId: "inv-2026-04-24CS101",
            vpa: "success@razorpay",
            idempotencyKey: "ws-1:inv-2026-04-24CS101:325000",
        };
        const res1 = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify(payload),
        });
        expect(res1.status).toBe(200);
        const created = (await res1.json());
        expect(created.ok).toBe(true);
        expect(created.idempotentHit).toBe(false);
        expect(created.order.status).toBe("created");
        expect(created.order.amountPaise).toBe(325000);
        // Second call with same idempotencyKey returns existing order
        const res2 = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify(payload),
        });
        const repeat = (await res2.json());
        expect(repeat.idempotentHit).toBe(true);
        expect(repeat.order.orderId).toBe(created.order.orderId);
        // Reject forged signature
        const badVerify = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                paymentId: created.testCheckoutToken.paymentId,
                signature: "0".repeat(64),
                vpa: "success@razorpay",
            }),
        });
        expect(badVerify.status).toBe(400);
        // Simulate server restart before signature verification (orders survive on disk!)
        simulatePaymentServerRestartForTests();
        // Verify valid signature after restart
        const goodVerify = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                paymentId: created.testCheckoutToken.paymentId,
                signature: created.testCheckoutToken.signature,
                vpa: "success@razorpay",
            }),
        });
        expect(goodVerify.status).toBe(200);
        const verified = (await goodVerify.json());
        expect(verified.ok).toBe(true);
        expect(verified.verified).toBe(true);
        expect(verified.order.status).toBe("captured");
        expect(verified.order.receiptNo).toContain("FF-UPI-24CS101");
        // Simulate another restart: invoice capture guard and idempotent re-verify persist!
        simulatePaymentServerRestartForTests();
        const reVerify = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                paymentId: created.testCheckoutToken.paymentId,
                signature: created.testCheckoutToken.signature,
                vpa: "success@razorpay",
            }),
        });
        const reVerified = (await reVerify.json());
        expect(reVerified.idempotentHit).toBe(true);
        // New order for same invoice after capture must be blocked with 409 even after restart
        const secondOrderAttempt = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
                idempotencyKey: "brand-new-key",
            }),
        });
        expect(secondOrderAttempt.status).toBe(409);
    });
    it("handles pending@razorpay, fail@razorpay, and authoritative webhook capture", async () => {
        const secret = "test_secret_123";
        process.env["RAZORPAY_WEBHOOK_SECRET"] = "whsec_test_123";
        const createRes = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-priya"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-pending",
                vpa: "pending@razorpay",
            }),
        });
        const created = (await createRes.json());
        const pendingRes = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-priya"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                paymentId: created.testCheckoutToken.paymentId,
                signature: created.testCheckoutToken.signature,
                vpa: "pending@razorpay",
            }),
        });
        expect(pendingRes.status).toBe(202);
        const pendingBody = (await pendingRes.json());
        expect(pendingBody.order.status).toBe("pending");
        const webhookBody = JSON.stringify({
            event: "payment.captured",
            payload: {
                payment: {
                    entity: {
                        id: created.testCheckoutToken.paymentId,
                        order_id: created.order.orderId,
                        status: "captured",
                        vpa: "pending@razorpay",
                    },
                },
            },
        });
        const webhookSig = crypto
            .createHmac("sha256", "whsec_test_123")
            .update(webhookBody)
            .digest("hex");
        const badWebhook = await callApi("/api/payments/webhook", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-razorpay-signature": "invalid_sig",
            },
            body: webhookBody,
        });
        expect(badWebhook.status).toBe(401);
        const okWebhook = await callApi("/api/payments/webhook", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-razorpay-signature": webhookSig,
            },
            body: webhookBody,
        });
        expect(okWebhook.status).toBe(200);
        const whData = (await okWebhook.json());
        expect(whData.idempotentHit).toBe(false);
        expect(whData.order.status).toBe("captured");
        // Simulate restart before replaying duplicate webhook -> dedup persists!
        simulatePaymentServerRestartForTests();
        const replayWebhook = await callApi("/api/payments/webhook", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-razorpay-signature": webhookSig,
            },
            body: webhookBody,
        });
        const replayData = (await replayWebhook.json());
        expect(replayData.idempotentHit).toBe(true);
        const sig = computeRazorpayOrderSignature("ord_1", "pay_1", secret);
        expect(verifyRazorpaySignature({ orderId: "ord_1", paymentId: "pay_1", signature: sig, secret })).toBe(true);
        expect(verifyWebhookSignature(webhookBody, webhookSig, "whsec_test_123")).toBe(true);
    });
    it("returns 402 failed status for fail@razorpay", async () => {
        const createRes = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-rohan"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-fail",
                vpa: "fail@razorpay",
            }),
        });
        const created = (await createRes.json());
        const failRes = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-rohan"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                paymentId: created.testCheckoutToken.paymentId,
                signature: created.testCheckoutToken.signature,
                vpa: "fail@razorpay",
            }),
        });
        expect(failRes.status).toBe(402);
        const failData = (await failRes.json());
        expect(failData.ok).toBe(false);
        expect(failData.order.status).toBe("failed");
    });
    it("verifies UPI payments statelessly across serverless instances when orderToken and FOODFLOW_PAYMENT_SECRET are set", async () => {
        process.env["FOODFLOW_PAYMENT_SECRET"] = "serverless_hmac_secret_test_value";
        const createRes = await callApi("/api/payments/create-order", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                workspaceId: "ws-1",
                invoiceId: "inv-2026-04-24CS101",
                vpa: "success@razorpay",
            }),
        });
        expect(createRes.status).toBe(200);
        const created = (await createRes.json());
        expect(typeof created.orderToken).toBe("string");
        // Simulate routing verify-signature to a brand-new serverless container with empty /tmp store
        resetPaymentTestStores({ clearDisk: true });
        const verifyRes = await callApi("/api/payments/verify-signature", {
            method: "POST",
            headers: authHeaders("tok-aarav"),
            body: JSON.stringify({
                orderId: created.order.orderId,
                orderToken: created.orderToken,
                paymentId: created.testCheckoutToken.paymentId,
                signature: created.testCheckoutToken.signature,
                vpa: "success@razorpay",
            }),
        });
        expect(verifyRes.status).toBe(200);
        const verified = (await verifyRes.json());
        expect(verified.ok).toBe(true);
        expect(verified.verified).toBe(true);
        expect(verified.order.status).toBe("captured");
        expect(verified.order.receiptNo).toContain("FF-UPI-24CS101");
        delete process.env["FOODFLOW_PAYMENT_SECRET"];
    });
});
