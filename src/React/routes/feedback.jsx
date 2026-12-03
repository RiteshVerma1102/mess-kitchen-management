import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/feedback")({
    head: () => foodFlowHead("Feedback & Complaints | FoodFlow", "Collect meal taste & hygiene ratings and resolve student mess complaints."),
    component: () => <FoodFlowApp page="feedback"/>,
});
