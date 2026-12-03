import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/settings")({
    head: () => foodFlowHead("FoodFlow Account Settings", "Manage your FoodFlow account details and workspace security."),
    component: () => <FoodFlowApp page="settings"/>,
});
