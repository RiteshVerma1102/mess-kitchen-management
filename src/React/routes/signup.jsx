import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "../components/foodflow-auth.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/signup")({
    validateSearch: (search) => {
        const planVal = search["plan"];
        if (typeof planVal === "string" && planVal.length > 0) {
            return { plan: planVal };
        }
        return {};
    },
    head: () => foodFlowHead("Create Workspace | FoodFlow", "Register your college mess, hostel, or institutional kitchen on FoodFlow Pro Max."),
    component: SignupComponent,
});
function SignupComponent() {
    const { plan } = Route.useSearch();
    return <AuthPage initialMode="signup" {...(plan ? { defaultPlan: plan } : {})}/>;
}
