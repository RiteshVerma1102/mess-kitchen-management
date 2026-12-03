import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordPage } from "../components/foodflow-auth.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/reset-password")({
    head: () => foodFlowHead("Reset FoodFlow Password", "Securely reset your FoodFlow account password."),
    component: ResetPasswordPage,
});
