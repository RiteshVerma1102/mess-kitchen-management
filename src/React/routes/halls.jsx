import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/halls")({
    head: () => foodFlowHead("Dining Halls", "Organise dining hall details and meal service capacity."),
    component: () => <FoodFlowApp page="halls"/>,
});
