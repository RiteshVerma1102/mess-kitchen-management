import { describe, expect, it } from "vitest";
import { canModifyMealSelection, computeMonthlyMessBillPaise } from "../JavaScript/lib/domain/mess-ops.js";
import { canRoleWriteCollection, isPageAllowedForRole } from "../JavaScript/lib/domain/workspace-types.js";
describe("Role Permissions, IST Meal Cut-offs & Mess Billing Math", () => {
    it("enforces page & collection permissions across all 6 workspace roles", () => {
        expect(isPageAllowedForRole("billing", "admin")).toBe(true);
        expect(isPageAllowedForRole("billing", "accountant")).toBe(true);
        expect(isPageAllowedForRole("billing", "student")).toBe(true);
        expect(isPageAllowedForRole("billing", "kitchen_head")).toBe(false);
        expect(isPageAllowedForRole("kitchen", "kitchen_head")).toBe(true);
        expect(isPageAllowedForRole("kitchen", "store_keeper")).toBe(false);
        expect(isPageAllowedForRole("purchasing", "store_keeper")).toBe(true);
        expect(canRoleWriteCollection("kitchen_head", "donationLogs")).toBe(true);
        expect(canRoleWriteCollection("store_keeper", "donationLogs")).toBe(true);
        expect(canRoleWriteCollection("accountant", "invoices")).toBe(true);
        expect(canRoleWriteCollection("student", "invoices")).toBe(false);
        expect(canRoleWriteCollection("student", "bookings")).toBe(true);
        expect(canRoleWriteCollection("warden", "leaveRequests")).toBe(true);
    });
    it("locks meal skip/guest edits after IST cut-off window", () => {
        // Lunch cut-off is 09:00 IST (03:30 UTC) on serviceDate
        const beforeLunchCutoff = new Date("2026-08-15T03:15:00Z"); // 08:45 IST
        const afterLunchCutoff = new Date("2026-08-15T03:45:00Z"); // 09:15 IST
        expect(canModifyMealSelection("lunch", "2026-08-15", beforeLunchCutoff).allowed).toBe(true);
        expect(canModifyMealSelection("lunch", "2026-08-15", afterLunchCutoff).allowed).toBe(false);
        // Breakfast cut-off is 21:00 IST previous day (15:30 UTC on day-1)
        const beforeBfastCutoff = new Date("2026-08-14T15:00:00Z");
        const afterBfastCutoff = new Date("2026-08-14T16:00:00Z");
        expect(canModifyMealSelection("breakfast", "2026-08-15", beforeBfastCutoff).allowed).toBe(true);
        expect(canModifyMealSelection("breakfast", "2026-08-15", afterBfastCutoff).allowed).toBe(false);
    });
    it("computes monthly mess invoice in integer paise with rebates, guests, and 5% GST", () => {
        const bill = computeMonthlyMessBillPaise({
            planMonthlyPaise: 420_000,
            daysInMonth: 30,
            activeDays: 30,
            approvedLeaveDays: 4,
            perDayRebatePaise: 8_500,
            guestMealCount: 2,
            guestMealUnitPaise: 9_000,
            gstRateBps: 500,
        });
        expect(bill.baseProratedPaise).toBe(420_000);
        expect(bill.leaveRebatePaise).toBe(34_000);
        expect(bill.guestChargesPaise).toBe(18_000);
        expect(bill.taxableSubtotalPaise).toBe(404_000);
        expect(bill.gstPaise).toBe(20_200);
        expect(bill.totalPayablePaise).toBe(424_200);
    });
});
