import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/calendar")({
    head: () => foodFlowHead("Academic Calendar", "Keep campus events visible beside upcoming meal plans."),
    component: () => <FoodFlowApp page="calendar"/>,
});
