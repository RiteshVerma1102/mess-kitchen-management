import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/meal-planning")({
    head: () => foodFlowHead("Meal Planning", "Coordinate portions and meal service across the week."),
    component: () => <FoodFlowApp page="meal-planning"/>,
});
