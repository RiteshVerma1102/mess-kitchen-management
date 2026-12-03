import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "../components/legal-page.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/refund-policy")({
    head: () => foodFlowHead("Refund & Cancellation Policy", "Policy for institutional SmartMess FoodFlow subscriptions, pilot cancellations, and student mess fee rebate or UPI payment reversals."),
    component: RefundPolicyPage,
});
function RefundPolicyPage() {
    return (<LegalDocumentPage eyebrow="Billing, Rebates & Subscription Terms" title="Refund & Cancellation Policy" effectiveDate="28 November 2026" draftNotice="Draft, to be reviewed by a lawyer" summary="This policy covers institutional SaaS plan cancellations as well as how hostel mess fee rebates and duplicate UPI payments are handled inside SmartMess FoodFlow." sections={[
            {
                heading: "1. Institutional 14-Day Pilot & Subscription Cancellation",
                body: [
                    "Every campus workspace starts with a 14-day pilot period with zero upfront charges. Administrators may cancel or downgrade a workspace subscription at any time from Workspace Settings or by emailing vermaritesh24106867@gmail.com before the next monthly renewal date.",
                    "Upon cancellation, institutions retain full CSV/JSON data export access so attendance, inventory, and student ledgers remain under institutional custody.",
                ],
            },
            {
                heading: "2. Student Mess Rebates & Meal Skips",
                body: [
                    "Mess fee rebates for approved student leave (meeting the workspace's minimum consecutive leave days) and prior-to-cutoff meal skips are credited automatically as deductions in the following or current monthly mess invoice.",
                    "Cash or bank refunds for end-of-semester mess security deposits are processed directly by the hostel accounts office according to campus rules.",
                ],
            },
            {
                heading: "3. Failed, Pending & Duplicate UPI Payments",
                body: [
                    "Online UPI payments are processed idempotently per invoice order ID. If a UPI transaction fails or remains pending at the bank/NPCI switch, no invoice balance is permanently settled until webhook or signature verification confirms capture.",
                    "In Test Mode, no real money is debited. Once live merchant keys are enabled by an institution, verified duplicate payments are auto-refunded or adjusted within 5–7 business days via the payment gateway.",
                ],
            },
        ]}/>);
}
