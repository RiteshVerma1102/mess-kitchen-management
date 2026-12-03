import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { canModifyMealSelection, computeMonthlyMessBillPaise, generateDynamicDiningPassToken, validateLeaveDateRange, } from "../JavaScript/lib/domain/mess-ops.js";
import { evaluateLeaveRebateEligibility } from "../JavaScript/lib/domain/feedback-ops.js";
describe("FoodFlow Mobile Operations, QR Pass Token & PWA Suite", () => {
    it("generateDynamicDiningPassToken creates valid 60s rotating pass token", () => {
        const t1 = generateDynamicDiningPassToken("ST-101", "HALL-A", 1700000000000);
        expect(typeof t1.token).toBe("string");
        expect(t1.token.startsWith("FF-")).toBe(true);
        expect(t1.expiresInSeconds).toBeGreaterThanOrEqual(0);
        expect(t1.expiresInSeconds).toBeLessThanOrEqual(60);
        // Same window produces same token
        const t2 = generateDynamicDiningPassToken("ST-101", "HALL-A", 1700000005000);
        expect(t1.token).toBe(t2.token);
        // Next window produces rotated token
        const t3 = generateDynamicDiningPassToken("ST-101", "HALL-A", 1700000060000);
        expect(t1.token).not.toBe(t3.token);
    });
    it("FFPASS QR format correctly parses payload with student code and token", () => {
        const studentCode = "ST-101";
        const hallCode = "HALL-A";
        const nowMs = 1700000000000;
        const pass = generateDynamicDiningPassToken(studentCode, hallCode, nowMs);
        const qrPayload = `FFPASS:${studentCode}:${pass.token}`;
        expect(qrPayload.startsWith("FFPASS:")).toBe(true);
        const parts = qrPayload.split(":");
        expect(parts.length).toBe(3);
        expect(parts[1]).toBe(studentCode);
        expect(parts[2]).toBe(pass.token);
    });
    it("canModifyMealSelection respects cut-off deadlines", () => {
        // Lunch cutoff is 09:00 IST on service date
        // 08:00 IST on same date -> allowed
        const beforeLunch = new Date("2026-05-15T08:00:00+05:30");
        const checkBefore = canModifyMealSelection("lunch", "2026-05-15", beforeLunch);
        expect(checkBefore.allowed).toBe(true);
        // 10:00 IST on same date -> locked
        const afterLunch = new Date("2026-05-15T10:00:00+05:30");
        const checkAfter = canModifyMealSelection("lunch", "2026-05-15", afterLunch);
        expect(checkAfter.allowed).toBe(false);
        expect(checkAfter.cutoffIstLabel).toContain("09:00");
    });
    it("evaluateLeaveRebateEligibility enforces min consecutive days and per-day rebate", () => {
        // 2 days with 3-day minimum -> not eligible
        const belowMin = evaluateLeaveRebateEligibility({
            days: 2,
            minRebateDays: 3,
            perDayRebatePaise: 8500,
        });
        expect(belowMin.rebateEligible).toBe(false);
        expect(belowMin.rebatePaise).toBe(0);
        // 4 days with 3-day minimum -> eligible for 4 * 8500 = 34000 paise
        const aboveMin = evaluateLeaveRebateEligibility({
            days: 4,
            minRebateDays: 3,
            perDayRebatePaise: 8500,
        });
        expect(aboveMin.rebateEligible).toBe(true);
        expect(aboveMin.rebatePaise).toBe(34000);
    });
    it("validateLeaveDateRange prevents invalid or inverted date ranges", () => {
        expect(validateLeaveDateRange("2026-06-10", "2026-06-08").valid).toBe(false);
        expect(validateLeaveDateRange("2026-06-10", "2026-06-10").valid).toBe(true);
        expect(validateLeaveDateRange("2026-06-10", "2026-06-15").days).toBe(6);
    });
    it("computeMonthlyMessBillPaise computes accurate paise bill with GST", () => {
        const bill = computeMonthlyMessBillPaise({
            planMonthlyPaise: 420000,
            daysInMonth: 30,
            activeDays: 30,
            approvedLeaveDays: 5,
            perDayRebatePaise: 8500,
            guestMealCount: 2,
            guestMealUnitPaise: 9000,
            gstRateBps: 500, // 5%
        });
        // Base = 420000
        // Rebate = 5 * 8500 = 42500
        // Guests = 2 * 9000 = 18000
        // Net taxable = 420000 - 42500 + 18000 = 395500
        // GST 5% of 395500 = 19775
        // Total = 395500 + 19775 = 415275
        expect(bill.leaveRebatePaise).toBe(42500);
        expect(bill.guestChargesPaise).toBe(18000);
        expect(bill.taxableSubtotalPaise).toBe(395500);
        expect(bill.gstPaise).toBe(19775);
        expect(bill.totalPayablePaise).toBe(415275);
    });
    it("PWA manifest exists, has valid JSON, and icon files exist", () => {
        const manifestPath = path.resolve(process.cwd(), "public/manifest.webmanifest");
        expect(fs.existsSync(manifestPath)).toBe(true);
        const raw = fs.readFileSync(manifestPath, "utf-8");
        const manifest = JSON.parse(raw);
        expect(manifest.id).toBe("in.foodflow.app");
        expect(manifest.display).toBe("standalone");
        expect(manifest.theme_color).toBe("#0B5D55");
        expect(Array.isArray(manifest.icons) && manifest.icons.length >= 3).toBe(true);
        for (const icon of manifest.icons) {
            const iconFile = path.resolve(process.cwd(), "public", icon.src.replace(/^\//, ""));
            expect(fs.existsSync(iconFile)).toBe(true);
        }
    });
});
