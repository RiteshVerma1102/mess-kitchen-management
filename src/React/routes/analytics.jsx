import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/analytics")({
    head: () => foodFlowHead("Kitchen Cost Analytics", "Review meal service, food costs and waste records."),
    component: () => <FoodFlowApp page="analytics"/>,
});
