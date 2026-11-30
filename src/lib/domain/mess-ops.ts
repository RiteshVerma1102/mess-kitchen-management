export type PdfRole =
  | "super_admin"
  | "mess_admin"
  | "kitchen_head"
  | "store_keeper"
  | "accountant"
  | "warden"
  | "counter_staff"
  | "student";

export type MealSlot = "breakfast" | "lunch" | "snacks" | "dinner";

export interface FinancialSummary {
  totalPayablePaise: number;
  ingredientCostPaise: number;
  wasteCostPaise: number;
  gstPaise: number;
}

export interface RedactedFinancialSummary {
  visible: boolean;
  totalPayablePaise: number | null;
  ingredientCostPaise: number | null;
  wasteCostPaise: number | null;
  gstPaise: number | null;
  notice?: string;
}

const FINANCIAL_ROLES = new Set<PdfRole>(["super_admin", "mess_admin", "accountant"]);

export function canRoleViewFinancials(role: PdfRole): boolean {
  return FINANCIAL_ROLES.has(role);
}

export function canRoleApproveHighValuePO(role: PdfRole, totalPaise: number): boolean {
  if (totalPaise < 0 || !Number.isFinite(totalPaise)) return false;
  if (totalPaise <= 1_000_000) {
    return role === "super_admin" || role === "mess_admin" || role === "store_keeper";
  }
  if (totalPaise <= 5_000_000) {
    return role === "super_admin" || role === "mess_admin";
  }
  return role === "super_admin";
}

export function evaluatePurchaseOrderApproval(totalPaise: number): {
  tier: "standard" | "mess_admin" | "executive_escalation";
  approverLabel: string;
} {
  if (totalPaise <= 1_000_000) {
    return { tier: "standard", approverLabel: "Store Keeper or Mess Admin (<= Rs. 10,000)" };
  }
  if (totalPaise <= 5_000_000) {
    return { tier: "mess_admin", approverLabel: "Mess Admin sign-off (Rs. 10,001 - Rs. 50,000)" };
  }
  return {
    tier: "executive_escalation",
    approverLabel: "Super Admin + Finance dual sign-off (> Rs. 50,000)",
  };
}

export function requiresWriteOffEscalation(writeOffPaise: number): boolean {
  return writeOffPaise > 200_000;
}

