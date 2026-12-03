import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import firebaseConfig from "../../firebase-applet-config.json";
import { allocateFefoBatches, canModifyMealSelection, canRoleApproveHighValuePO, computeEffectiveAttendanceCount, computeMonthlyMessBillPaise, convertQuantityBetweenUnits, evaluatePurchaseOrderApproval, formatISTDateKey, generateDynamicDiningPassToken, planFefoRecipeDeductions, redactFinancialsForRole, requiresWriteOffEscalation, scaleRecipeIngredients, } from "../JavaScript/lib/domain/mess-ops.js";
import { clearFirebaseServerAuthCachesForTests, verifyFirebaseIdToken, } from "../Backend/firebase-jwt.server.js";
import { handleGeminiApiRequest, resetGeminiRateLimiterForTests } from "../Backend/gemini.server.js";
function base64Url(input) {
    return Buffer.from(input)
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
}
describe("Root Mess Ops Domain Parity, FEFO Multi-Batch Planning & Server Auth/Size Hardening", () => {
    afterEach(() => {
        resetGeminiRateLimiterForTests();
        clearFirebaseServerAuthCachesForTests();
        vi.restoreAllMocks();
    });
    it("hides Rupee amounts for Wardens while Accountants see full paise totals", () => {
        const raw = {
            totalPayablePaise: 404000,
            ingredientCostPaise: 120000,
            wasteCostPaise: 18500,
            gstPaise: 20200,
        };
        const wardenView = redactFinancialsForRole("warden", raw);
        expect(wardenView.visible).toBe(false);
        expect(wardenView.totalPayablePaise).toBeNull();
        expect(wardenView.wasteCostPaise).toBeNull();
        const accountantView = redactFinancialsForRole("accountant", raw);
        expect(accountantView.visible).toBe(true);
        expect(accountantView.totalPayablePaise).toBe(404000);
    });
    it("enforces IST cut-offs (lunch 09:00 IST, dinner 16:30 IST)", () => {
        const beforeLunchCutoff = new Date("2026-11-25T03:00:00Z");
        expect(formatISTDateKey(beforeLunchCutoff)).toBe("2026-11-25");
        expect(canModifyMealSelection("lunch", "2026-11-25", beforeLunchCutoff).allowed).toBe(true);
        const afterLunchCutoff = new Date("2026-11-25T03:35:00Z");
        expect(canModifyMealSelection("lunch", "2026-11-25", afterLunchCutoff).allowed).toBe(false);
        expect(canModifyMealSelection("dinner", "2026-11-25", afterLunchCutoff).allowed).toBe(true);
    });
    it("computes effective attendance = booked - skipped + guest meals", () => {
        expect(computeEffectiveAttendanceCount({ bookedCount: 500, skippedCount: 45, guestCount: 12 })).toBe(467);
        expect(computeEffectiveAttendanceCount({ bookedCount: 20, skippedCount: 50, guestCount: 3 })).toBe(3);
    });
    it("computes integer paise monthly mess bills with leave rebates, guests, and GST", () => {
        const bill = computeMonthlyMessBillPaise({
            planMonthlyPaise: 420000,
            daysInMonth: 30,
            activeDays: 30,
            approvedLeaveDays: 4,
            perDayRebatePaise: 8500,
            guestMealCount: 2,
            guestMealUnitPaise: 9000,
            creditNotesPaise: 5000,
            debitNotesPaise: 0,
            lateFeePaise: 0,
            gstRateBps: 500,
        });
        expect(bill.taxableSubtotalPaise).toBe(399000);
        expect(bill.gstPaise).toBe(19950);
        expect(bill.totalPayablePaise).toBe(418950);
    });
    it("scales recipe ingredients with yield/loss factor", () => {
        const scaled = scaleRecipeIngredients({
            baseServings: 100,
            targetServings: 250,
            ingredients: [{ name: "Raw Potatoes", baseQty: 10, unit: "kg", yieldPercent: 80 }],
        });
        expect(scaled[0]?.netRequiredQty).toBe(25);
        expect(scaled[0]?.grossPurchaseQty).toBe(31.25);
    });
    it("allocates FEFO batches earliest-expiring first and converts units in planFefoRecipeDeductions", () => {
        const result = allocateFefoBatches([
            { batchId: "B-LATE", quantity: 20, expiryDate: "2026-12-10" },
            { batchId: "B-SOON", quantity: 12, expiryDate: "2026-11-27" },
            { batchId: "B-NONE", quantity: 15, expiryDate: null },
        ], 25);
        expect(result.allocations[0]?.batchId).toBe("B-SOON");
        expect(result.allocations[0]?.deducted).toBe(12);
        expect(result.allocations[1]?.batchId).toBe("B-LATE");
        expect(result.allocations[1]?.deducted).toBe(13);
        expect(result.shortfall).toBe(0);
        expect(convertQuantityBetweenUnits(500, "g", "kg")).toBe(0.5);
        expect(convertQuantityBetweenUnits(250, "ml", "L")).toBe(0.25);
        const plan = planFefoRecipeDeductions({
            baseServings: 100,
            targetServings: 200,
            ingredients: [
                { name: "Basmati Rice", quantity: 10, unit: "kg" }, // scaled = 20 kg
                { name: "Cumin Seeds", quantity: 500, unit: "g" }, // scaled = 1000 g = 1 kg
            ],
            inventoryItems: [
                {
                    id: "rice-late",
                    name: "Basmati Rice",
                    quantity: 25,
                    unit: "kg",
                    expiryDate: "2026-12-30",
                },
                {
                    id: "rice-soon",
                    name: "Basmati Rice",
                    quantity: 8,
                    unit: "kg",
                    expiryDate: "2026-11-28",
                },
                { id: "cumin-1", name: "Cumin Seeds", quantity: 0.6, unit: "kg", expiryDate: "2026-12-01" },
            ],
        });
        expect(plan.deductions).toEqual([
            {
                itemId: "rice-soon",
                itemName: "Basmati Rice",
                expiryDate: "2026-11-28",
                deductQty: 8,
                unit: "kg",
            },
            {
                itemId: "rice-late",
                itemName: "Basmati Rice",
                expiryDate: "2026-12-30",
                deductQty: 12,
                unit: "kg",
            },
            {
                itemId: "cumin-1",
                itemName: "Cumin Seeds",
                expiryDate: "2026-12-01",
                deductQty: 0.6,
                unit: "kg",
            },
        ]);
        expect(plan.shortfalls).toEqual([
            { ingredientName: "Cumin Seeds", shortfallQty: 0.4, unit: "kg" },
        ]);
    });
    it("enforces PO approval matrix, write-off thresholds, and 60s rotating QR dining tokens", () => {
        expect(evaluatePurchaseOrderApproval(950_000).tier).toBe("standard");
        expect(evaluatePurchaseOrderApproval(2_400_000).tier).toBe("mess_admin");
        expect(evaluatePurchaseOrderApproval(7_500_000).tier).toBe("executive_escalation");
        expect(canRoleApproveHighValuePO("store_keeper", 2_400_000)).toBe(false);
        expect(canRoleApproveHighValuePO("mess_admin", 2_400_000)).toBe(true);
        expect(canRoleApproveHighValuePO("mess_admin", 7_500_000)).toBe(false);
        expect(canRoleApproveHighValuePO("super_admin", 7_500_000)).toBe(true);
        expect(requiresWriteOffEscalation(200_000)).toBe(false);
        expect(requiresWriteOffEscalation(200_100)).toBe(true);
        const passA = generateDynamicDiningPassToken("21CS042", "NORTH", 1_700_000_010_000);
        const passSameWindow = generateDynamicDiningPassToken("21CS042", "NORTH", 1_700_000_025_000);
        const passNextWindow = generateDynamicDiningPassToken("21CS042", "NORTH", 1_700_000_070_000);
        expect(passA.token).toBe(passSameWindow.token);
        expect(passA.token).not.toBe(passNextWindow.token);
        expect(passA.expiresInSeconds).toBeGreaterThanOrEqual(1);
        expect(passA.expiresInSeconds).toBeLessThanOrEqual(60);
    });
    it("rejects oversized Gemini payloads (413) before parsing JSON and requires verified Firebase auth (401)", async () => {
        const oversized = await handleGeminiApiRequest(new Request("http://localhost:3000/api/gemini/chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ message: "X".repeat(70_000) }),
        }));
        expect(oversized?.status).toBe(413);
        const unauth = await handleGeminiApiRequest(new Request("http://localhost:3000/api/gemini/chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ message: "Hello" }),
        }));
        expect(unauth?.status).toBe(401);
    });
    it("verifies RS256 Firebase ID tokens with signature, audience, issuer, expiry, and email_verified", async () => {
        // Generate ephemeral test RSA keypair + self-signed cert in test via openssl? No, generateKeyPairSync + sign/verify check:
        // Use Node's crypto.generateKeyPairSync and mock fetch of Google certs with publicKey PEM (createVerify accepts SPKI public key PEM as well as X509 cert!).
        const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
            modulusLength: 2048,
            publicKeyEncoding: { type: "spki", format: "pem" },
            privateKeyEncoding: { type: "pkcs8", format: "pem" },
        });
        vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ "kid-test-1": publicKey }), {
            status: 200,
            headers: { "content-type": "application/json", "cache-control": "max-age=300" },
        }));
        const nowSec = Math.floor(Date.now() / 1000);
        const makeJwt = (payloadOverrides) => {
            const header = base64Url(JSON.stringify({ alg: "RS256", kid: "kid-test-1", typ: "JWT" }));
            const payload = base64Url(JSON.stringify({
                aud: firebaseConfig.projectId,
                iss: `https://securetoken.google.com/${firebaseConfig.projectId}`,
                sub: "user-123",
                email: "chef@campus.edu",
                email_verified: true,
                iat: nowSec - 10,
                auth_time: nowSec - 10,
                exp: nowSec + 300,
                ...payloadOverrides,
            }));
            const signer = crypto.createSign("RSA-SHA256");
            signer.update(`${header}.${payload}`);
            signer.end();
            const sig = base64Url(signer.sign(privateKey));
            return `${header}.${payload}.${sig}`;
        };
        const validRes = await verifyFirebaseIdToken(makeJwt({}));
        expect(validRes.ok).toBe(true);
        if (validRes.ok) {
            expect(validRes.user.uid).toBe("user-123");
            expect(validRes.user.email).toBe("chef@campus.edu");
        }
        const unverifiedRes = await verifyFirebaseIdToken(makeJwt({ email_verified: false }));
        expect(unverifiedRes.ok).toBe(false);
        const expiredRes = await verifyFirebaseIdToken(makeJwt({ exp: nowSec - 5 }));
        expect(expiredRes.ok).toBe(false);
        const wrongAudRes = await verifyFirebaseIdToken(makeJwt({ aud: "other-project" }));
        expect(wrongAudRes.ok).toBe(false);
    });
});
