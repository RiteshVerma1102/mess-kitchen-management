import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "../components/legal-page.jsx";
import { foodFlowHead } from "../../JavaScript/lib/foodflow-route-head.js";
export const Route = createFileRoute("/privacy")({
    head: () => foodFlowHead("Privacy Policy", "How SmartMess FoodFlow protects hostel student and institutional kitchen records under multi-tenant isolation, India DPDP principles, and cookie preferences."),
    component: PrivacyPage,
});
function PrivacyPage() {
    return (<LegalDocumentPage eyebrow="India DPDP Act 2023 Aligned" title="Multi-Tenant Data Privacy Policy" effectiveDate="28 November 2026" draftNotice="Draft, to be reviewed by a lawyer" summary="SmartMess FoodFlow processes institutional mess operations data (dining attendance, meal forecasts, inventory ledgers, and fee invoices) strictly inside isolated hostel workspaces. Personal identifiers such as student emails or phone numbers are stripped before server-side AI insights are requested." sections={[
            {
                heading: "1. Data Collected & Purpose Limitation",
                body: [
                    "We store only the operational fields required to run campus dining: staff account name and verified email, student roll code and dining hall assignment, meal skip preferences, attendance check-in timestamps, kitchen prep logs, surplus donation records, and whole-paise invoice/payment records.",
                    "Authentication is handled by Firebase Authentication (email/password with mandatory email verification or Google Sign-In). FoodFlow never stores raw plaintext passwords, card numbers, CVV, or bank credentials.",
                ],
            },
            {
                heading: "2. Strict Multi-Tenant Isolation",
                body: [
                    "Every institutional record lives under workspaces/{workspaceId} in Cloud Firestore and is gated by server-enforced Firestore Security Rules checking active membership in workspaces/{workspaceId}/members/{uid}.",
                    "Students may read only their own meal bookings, leave requests, feedback, and invoices; kitchen, store, warden, and accountant roles are scoped to their respective operational collections.",
                ],
            },
            {
                heading: "3. Cookies, Local Storage & Non-PII Analytics",
                body: [
                    "FoodFlow uses essential browser storage (Firebase Auth session state, IndexedDB offline QR check-in queue, and consent choice in foodflow_consent_v1) so the application works reliably during hostel internet outages.",
                    "Optional public-site page view counters (foodflow_analytics_events_v1) store aggregated route visit counts locally without cookies containing personal identifiers, IP addresses, or student details, and only activate when you accept optional analytics in the consent banner.",
                ],
            },
            {
                heading: "4. Non-PII AI & Weather Processing",
                body: [
                    "Demand forecasts and kitchen insights sent to /api/gemini/* include aggregated operational counts only (stock levels, menu counts, waste kilograms, average ratings). Client helpers redact accidental email addresses and Indian mobile numbers prior to submission.",
                    "Local weather forecast requests to Open-Meteo transmit campus coordinates only and do not include student or staff identity.",
                ],
            },
            {
                heading: "5. Offline Queue, Retention & Deletion Rights",
                body: [
                    "Offline QR check-ins cached in browser IndexedDB are cleared automatically once synced to Firestore. Sample/demo kitchen edits stay scoped to the local browser session.",
                    "To request correction or deletion of institutional data or personal accounts, use Account Deletion in Workspace Settings or write to project owner Ritesh Kumar (vermaritesh24106867@gmail.com).",
                ],
            },
        ]}/>);
}
