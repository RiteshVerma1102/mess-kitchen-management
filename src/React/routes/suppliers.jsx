import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/suppliers")({
    head: () => foodFlowHead("Food Supplier Directory", "Manage supplier contacts and delivery information for your institution."),
    component: () => <FoodFlowApp page="suppliers"/>,
});