export function redactFinancialsForRole(
  role: PdfRole,
  summary: FinancialSummary,
): RedactedFinancialSummary {
  if (canRoleViewFinancials(role)) {
    return {
      visible: true,
      ...summary,
    };
  }
  return {
    visible: false,
    totalPayablePaise: null,
    ingredientCostPaise: null,
    wasteCostPaise: null,
    gstPaise: null,
    notice:
      role === "warden"
        ? "Financial figures are redacted for the Warden role (counts, feedback, and meal operations remain accessible)."
        : "Financial figures restricted for this role.",
  };
}

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export function toISTParts(date: Date): {
  dateKey: string;
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
} {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  return {
    dateKey: `${year}-${month}-${day}`,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function formatISTDateKey(date: Date): string {
  return toISTParts(date).dateKey;
}

function parseDateKeyUTCStart(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid IST dateKey: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Midnight IST expressed in UTC ms
  return Date.UTC(year, month - 1, day, 0, 0, 0) - IST_OFFSET_MS;
}

/** Cut-off timestamp in UTC epoch ms for modifying a given meal slot on an IST dateKey. */
export function getMealCutoffEpochMs(mealType: MealSlot, serviceDateIST: string): number {
  const midnightIstUtcMs = parseDateKeyUTCStart(serviceDateIST);
  switch (mealType) {
    case "breakfast":
      // 21:00 IST on the previous day (-3 hours from midnight)
      return midnightIstUtcMs - 3 * 60 * 60 * 1000;
    case "lunch":
      // 09:00 IST on service date
      return midnightIstUtcMs + 9 * 60 * 60 * 1000;
    case "snacks":
      // 14:00 IST on service date
      return midnightIstUtcMs + 14 * 60 * 60 * 1000;
    case "dinner":
      // 16:30 IST on service date
      return midnightIstUtcMs + (16 * 60 + 30) * 60 * 1000;
  }
}

export function canModifyMealSelection(
  mealType: MealSlot,
  serviceDateIST: string,
  now: Date = new Date(),
): { allowed: boolean; cutoffIstLabel: string; minutesRemaining: number } {
  const cutoffMs = getMealCutoffEpochMs(mealType, serviceDateIST);
  const diffMs = cutoffMs - now.getTime();
  const cutoffLabels: Record<MealSlot, string> = {
    breakfast: "21:00 IST (prev day)",
    lunch: "09:00 IST",
    snacks: "14:00 IST",
    dinner: "16:30 IST",
  };
  return {
    allowed: diffMs > 0,
    cutoffIstLabel: cutoffLabels[mealType],
    minutesRemaining: Math.max(0, Math.floor(diffMs / 60000)),
  };
}

export function computeEffectiveAttendanceCount(params: {
  bookedCount: number;
  skippedCount: number;
  guestCount: number;
}): number {
  const booked = Math.max(0, Math.round(params.bookedCount));
  const skipped = Math.max(0, Math.min(booked, Math.round(params.skippedCount)));
  const guests = Math.max(0, Math.round(params.guestCount));
  return booked - skipped + guests;
}

export interface MonthlyBillInput {
  planMonthlyPaise: number;
  daysInMonth: number;
  activeDays: number;
  approvedLeaveDays: number;
  perDayRebatePaise: number;
  guestMealCount: number;
  guestMealUnitPaise: number;
  creditNotesPaise?: number;
  debitNotesPaise?: number;
  lateFeePaise?: number;
  gstRateBps?: number;
}

export interface MonthlyBillBreakdown {
  baseProratedPaise: number;
  leaveRebatePaise: number;
  guestChargesPaise: number;
  creditNotesPaise: number;
  debitNotesPaise: number;
  lateFeePaise: number;
  taxableSubtotalPaise: number;
  gstPaise: number;
  totalPayablePaise: number;
}

export function computeMonthlyMessBillPaise(input: MonthlyBillInput): MonthlyBillBreakdown {
  const safeDaysInMonth = Math.max(1, Math.round(input.daysInMonth));
  const safeActiveDays = Math.max(0, Math.min(safeDaysInMonth, Math.round(input.activeDays)));
  const safeLeaveDays = Math.max(0, Math.min(safeActiveDays, Math.round(input.approvedLeaveDays)));
  const safeGuests = Math.max(0, Math.round(input.guestMealCount));

  const baseProratedPaise = Math.round((input.planMonthlyPaise * safeActiveDays) / safeDaysInMonth);
  const leaveRebatePaise = safeLeaveDays * Math.max(0, Math.round(input.perDayRebatePaise));
  const guestChargesPaise = safeGuests * Math.max(0, Math.round(input.guestMealUnitPaise));
  const creditNotesPaise = Math.max(0, Math.round(input.creditNotesPaise ?? 0));
  const debitNotesPaise = Math.max(0, Math.round(input.debitNotesPaise ?? 0));
  const lateFeePaise = Math.max(0, Math.round(input.lateFeePaise ?? 0));
  const gstRateBps = Math.max(0, Math.round(input.gstRateBps ?? 0));

  const rawTaxable =
    baseProratedPaise -
    leaveRebatePaise +
    guestChargesPaise +
    debitNotesPaise +
    lateFeePaise -
    creditNotesPaise;
  const taxableSubtotalPaise = Math.max(0, rawTaxable);
  const gstPaise = Math.round((taxableSubtotalPaise * gstRateBps) / 10_000);
  const totalPayablePaise = taxableSubtotalPaise + gstPaise;

  return {
    baseProratedPaise,
    leaveRebatePaise,
    guestChargesPaise,
    creditNotesPaise,
    debitNotesPaise,
    lateFeePaise,
    taxableSubtotalPaise,
    gstPaise,
    totalPayablePaise,
  };
}

export interface RecipeIngredientSpec {
  name: string;
  baseQty: number;
  unit: string;
  yieldPercent?: number;
}

export interface ScaledIngredientResult {
  name: string;
  netRequiredQty: number;
  grossPurchaseQty: number;
  unit: string;
  yieldPercent: number;
}

export function scaleRecipeIngredients(params: {
  baseServings: number;
  targetServings: number;
  ingredients: RecipeIngredientSpec[];
}): ScaledIngredientResult[] {
  const safeBase = Math.max(1, params.baseServings);
  const safeTarget = Math.max(0, params.targetServings);
  const factor = safeTarget / safeBase;

  return params.ingredients.map((item) => {
    const yieldPct = Math.min(100, Math.max(10, item.yieldPercent ?? 100));
    const netRequiredQty = Math.round(item.baseQty * factor * 1000) / 1000;
    const grossPurchaseQty = Math.round((netRequiredQty / (yieldPct / 100)) * 1000) / 1000;
    return {
      name: item.name,
      netRequiredQty,
      grossPurchaseQty,
      unit: item.unit,
      yieldPercent: yieldPct,
    };
  });
}

export interface StockBatch {
  batchId: string;
  quantity: number;
  expiryDate: string | null;
}

export interface FefoAllocationResult {
  allocations: { batchId: string; deducted: number; expiryDate: string | null }[];
  totalAllocated: number;
  shortfall: number;
}

export function allocateFefoBatches(
  batches: readonly StockBatch[],
  requiredQty: number,
): FefoAllocationResult {
  let remaining = Math.max(0, requiredQty);
  const sorted = [...batches]
    .filter((b) => b.quantity > 0)
    .sort((a, b) => {
      if (!a.expiryDate && !b.expiryDate) return 0;
      if (!a.expiryDate) return 1;
      if (!b.expiryDate) return -1;
      return a.expiryDate.localeCompare(b.expiryDate);
    });

  const allocations: { batchId: string; deducted: number; expiryDate: string | null }[] = [];
  let totalAllocated = 0;

  for (const batch of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    if (take > 0) {
      allocations.push({
        batchId: batch.batchId,
        deducted: Math.round(take * 1000) / 1000,
        expiryDate: batch.expiryDate,
      });
      totalAllocated = Math.round((totalAllocated + take) * 1000) / 1000;
      remaining = Math.round((remaining - take) * 1000) / 1000;
    }
  }

  return {
    allocations,
    totalAllocated,
    shortfall: Math.max(0, Math.round(remaining * 1000) / 1000),
  };
}

export interface FefoInventoryCandidate {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  expiryDate: string | null;
}

export interface FefoPlannedBatchDeduction {
  itemId: string;
  itemName: string;
  expiryDate: string | null;
  deductQty: number;
  unit: string;
}

export interface FefoRecipePlanResult {
  deductions: FefoPlannedBatchDeduction[];
  shortfalls: { ingredientName: string; shortfallQty: number; unit: string }[];
}

function normalizeUnitFamily(raw: string): {
  canonical: "kg" | "l" | "unit";
  factorToCanonical: number;
} {
  const u = raw.trim().toLowerCase();
  if (u === "g" || u === "gm" || u === "gms" || u === "gram" || u === "grams") {
    return { canonical: "kg", factorToCanonical: 0.001 };
  }
  if (u === "kg" || u === "kgs" || u === "kilogram" || u === "kilograms") {
    return { canonical: "kg", factorToCanonical: 1 };
  }
  if (u === "ml" || u === "milliliter" || u === "milliliters") {
    return { canonical: "l", factorToCanonical: 0.001 };
  }
  if (
    u === "l" ||
    u === "ltr" ||
    u === "liter" ||
    u === "liters" ||
    u === "litre" ||
    u === "litres"
  ) {
    return { canonical: "l", factorToCanonical: 1 };
  }
  return { canonical: "unit", factorToCanonical: 1 };
}

export function convertQuantityBetweenUnits(qty: number, fromUnit: string, toUnit: string): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const from = normalizeUnitFamily(fromUnit);
  const to = normalizeUnitFamily(toUnit);
  if (from.canonical !== to.canonical) return qty;
  const inCanonical = qty * from.factorToCanonical;
  return Math.round((inCanonical / to.factorToCanonical) * 1000) / 1000;
}

export function planFefoRecipeDeductions(params: {
  ingredients: readonly { name: string; quantity: number; unit: string }[];
  inventoryItems: readonly FefoInventoryCandidate[];
  baseServings?: number;
  targetServings?: number;
}): FefoRecipePlanResult {
  const safeBase = Math.max(1, params.baseServings ?? 1);
  const scaleFactor =
    params.targetServings !== undefined && params.targetServings > 0
      ? params.targetServings / safeBase
      : 1;

  const remainingByItemId = new Map<string, number>();
  for (const inv of params.inventoryItems) {
    remainingByItemId.set(inv.id, Math.max(0, inv.quantity));
  }

  const deductionsByItemId = new Map<string, FefoPlannedBatchDeduction>();
  const shortfalls: { ingredientName: string; shortfallQty: number; unit: string }[] = [];

  for (const ing of params.ingredients) {
    const needle = ing.name.trim().toLowerCase();
    if (!needle || !Number.isFinite(ing.quantity) || ing.quantity <= 0) continue;

    const matchingBatches = params.inventoryItems.filter((inv) => {
      const invName = inv.name.trim().toLowerCase();
      return (
        (remainingByItemId.get(inv.id) ?? 0) > 0 &&
        (invName.includes(needle) || needle.includes(invName))
      );
    });

    if (matchingBatches.length === 0) continue;

    const targetUnit = matchingBatches[0]!.unit;
    const rawRequired = ing.quantity * scaleFactor;
    const requiredInBatchUnit = convertQuantityBetweenUnits(rawRequired, ing.unit, targetUnit);

    const fefoInput: StockBatch[] = matchingBatches.map((b) => ({
      batchId: b.id,
      quantity: remainingByItemId.get(b.id) ?? 0,
      expiryDate: b.expiryDate,
    }));

    const allocated = allocateFefoBatches(fefoInput, requiredInBatchUnit);
    for (const alloc of allocated.allocations) {
      const matched = matchingBatches.find((b) => b.id === alloc.batchId);
      if (!matched || alloc.deducted <= 0) continue;
      remainingByItemId.set(
        matched.id,
        Math.max(
          0,
          Math.round(((remainingByItemId.get(matched.id) ?? 0) - alloc.deducted) * 1000) / 1000,
        ),
      );
      const prev = deductionsByItemId.get(matched.id);
      if (prev) {
        prev.deductQty = Math.round((prev.deductQty + alloc.deducted) * 1000) / 1000;
      } else {
        deductionsByItemId.set(matched.id, {
          itemId: matched.id,
          itemName: matched.name,
          expiryDate: matched.expiryDate,
          deductQty: alloc.deducted,
          unit: matched.unit,
        });
      }
    }

    if (allocated.shortfall > 0) {
      shortfalls.push({
        ingredientName: ing.name.trim(),
        shortfallQty: allocated.shortfall,
        unit: targetUnit,
      });
    }
  }

  return {
    deductions: [...deductionsByItemId.values()],
    shortfalls,
  };
}

export function generateDynamicDiningPassToken(
  studentCode: string,
  hallCode: string,
  nowMs: number = Date.now(),
): { token: string; expiresInSeconds: number; windowIndex: number } {
  const windowSeconds = 60;
  const epochSeconds = Math.floor(nowMs / 1000);
  const windowIndex = Math.floor(epochSeconds / windowSeconds);
  const expiresInSeconds = windowSeconds - (epochSeconds % windowSeconds);

  const seed = `${studentCode.toUpperCase()}:${hallCode.toUpperCase()}:${windowIndex}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const digest = (hash >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
  const cleanStudent =
    studentCode
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 8) || "STU";
  return {
    token: `FF-${cleanStudent}-${digest}`,
    expiresInSeconds,
    windowIndex,
  };
}

export function validateLeaveDateRange(
  startDate: string,
  endDate: string,
): { valid: true; days: number } | { valid: false; error: string } {
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(startDate) || !isoRegex.test(endDate)) {
    return { valid: false, error: "Please select valid start and end dates." };
  }
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { valid: false, error: "Invalid calendar date selected." };
  }
  if (endMs < startMs) {
    return {
      valid: false,
      error: "End date must be on or after the start date.",
    };
  }
  const days = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
  if (days > 180) {
    return { valid: false, error: "Single leave request cannot exceed 180 days." };
  }
  return { valid: true, days };
}

export function computeLeaveOverlapDaysInMonth(
  startDate: string,
  endDate: string,
  monthKey: string,
): number {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return 0;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const monthStartMs = Date.UTC(year, month - 1, 1);
  const monthEndMs = Date.UTC(year, month, 0);

  const range = validateLeaveDateRange(startDate, endDate);
  if (!range.valid) return 0;

  const leaveStartMs = Date.parse(`${startDate}T00:00:00Z`);
  const leaveEndMs = Date.parse(`${endDate}T00:00:00Z`);
  const overlapStart = Math.max(monthStartMs, leaveStartMs);
  const overlapEnd = Math.min(monthEndMs, leaveEndMs);
  if (overlapEnd < overlapStart) return 0;
  return Math.round((overlapEnd - overlapStart) / (24 * 60 * 60 * 1000)) + 1;
}

export function computeInvoiceBillFields(params: {
  monthlyFeePaise: number;
  perDayRebatePaise: number;
  guestMealUnitPaise: number;
  approvedLeaveDaysInMonth: number;
  guestPlatesInMonth: number;
  existingPaidPaise?: number;
}): {
  baseProratedPaise: number;
  leaveRebatePaise: number;
  guestChargesPaise: number;
  gstPaise: number;
  totalPayablePaise: number;
  paidPaise: number;
  status: "unpaid" | "partial" | "paid";
} {
  const baseProratedPaise = Math.max(0, Math.round(params.monthlyFeePaise || 420000));
  const leaveRebatePaise = Math.min(
    baseProratedPaise,
    Math.max(0, Math.round(params.approvedLeaveDaysInMonth * (params.perDayRebatePaise || 8500))),
  );
  const guestChargesPaise = Math.max(
    0,
    Math.round(params.guestPlatesInMonth * (params.guestMealUnitPaise || 9000)),
  );
  const subtotalPaise = Math.max(0, baseProratedPaise - leaveRebatePaise + guestChargesPaise);
  const gstPaise = Math.round(subtotalPaise * 0.05);
  const totalPayablePaise = subtotalPaise + gstPaise;

  const paidPaise = Math.max(0, Math.round(params.existingPaidPaise ?? 0));
  const status: "unpaid" | "partial" | "paid" =
    paidPaise >= totalPayablePaise ? "paid" : paidPaise > 0 ? "partial" : "unpaid";

  return {
    baseProratedPaise,
    leaveRebatePaise,
    guestChargesPaise,
    gstPaise,
    totalPayablePaise,
    paidPaise,
    status,
  };
}
