import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "../components/legal-page.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/terms")({
    head: () => foodFlowHead("Terms of Service", "Terms of Service governing campus mess operations, role permissions, billing calculations, and acceptable use in SmartMess FoodFlow."),
    component: TermsPage,
});
function TermsPage() {
    return (<LegalDocumentPage eyebrow="Service & Operations Agreement" title="Institutional Kitchen Terms of Service" effectiveDate="28 November 2026" draftNotice="Draft, to be reviewed by a lawyer" summary="These terms govern institutional administrators, kitchen heads, store keepers, accountants, wardens, and students using SmartMess FoodFlow | Campus Kitchen for hostel dining management." sections={[
            {
                heading: "1. Workspace Authority & Role Accountability",
                body: [
                    "Each campus mess workspace is owned by an authorized institutional administrator responsible for issuing invite codes, assigning operational roles (Admin, Kitchen Head, Store Keeper, Accountant, Warden, Student), and revoking access when staff or students depart.",
                    "Audit logs under workspaces/{workspaceId}/auditLogs are append-only and record sensitive membership, inventory, billing, and configuration actions.",
                ],
            },
            {
                heading: "2. Meal Cut-Offs, Forecasts & Kitchen Verification",
                body: [
                    "Forecast multipliers (such as Campus holiday, Exam day, or Campus fest), safety buffers, and recipe batch weights are decision-support calculations. Kitchen heads remain responsible for verifying physical stock availability and food-safety compliance before cooking or donating surplus food.",
                    "Student meal skips and rebate applications follow the workspace's configured IST (Asia/Kolkata) cut-off window and minimum consecutive leave days.",
                ],
            },
            {
                heading: "3. Billing, Online UPI & Records Integrity",
                body: [
                    "All monetary figures in institutional ledgers are calculated in integer Indian paise and rendered in INR. Online UPI checkout currently operates in Razorpay Test Mode until institutional KYC and production merchant keys are activated.",
                    "Institutions remain responsible for reconciling bank/UPI payment references, issuing official receipts, and statutory GST filings.",
                ],
            },
            {
                heading: "4. Acceptable Use & Availability",
                body: [
                    "Users must not attempt to bypass tenant boundaries, automate abusive requests against /api/* endpoints, or upload unlawful content. Planned maintenance or AI quota limits automatically fall back to deterministic local kitchen formulas.",
                ],
            },
        ]}/>);
}
