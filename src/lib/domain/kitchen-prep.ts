export type DayAdjustmentType = "regular" | "campus_holiday" | "exam_day" | "campus_fest";

export type MealSlotLabel = "Breakfast" | "Lunch" | "Snacks" | "Dinner";

export interface DayAdjustmentOption {
  id: DayAdjustmentType;
  label: string;
  labelHi: string;
  multiplier: number;
  description: string;
}

export const DAY_ADJUSTMENT_OPTIONS: readonly DayAdjustmentOption[] = [
  {
    id: "regular",
    label: "Regular academic day",
    labelHi: "सामान्य शैक्षणिक दिवस",
    multiplier: 1.0,
    description: "Standard 100% campus turnout baseline.",
  },
  {
    id: "campus_holiday",
    label: "Campus holiday",
    labelHi: "कैंपस अवकाश",
    multiplier: 0.65,
    description: "35% turnout reduction for non-instructional campus holidays.",
  },
  {
    id: "exam_day",
    label: "Exam day",
    labelHi: "परीक्षा दिवस",
    multiplier: 1.12,
    description: "12% higher hostel dining turnout during examinations.",
  },
  {
    id: "campus_fest",
    label: "Campus fest",
    labelHi: "कैंपस उत्सव",
    multiplier: 1.25,
    description: "25% extra turnout & visiting guests for campus events.",
  },
] as const;

export function getDayAdjustmentMultiplier(mode: DayAdjustmentType): number {
  return DAY_ADJUSTMENT_OPTIONS.find((o) => o.id === mode)?.multiplier ?? 1.0;
}

export function getDayAdjustmentLabel(mode: DayAdjustmentType): string {
  return DAY_ADJUSTMENT_OPTIONS.find((o) => o.id === mode)?.label ?? "Regular academic day";
}

export interface PrepRecipeIngredient {
  name: string;
  quantity: number;
  unit: string;
}

export interface PrepRecipeSpec {
  name: string;
  servings: number;
  ingredients: PrepRecipeIngredient[];
}

export interface PrepInventorySpec {
  name: string;
  quantity: number;
  unit: string;
}

export interface PrepIngredientLine {
  ingredientName: string;
  unit: string;
  per100PortionsQty: number;
  exactRawQty: number;
  roundedPrepQty: number;
  onHandQty: number;
  toIssueQty: number;
  shortfallQty: number;
  formulaText: string;
}

export interface MealPrepCalculation {
  serviceDate: string;
  mealType: MealSlotLabel;
  menuTitle: string;
  dayAdjustment: DayAdjustmentType;
  dayMultiplier: number;
  historyStatus: "forecast_override" | "historical" | "planned" | "baseline" | "zero_diners";
  baseDiners: number;
  expectedDiners: number;
  bufferPercent: number;
  bufferPortions: number;
  recommendedPortions: number;
  roundingStepKg: number;
  rawIngredients: PrepIngredientLine[];
  primaryRiceLine: PrepIngredientLine | null;
}

const BASELINE_MEAL_TURNOUT: Record<MealSlotLabel, number> = {
  Breakfast: 0.68,
  Lunch: 0.88,
  Snacks: 0.42,
  Dinner: 0.84,
};

export function roundKitchenWeight(qty: number, step = 0.5): number {
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const safeStep = step > 0 ? step : 0.5;
  if (qty < 1) {
    return Math.round(qty * 10) / 10;
  }
  return Math.round(qty / safeStep) * safeStep;
}

