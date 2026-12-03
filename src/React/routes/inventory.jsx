import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/inventory")({
    head: () => foodFlowHead("Food Inventory", "Track ingredients, stock levels, costs and restocking needs."),
    component: () => <FoodFlowApp page="inventory"/>,
});
