import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/students")({
    head: () => foodFlowHead("Student Dining Records", "Review student meal plans, dining halls and dietary preferences."),
    component: () => <FoodFlowApp page="students"/>,
});