export function computeMealPrepCalculation(params: {
  serviceDate: string;
  mealType: MealSlotLabel;
  menuTitle: string;
  dishes: readonly string[];
  explicitExpectedDiners?: number | null;
  forecastDiners?: number | null;
  historicalDinersAvg?: number | null;
  enrolledStudentsCount: number;
  dayAdjustment?: DayAdjustmentType;
  bufferPercent?: number;
  roundingStepKg?: number;
  recipes: readonly PrepRecipeSpec[];
  inventoryItems: readonly PrepInventorySpec[];
}): MealPrepCalculation {
  const {
    serviceDate,
    mealType,
    menuTitle,
    dishes,
    explicitExpectedDiners,
    forecastDiners,
    historicalDinersAvg,
    enrolledStudentsCount,
    dayAdjustment = "regular",
    bufferPercent = 8,
    roundingStepKg = 0.5,
    recipes,
    inventoryItems,
  } = params;

  const multiplier = getDayAdjustmentMultiplier(dayAdjustment);

  let baseDiners = 0;
  let historyStatus: MealPrepCalculation["historyStatus"] = "baseline";

  if (forecastDiners !== undefined && forecastDiners !== null && forecastDiners >= 0) {
    baseDiners = Math.round(forecastDiners);
    historyStatus = "forecast_override";
  } else if (
    explicitExpectedDiners !== undefined &&
    explicitExpectedDiners !== null &&
    explicitExpectedDiners >= 0
  ) {
    baseDiners = Math.round(explicitExpectedDiners);
    historyStatus = "planned";
  } else if (historicalDinersAvg && historicalDinersAvg > 0) {
    baseDiners = Math.round(historicalDinersAvg);
    historyStatus = "historical";
  } else {
    const enrolled = Math.max(0, Math.round(enrolledStudentsCount));
    baseDiners = Math.round(enrolled * (BASELINE_MEAL_TURNOUT[mealType] ?? 0.8));
    historyStatus = "baseline";
  }

  // If explicit forecast/plan is already zero, keep zero diners and zero ingredients cleanly.
  const expectedDiners =
    baseDiners === 0
      ? 0
      : Math.max(
          0,
          Math.round(baseDiners * (historyStatus === "forecast_override" ? 1 : multiplier)),
        );

  if (expectedDiners === 0) {
    historyStatus = "zero_diners";
  }

  const safeBufferPct = Math.max(0, Math.min(30, bufferPercent));
  const bufferPortions =
    expectedDiners === 0 ? 0 : Math.round((expectedDiners * safeBufferPct) / 100);
  const recommendedPortions = expectedDiners + bufferPortions;

  const textPool = `${menuTitle} ${dishes.join(" ")}`.toLowerCase();
  const needMap = new Map<string, { exactQty: number; per100: number; unit: string }>();

  for (const recipe of recipes) {
    const cleanRecipeName = recipe.name.trim().toLowerCase();
    const words = cleanRecipeName.split(/\s+/).filter((w) => w.length >= 3);
    const matched =
      textPool.includes(cleanRecipeName) || words.some((word) => textPool.includes(word));
    if (!matched) continue;

    const baseServings = Math.max(1, recipe.servings);
    const factor = recommendedPortions / baseServings;
    const per100Factor = 100 / baseServings;

    for (const ing of recipe.ingredients) {
      const key = ing.name.trim().toLowerCase();
      const prev = needMap.get(key) ?? { exactQty: 0, per100: 0, unit: ing.unit };
      needMap.set(key, {
        exactQty: prev.exactQty + ing.quantity * factor,
        per100: prev.per100 + ing.quantity * per100Factor,
        unit: prev.unit || ing.unit,
      });
    }
  }

  const rawIngredients: PrepIngredientLine[] = [...needMap.entries()].map(([key, req]) => {
    const stockMatch = inventoryItems.find(
      (inv) =>
        inv.name.trim().toLowerCase().includes(key) || key.includes(inv.name.trim().toLowerCase()),
    );
    const exactRawQty = Math.round(req.exactQty * 100) / 100;
    const roundedPrepQty = roundKitchenWeight(exactRawQty, roundingStepKg);
    const onHandQty = stockMatch ? Math.round(stockMatch.quantity * 100) / 100 : 0;
    const toIssueQty = Math.round(Math.min(roundedPrepQty, onHandQty) * 100) / 100;
    const shortfallQty = Math.round(Math.max(0, roundedPrepQty - onHandQty) * 100) / 100;
    const per100PortionsQty = Math.round(req.per100 * 100) / 100;
    const unit = stockMatch?.unit ?? req.unit;
    const perPortion = per100PortionsQty / 100;
    const perPortionGrams = Math.round(perPortion * 1000);
    const exactGrams = Math.round(exactRawQty * 1000);
    const perPortionLabel =
      unit === "kg"
        ? `${perPortionGrams} g (${perPortion.toFixed(3)} kg)`
        : `${perPortion.toFixed(3)} ${unit}`;
    const exactLabel =
      unit === "kg"
        ? `${exactRawQty.toFixed(2)} kg (${exactGrams.toLocaleString("en-IN")} g)`
        : `${exactRawQty.toFixed(2)} ${unit}`;
    const formulaText =
      recommendedPortions === 0
        ? `0 cooked portions × ${perPortionLabel}/portion = 0 ${unit}`
        : `${recommendedPortions} cooked portions × ${perPortionLabel}/portion = ${exactLabel} (prep batch: ${roundedPrepQty} ${unit})`;

    return {
      ingredientName: stockMatch?.name ?? key.replace(/\b\w/g, (m) => m.toUpperCase()),
      unit,
      per100PortionsQty,
      exactRawQty,
      roundedPrepQty,
      onHandQty,
      toIssueQty,
      shortfallQty,
      formulaText,
    };
  });

  // Put rice first so chefs immediately see the primary grain weight on mobile
  rawIngredients.sort((a, b) => {
    const aRice = a.ingredientName.toLowerCase().includes("rice") ? 0 : 1;
    const bRice = b.ingredientName.toLowerCase().includes("rice") ? 0 : 1;
    if (aRice !== bRice) return aRice - bRice;
    return b.roundedPrepQty - a.roundedPrepQty;
  });

  const primaryRiceLine =
    rawIngredients.find((line) => line.ingredientName.toLowerCase().includes("rice")) ?? null;

  return {
    serviceDate,
    mealType,
    menuTitle,
    dayAdjustment,
    dayMultiplier: multiplier,
    historyStatus,
    baseDiners,
    expectedDiners,
    bufferPercent: safeBufferPct,
    bufferPortions,
    recommendedPortions,
    roundingStepKg,
    rawIngredients,
    primaryRiceLine,
  };
}

