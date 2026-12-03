import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { computeInvoiceBillFields, computeLeaveOverlapDaysInMonth, validateLeaveDateRange, } from "../JavaScript/lib/domain/mess-ops.js";
import { buildStudentImportErrorCsv } from "../JavaScript/lib/domain/student-import.js";
import { sanitizeSpreadsheetCell } from "../JavaScript/lib/export-helpers.js";
import { clearFirebaseServerAuthCachesForTests, setFirebaseTokenVerifierForTests, setPaymentInvoiceResolverForTests, setWorkspaceStaffAccessCheckerForTests, } from "../Backend/firebase-jwt.server.js";
import { handlePaymentsApiRequest, resetPaymentTestStores, setPaymentStorePathForTests, } from "../Backend/payments.server.js";
describe("Batch 1 Reliability, Calculation & Security Upgrades", () => {
    let tmpStorePath = "";
    beforeEach(() => {
        tmpStorePath = path.join(os.tmpdir(), `foodflow-audit-pay-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
        setPaymentStorePathForTests(tmpStorePath);
        resetPaymentTestStores();
        delete process.env["RAZORPAY_KEY_ID"];
        delete process.env["RAZORPAY_KEY_SECRET"];
        delete process.env["RAZORPAY_WEBHOOK_SECRET"];
        setFirebaseTokenVerifierForTests(async (tok) => tok === "tok-alpha"
            ? { uid: "uid-alpha", email: "alpha@campus.edu", emailVerified: true, name: "Aarav" }
            : null);
        setPaymentInvoiceResolverForTests(async ({ workspaceId, invoiceId }) => {
            if (workspaceId === "ws-alpha" && invoiceId === "inv-1") {
                return {
                    ok: true,
                    invoice: {
                        invoiceId: "inv-1",
                        workspaceId: "ws-alpha",
                        studentCode: "24CS101",
                        studentName: "Aarav Sharma",
                        studentUid: "uid-alpha",
                        totalPayablePaise: 250000,
                        paidPaise: 0,
                        status: "unpaid",
                    },
                };
            }
            return { ok: false, status: 404, error: "Not found" };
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
    it("rejects inverted or invalid leave date ranges cleanly", () => {
        const inverted = validateLeaveDateRange("2026-12-10", "2026-12-05");
        expect(inverted.valid).toBe(false);
        if (!inverted.valid) {
            expect(inverted.error).toContain("on or after");
        }
        const tooLong = validateLeaveDateRange("2026-01-01", "2026-12-31");
        expect(tooLong.valid).toBe(false);
        const sameDay = validateLeaveDateRange("2026-12-05", "2026-12-05");
        expect(sameDay).toEqual({ valid: true, days: 1 });
        const multiDay = validateLeaveDateRange("2026-12-01", "2026-12-04");
        expect(multiDay).toEqual({ valid: true, days: 4 });
    });
    it("computes cross-month leave overlap days accurately for billing", () => {
        expect(computeLeaveOverlapDaysInMonth("2026-10-29", "2026-11-04", "2026-10")).toBe(3);
        expect(computeLeaveOverlapDaysInMonth("2026-10-29", "2026-11-04", "2026-11")).toBe(4);
        expect(computeLeaveOverlapDaysInMonth("2026-10-29", "2026-11-04", "2026-12")).toBe(0);
    });
    it("preserves existing paidPaise and recomputes invoice status when regenerating bills", () => {
        const partialBill = computeInvoiceBillFields({
            monthlyFeePaise: 400_000,
            perDayRebatePaise: 10_000,
            guestMealUnitPaise: 10_000,
            approvedLeaveDaysInMonth: 5,
            guestPlatesInMonth: 0,
            existingPaidPaise: 150_000,
        });
        expect(partialBill.leaveRebatePaise).toBe(50_000);
        expect(partialBill.gstPaise).toBe(17_500);
        expect(partialBill.totalPayablePaise).toBe(367_500);
        expect(partialBill.paidPaise).toBe(150_000);
        expect(partialBill.status).toBe("partial");
        const settledBill = computeInvoiceBillFields({
            monthlyFeePaise: 400_000,
            perDayRebatePaise: 10_000,
            guestMealUnitPaise: 10_000,
            approvedLeaveDaysInMonth: 5,
            guestPlatesInMonth: 0,
            existingPaidPaise: 367_500,
        });
        expect(settledBill.paidPaise).toBe(367_500);
        expect(settledBill.status).toBe("paid");
    });
    it("neutralizes spreadsheet formula injection in exports and error CSVs", () => {
        expect(sanitizeSpreadsheetCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
        expect(sanitizeSpreadsheetCell(" +SUM(1,2)")).toBe("' +SUM(1,2)");
        expect(sanitizeSpreadsheetCell("-1+1")).toBe("'-1+1");
        expect(sanitizeSpreadsheetCell('@HYPERLINK("http://x")')).toBe('\'@HYPERLINK("http://x")');
        expect(sanitizeSpreadsheetCell(-42.5)).toBe("-42.5");
        expect(sanitizeSpreadsheetCell("Aarav Sharma")).toBe("Aarav Sharma");
        const errCsv = buildStudentImportErrorCsv([
            {
                rowNumber: 2,
                studentCode: "=1+1",
                name: "+Malicious",
                error: "Invalid studentCode",
            },
        ]);
        expect(errCsv).toContain(`"'=1+1"`);
        expect(errCsv).toContain(`"'+Malicious"`);
    });
    it("enforces idempotency payload matching, payload size cap, and redacted order-status", async () => {
        const req1 = new Request("http://localhost:3000/api/payments/create-order", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                authorization: "Bearer tok-alpha",
            },
            body: JSON.stringify({
                workspaceId: "ws-alpha",
                invoiceId: "inv-1",
                amountPaise: 250000,
                vpa: "success@razorpay",
                idempotencyKey: "shared-key-1",
            }),
        });
        const res1 = await handlePaymentsApiRequest(req1);
        expect(res1?.status).toBe(200);
        const created = (await res1?.json());
        // Reusing the same idempotencyKey with a tampered amount must return 400
        const conflictReq = new Request("http://localhost:3000/api/payments/create-order", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                authorization: "Bearer tok-alpha",
            },
            body: JSON.stringify({
                workspaceId: "ws-alpha",
                invoiceId: "inv-1",
                amountPaise: 100,
                idempotencyKey: "shared-key-1",
            }),
        });
        const conflictRes = await handlePaymentsApiRequest(conflictReq);
        expect(conflictRes?.status).toBe(400);
        // Order status endpoint hides studentName & vpa PII and checks workspaceId when supplied
        const statusRes = await handlePaymentsApiRequest(new Request(`http://localhost:3000/api/payments/order-status?orderId=${encodeURIComponent(created.order.orderId)}&workspaceId=ws-alpha`, { headers: { authorization: "Bearer tok-alpha" } }));
        expect(statusRes?.status).toBe(200);
        const statusData = (await statusRes?.json());
        expect(statusData.order["studentName"]).toBeUndefined();
        expect(statusData.order["vpa"]).toBeUndefined();
        expect(statusData.order["status"]).toBe("created");
        const wrongWsStatus = await handlePaymentsApiRequest(new Request(`http://localhost:3000/api/payments/order-status?orderId=${encodeURIComponent(created.order.orderId)}&workspaceId=ws-other`, { headers: { authorization: "Bearer tok-alpha" } }));
        expect(wrongWsStatus?.status).toBe(404);
        // Reject oversized body (>32 KB)
        const oversized = await handlePaymentsApiRequest(new Request("http://localhost:3000/api/payments/create-order", {
            method: "POST",
            headers: {
                "content-type": "application/json",
                authorization: "Bearer tok-alpha",
            },
            body: JSON.stringify({
                workspaceId: "ws-alpha",
                invoiceId: "inv-1",
                studentName: "A".repeat(35_000),
                amountPaise: 250000,
            }),
        }));
        expect(oversized?.status).toBe(413);
    });
});
