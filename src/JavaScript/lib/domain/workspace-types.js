export const WORKSPACE_ROLES = [
    {
        value: "admin",
        labelEn: "Admin",
        labelHi: "प्रशासक (Admin)",
        descEn: "Full workspace, team, billing, purchasing, kitchen, and audit access.",
    },
    {
        value: "kitchen_head",
        labelEn: "Kitchen Head",
        labelHi: "रसोई प्रमुख (Kitchen Head)",
        descEn: "Menus, recipes, kitchen prep, waste logs, attendance, feedback, and forecasts.",
    },
    {
        value: "store_keeper",
        labelEn: "Store Keeper",
        labelHi: "भंडारपाल (Store Keeper)",
        descEn: "Inventory stock, expiry alerts, vendors, purchase orders, and stock movements.",
    },
    {
        value: "accountant",
        labelEn: "Accountant",
        labelHi: "लेखाकार (Accountant)",
        descEn: "Monthly student billing, rebates, payments ledger, PO cost reviews, and financial reports.",
    },
    {
        value: "warden",
        labelEn: "Hostel Warden",
        labelHi: "हॉस्टल वार्डन (Warden)",
        descEn: "Student directory, leave approvals, hygiene escalations, feedback moderation, and emergency broadcasts.",
    },
    {
        value: "student",
        labelEn: "Student",
        labelHi: "छात्र (Student)",
        descEn: "View menus, skip meals before cut-off, display QR pass, request leave, and view own bill.",
    },
];
export function formatWorkspaceRole(role, lang = "en") {
    const match = WORKSPACE_ROLES.find((r) => r.value === role);
    if (match)
        return lang === "hi" ? match.labelHi : match.labelEn;
    // Backward compatibility if any legacy string appears
    if (role === "institution_admin")
        return lang === "hi" ? "प्रशासक (Admin)" : "Admin";
    if (role === "mess_manager")
        return lang === "hi" ? "रसोई प्रमुख" : "Kitchen Head";
    return lang === "hi" ? "कोई भूमिका नहीं" : "No role";
}
export function isPageAllowedForRole(page, role) {
    if (!role)
        return page === "settings" || page === "overview";
    if (role === "admin")
        return true;
    if (role === "kitchen_head") {
        return [
            "overview",
            "meal-planning",
            "weekly-menu",
            "recipes",
            "kitchen",
            "inventory",
            "attendance",
            "students",
            "forecast",
            "waste",
            "feedback",
            "reports",
            "notifications",
            "settings",
            "calendar",
            "halls",
            "movements",
            "actuals",
        ].includes(page);
    }
    if (role === "store_keeper") {
        return [
            "overview",
            "inventory",
            "purchasing",
            "suppliers",
            "movements",
            "recipes",
            "waste",
            "reports",
            "notifications",
            "settings",
        ].includes(page);
    }
    if (role === "accountant") {
        return [
            "overview",
            "billing",
            "purchasing",
            "suppliers",
            "analytics",
            "reports",
            "students",
            "waste",
            "notifications",
            "settings",
        ].includes(page);
    }
    if (role === "warden") {
        return [
            "overview",
            "students",
            "halls",
            "attendance",
            "feedback",
            "weekly-menu",
            "calendar",
            "reports",
            "notifications",
            "settings",
        ].includes(page);
    }
    // student
    return ["overview", "weekly-menu", "billing", "feedback", "notifications", "settings"].includes(page);
}
export function canRoleWriteCollection(role, collectionName) {
    if (!role)
        return false;
    if (role === "admin")
        return true;
    if (role === "kitchen_head") {
        return [
            "menus",
            "recipes",
            "kitchenTasks",
            "serviceActuals",
            "wasteLogs",
            "donationLogs",
            "forecasts",
            "calendarEvents",
            "attendance",
            "students",
            "mealSlots",
            "halls",
            "feedback",
            "complaints",
            "notifications",
        ].includes(collectionName);
    }
    if (role === "store_keeper") {
        return [
            "inventoryItems",
            "stockMovements",
            "vendors",
            "purchaseOrders",
            "wasteLogs",
            "donationLogs",
            "notifications",
        ].includes(collectionName);
    }
    if (role === "accountant") {
        return ["invoices", "payments", "purchaseOrders", "leaveRequests", "notifications"].includes(collectionName);
    }
    if (role === "warden") {
        return [
            "feedback",
            "complaints",
            "leaveRequests",
            "notifications",
            "calendarEvents",
            "students",
        ].includes(collectionName);
    }
    if (role === "student") {
        return ["bookings", "feedback", "complaints", "leaveRequests"].includes(collectionName);
    }
    return false;
}
