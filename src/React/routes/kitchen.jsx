import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/kitchen")({
    head: () => foodFlowHead("Kitchen Operations", "Coordinate food preparation, portions and service progress."),
    component: () => <FoodFlowApp page="kitchen"/>,
});
