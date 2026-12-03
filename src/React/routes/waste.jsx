import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/waste")({
    head: () => foodFlowHead("Food Waste Tracking", "Compare prepared, served and leftover quantities in your kitchen."),
    component: () => <FoodFlowApp page="waste"/>,
});
