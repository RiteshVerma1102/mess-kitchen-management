import { describe, expect, it } from "vitest";
import { applyForecastOverrideForSlot, buildServiceWasteCsvRows, computeMealPrepCalculation, forecastSlotKey, formatChefIngredientHeadline, getPrepStockStatus, roundKitchenWeight, validateServiceActualEntry, } from "../JavaScript/lib/domain/kitchen-prep.js";
const SAMPLE_RECIPES = [
    {
        name: "Steamed Basmati Rice",
        servings: 100,
        ingredients: [{ name: "Basmati rice", quantity: 12, unit: "kg" }],
    },
    {
        name: "Dal tadka",
        servings: 100,
        ingredients: [
            { name: "Toor dal", quantity: 4.5, unit: "kg" },
            { name: "Red tomatoes", quantity: 2, unit: "kg" },
        ],
    },
];
const SAMPLE_INVENTORY = [
    { name: "Basmati rice", quantity: 42, unit: "kg" },
    { name: "Toor dal", quantity: 33, unit: "kg" },
];
describe("kitchen-prep calculations", () => {
    it("calculates exact and rounded raw rice for regular today lunch and campus holiday", () => {
        // Regular day: 680 expected diners + 8% buffer (54 portions) = 734 portions
        // Raw rice: 734 * 0.12 kg = 88.08 kg -> rounded to nearest 0.5 kg = 88.0 kg
        const regular = computeMealPrepCalculation({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            menuTitle: "Dal, steamed rice & seasonal sabzi",
            dishes: ["Dal tadka", "Steamed Basmati Rice"],
            explicitExpectedDiners: 680,
            enrolledStudentsCount: 720,
            dayAdjustment: "regular",
            bufferPercent: 8,
            roundingStepKg: 0.5,
            recipes: SAMPLE_RECIPES,
            inventoryItems: SAMPLE_INVENTORY,
        });
        expect(regular.expectedDiners).toBe(680);
        expect(regular.bufferPortions).toBe(54);
        expect(regular.recommendedPortions).toBe(734);
        expect(regular.primaryRiceLine?.exactRawQty).toBe(88.08);
        expect(regular.primaryRiceLine?.roundedPrepQty).toBe(88);
        expect(regular.primaryRiceLine?.shortfallQty).toBe(46);
        // Campus holiday (0.65x): 680 * 0.65 = 442 expected diners + 8% buffer (35) = 477 portions
        // Raw rice: 477 * 0.12 kg = 57.24 kg -> rounded to nearest 0.5 kg = 57.0 kg
        const holiday = computeMealPrepCalculation({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            menuTitle: "Dal, steamed rice & seasonal sabzi",
            dishes: ["Dal tadka", "Steamed Basmati Rice"],
            explicitExpectedDiners: 680,
            enrolledStudentsCount: 720,
            dayAdjustment: "campus_holiday",
            bufferPercent: 8,
            roundingStepKg: 0.5,
            recipes: SAMPLE_RECIPES,
            inventoryItems: SAMPLE_INVENTORY,
        });
        expect(holiday.expectedDiners).toBe(442);
        expect(holiday.dayMultiplier).toBe(0.65);
        expect(holiday.bufferPortions).toBe(35);
        expect(holiday.recommendedPortions).toBe(477);
        expect(holiday.primaryRiceLine?.exactRawQty).toBe(57.24);
        expect(holiday.primaryRiceLine?.roundedPrepQty).toBe(57);
        const savedHoliday = computeMealPrepCalculation({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            menuTitle: "Dal, steamed rice & seasonal sabzi",
            dishes: ["Dal tadka", "Steamed Basmati Rice"],
            explicitExpectedDiners: 680,
            forecastDiners: 442,
            enrolledStudentsCount: 720,
            dayAdjustment: "campus_holiday",
            recipes: SAMPLE_RECIPES,
            inventoryItems: SAMPLE_INVENTORY,
        });
        expect(savedHoliday.expectedDiners).toBe(442);
        expect(savedHoliday.dayMultiplier).toBe(0.65);
    });
    it("handles zero diners cleanly without producing phantom ingredients", () => {
        const zero = computeMealPrepCalculation({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            menuTitle: "Dal, steamed rice & seasonal sabzi",
            dishes: ["Steamed Basmati Rice"],
            explicitExpectedDiners: 0,
            enrolledStudentsCount: 720,
            dayAdjustment: "campus_holiday",
            recipes: SAMPLE_RECIPES,
            inventoryItems: SAMPLE_INVENTORY,
        });
        expect(zero.historyStatus).toBe("zero_diners");
        expect(zero.expectedDiners).toBe(0);
        expect(zero.bufferPortions).toBe(0);
        expect(zero.recommendedPortions).toBe(0);
        expect(zero.primaryRiceLine?.exactRawQty).toBe(0);
        expect(zero.primaryRiceLine?.roundedPrepQty).toBe(0);
    });
    it("falls back to enrolled baseline when attendance history is missing", () => {
        const baseline = computeMealPrepCalculation({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            menuTitle: "Dal, steamed rice & seasonal sabzi",
            dishes: ["Steamed Basmati Rice"],
            enrolledStudentsCount: 500,
            dayAdjustment: "regular",
            recipes: SAMPLE_RECIPES,
            inventoryItems: SAMPLE_INVENTORY,
        });
        // Lunch default turnout ratio = 0.88 -> 500 * 0.88 = 440 diners
        expect(baseline.historyStatus).toBe("baseline");
        expect(baseline.expectedDiners).toBe(440);
        expect(baseline.recommendedPortions).toBe(440 + Math.round(440 * 0.08));
    });
    it("isolates forecast overrides by (date, mealType) so tomorrow dinner remains intact", () => {
        const initial = {
            [forecastSlotKey("2026-11-28", "Dinner")]: {
                forecastDate: "2026-11-28",
                mealType: "Dinner",
                dayAdjustment: "regular",
                expectedDiners: 610,
                baseDiners: 610,
                confidence: 85,
                note: "Regular dinner",
            },
        };
        const updated = applyForecastOverrideForSlot(initial, {
            forecastDate: "2026-11-27",
            mealType: "Lunch",
            dayAdjustment: "campus_holiday",
            expectedDiners: 442,
            baseDiners: 680,
            confidence: 88,
            note: "Campus holiday applied",
        });
        expect(updated[forecastSlotKey("2026-11-27", "Lunch")]?.expectedDiners).toBe(442);
        expect(updated[forecastSlotKey("2026-11-28", "Dinner")]?.expectedDiners).toBe(610);
        expect(updated[forecastSlotKey("2026-11-28", "Dinner")]?.dayAdjustment).toBe("regular");
    });
    it("rejects invalid negative or inconsistent service actuals and waste quantities", () => {
        const invalidNeg = validateServiceActualEntry({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            dishName: "Steamed Basmati Rice",
            actualDiners: -5,
            preparedKg: 88,
            servedKg: 80,
            wastedKg: 8,
        });
        expect(invalidNeg.valid).toBe(false);
        expect(invalidNeg.errors["actualDiners"]).toBeDefined();
        const invalidOverflow = validateServiceActualEntry({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            dishName: "Steamed Basmati Rice",
            actualDiners: 430,
            preparedKg: 57,
            servedKg: 60,
            wastedKg: 4,
        });
        expect(invalidOverflow.valid).toBe(false);
        expect(invalidOverflow.errors["servedKg"]).toBeDefined();
        const valid = validateServiceActualEntry({
            serviceDate: "2026-11-27",
            mealType: "Lunch",
            dishName: "Steamed Basmati Rice",
            actualDiners: 430,
            preparedKg: 57,
            servedKg: 53,
            wastedKg: 4,
        });
        expect(valid.valid).toBe(true);
    });
    it("formats service actuals and waste into matching CSV export rows and rounds weights cleanly", () => {
        expect(roundKitchenWeight(57.24, 0.5)).toBe(57);
        expect(roundKitchenWeight(57.26, 0.5)).toBe(57.5);
        expect(roundKitchenWeight(0.44, 0.5)).toBe(0.4);
        const csv = buildServiceWasteCsvRows([
            {
                id: "w-1",
                recordDate: "2026-11-27",
                mealType: "Lunch",
                dishName: "Dal, steamed rice & seasonal sabzi",
                actualDiners: 435,
                preparedQuantity: 57,
                servedQuantity: 53.5,
                wastedQuantity: 3.5,
                unit: "kg",
                wasteCostRupees: 273,
                wasteStage: "plate",
                reason: "Campus holiday lighter second helpings",
            },
        ]);
        expect(csv[0]).toEqual({
            record_date: "2026-11-27",
            meal_type: "Lunch",
            dish_name: "Dal, steamed rice & seasonal sabzi",
            actual_diners: 435,
            prepared_kg: 57,
            served_kg: 53.5,
            wasted_kg: 3.5,
            waste_stage: "plate",
            waste_cost_inr: 273,
            reason: "Campus holiday lighter second helpings",
        });
    });
    it("formats scannable chef ingredient headlines and pairs stock status with explicit text", () => {
        expect(formatChefIngredientHeadline({
            ingredientName: "Basmati rice",
            roundedPrepQty: 88,
            unit: "kg",
        })).toBe("Basmati rice · 88 kg");
        expect(formatChefIngredientHeadline({
            ingredientName: "Raw rice",
            roundedPrepQty: 12.5,
            unit: "kg",
        })).toBe("Raw rice · 12.5 kg");
        expect(getPrepStockStatus({
            shortfallQty: 46,
            onHandQty: 42,
            unit: "kg",
        })).toEqual({
            tone: "warning",
            label: "Low stock · Short 46 kg",
        });
        expect(getPrepStockStatus({
            shortfallQty: 0,
            onHandQty: 33,
            unit: "kg",
        })).toEqual({
            tone: "success",
            label: "In stock",
        });
    });
});
