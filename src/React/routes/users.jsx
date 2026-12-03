import { createFileRoute } from "@tanstack/react-router";
import { FoodFlowApp } from "../components/foodflow-app.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/users")({
    head: () => foodFlowHead("FoodFlow Team Access", "Review institution team roles and access permissions."),
    component: () => <FoodFlowApp page="users"/>,
});
