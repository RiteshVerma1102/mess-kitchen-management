import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/attendance")({
    head: () => foodFlowHead("Meal Attendance", "Record student attendance for institutional meal services."),
    component: () => <FoodFlowApp page="attendance"/>,
});