export interface ServiceActualValidationInput {
  serviceDate: string;
  mealType: string;
  dishName: string;
  actualDiners: number;
  preparedKg: number;
  servedKg: number;
  wastedKg: number;
}

export function validateServiceActualEntry(input: ServiceActualValidationInput): {
  valid: boolean;
  errors: Record<string, string>;
  summaryError: string | null;
} {
  const errors: Record<string, string> = {};
  if (!input.serviceDate.trim()) {
    errors["serviceDate"] = "Select a valid service date.";
  }
  if (!input.dishName.trim()) {
    errors["dishName"] = "Enter the dish or meal label.";
  }
  if (!Number.isFinite(input.actualDiners) || input.actualDiners < 0) {
    errors["actualDiners"] = "Actual diners cannot be negative.";
  }
  if (!Number.isFinite(input.preparedKg) || input.preparedKg < 0) {
    errors["preparedKg"] = "Prepared weight must be 0 or greater.";
  }
  if (!Number.isFinite(input.servedKg) || input.servedKg < 0) {
    errors["servedKg"] = "Served weight cannot be negative.";
  }
  if (!Number.isFinite(input.wastedKg) || input.wastedKg < 0) {
    errors["wastedKg"] = "Weighed waste cannot be negative.";
  }
  if (
    Number.isFinite(input.preparedKg) &&
    Number.isFinite(input.servedKg) &&
    input.servedKg > input.preparedKg
  ) {
    errors["servedKg"] = "Served weight cannot exceed prepared weight.";
  }
  if (
    Number.isFinite(input.preparedKg) &&
    Number.isFinite(input.wastedKg) &&
    input.wastedKg > input.preparedKg
  ) {
    errors["wastedKg"] = "Weighed waste cannot exceed prepared weight.";
  }

  const firstError = Object.values(errors)[0] ?? null;
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    summaryError: firstError,
  };
}

export interface SampleServiceWasteRecord {
  id: string;
  recordDate: string;
  mealType: MealSlotLabel;
  dishName: string;
  actualDiners: number;
  preparedQuantity: number;
  servedQuantity: number;
  wastedQuantity: number;
  unit: string;
  wasteCostRupees: number;
  wasteStage: "prep" | "plate";
  reason: string;
}

export interface SampleForecastOverride {
  forecastDate: string;
  mealType: MealSlotLabel;
  dayAdjustment: DayAdjustmentType;
  expectedDiners: number;
  baseDiners: number;
  confidence: number;
  note: string;
}

export interface SampleDonationRecord {
  id: string;
  donationDate: string;
  mealType: string;
  foodSummary: string;
  quantityKg: number;
  estimatedPlates: number;
  recipientOrg: string;
  recipientContact: string;
  handedOverBy: string;
  safetyChecked: boolean;
  notes: string;
}

export interface SampleOpsPersistedState {
  forecastOverrides: Record<string, SampleForecastOverride>; // key `${date}:${mealType}`
  wasteAndActualRecords: SampleServiceWasteRecord[];
  donationRecords?: SampleDonationRecord[];
}

export const SAMPLE_OPS_STORAGE_KEY = "foodflow-sample-ops-v1";

export function forecastSlotKey(dateKey: string, mealType: MealSlotLabel): string {
  return `${dateKey}:${mealType}`;
}

export function applyForecastOverrideForSlot(
  current: Record<string, SampleForecastOverride>,
  override: SampleForecastOverride,
): Record<string, SampleForecastOverride> {
  return {
    ...current,
    [forecastSlotKey(override.forecastDate, override.mealType)]: override,
  };
}

export function buildServiceWasteCsvRows(records: readonly SampleServiceWasteRecord[]) {
  return records.map((r) => ({
    record_date: r.recordDate,
    meal_type: r.mealType,
    dish_name: r.dishName,
    actual_diners: r.actualDiners,
    prepared_kg: r.preparedQuantity,
    served_kg: r.servedQuantity,
    wasted_kg: r.wastedQuantity,
    waste_stage: r.wasteStage,
    waste_cost_inr: r.wasteCostRupees,
    reason: r.reason,
  }));
}

export function formatChefIngredientHeadline(
  line: Pick<PrepIngredientLine, "ingredientName" | "roundedPrepQty" | "unit">,
): string {
  const cleanQty = Number.isInteger(line.roundedPrepQty)
    ? String(line.roundedPrepQty)
    : Number(line.roundedPrepQty.toFixed(2)).toString();
  return `${line.ingredientName} · ${cleanQty} ${line.unit}`;
}

export function getPrepStockStatus(
  line: Pick<PrepIngredientLine, "shortfallQty" | "unit" | "onHandQty">,
): {
  tone: "warning" | "success";
  label: string;
} {
  if (line.shortfallQty > 0) {
    return {
      tone: "warning",
      label: `Low stock · Short ${line.shortfallQty} ${line.unit}`,
    };
  }
  return {
    tone: "success",
    label: "In stock",
  };
}
