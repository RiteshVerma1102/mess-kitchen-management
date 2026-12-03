import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/purchasing")({
    head: () => foodFlowHead("Suppliers and Purchasing", "Track suppliers and follow food purchase orders through delivery."),
    component: () => <FoodFlowApp page="purchasing"/>,
});
