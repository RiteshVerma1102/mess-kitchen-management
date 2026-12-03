import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/movements")({
    head: () => foodFlowHead("Stock Movements", "Review ingredient adjustments and recorded stock movement reasons."),
    component: () => <FoodFlowApp page="movements"/>,
});
