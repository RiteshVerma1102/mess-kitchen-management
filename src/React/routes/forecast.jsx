import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/forecast")({
    head: () => foodFlowHead("Meal Demand Forecast", "Review expected meal portions before food preparation."),
    component: () => <FoodFlowApp page="forecast"/>,
});
