import { formatWorkspaceRole } from "./domain/workspace-types.js";
export const rowText = (row, key, fallback = "—") => {
    const value = row?.[key];
    return typeof value === "string" && value.length > 0
        ? value
        : typeof value === "number"
            ? String(value)
            : fallback;
};
export const rowNumber = (row, key, fallback = 0) => {
    const value = row?.[key];
    return typeof value === "number" && Number.isFinite(value)
        ? value
        : typeof value === "string" && Number.isFinite(Number(value))
            ? Number(value)
            : fallback;
};
export const rowStringArray = (row, key) => {
    const value = row?.[key];
    return Array.isArray(value)
        ? value.filter((item) => typeof item === "string")
        : [];
};
export const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const shiftDateKey = (offset) => {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    return dateKey(day);
};
export const friendlyDate = (value, options) => {
    const parsed = new Date(`${value}T12:00:00`);
    if (Number.isNaN(parsed.getTime()))
        return value;
    return new Intl.DateTimeFormat("en-IN", options ?? { day: "numeric", month: "short" }).format(parsed);
};
export const money = (amount) => new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
}).format(amount);
export const moneyFromPaise = (paise, decimals = 0) => new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
}).format((paise || 0) / 100);
export const roleLabel = (role) => formatWorkspaceRole(role, "en");
export const nextOrderStatus = (status) => ({
    Pending: "Approved",
    Approved: "Ordered",
    Ordered: "Received",
    Received: "Received",
    Cancelled: "Pending",
})[status] ?? "Approved";
export const pageTitle = (page) => ({
    overview: "Today’s overview",
    "meal-planning": "Meal planning",
    "weekly-menu": "Weekly menu",
    recipes: "Prep sheet & recipes",
    kitchen: "Kitchen operations",
    inventory: "Inventory & expiry",
    purchasing: "Vendors & purchase orders",
    attendance: "QR attendance",
    students: "Student records",
    forecast: "Demand & weather forecast",
    waste: "Food waste log",
    billing: "Monthly billing & payments",
    feedback: "Feedback & complaints",
    analytics: "Cost analytics",
    reports: "Reports & charts",
    settings: "Settings & Data Health",
    notifications: "Notifications",
    users: "User management",
    audit: "Audit logs",
    calendar: "Academic calendar",
    suppliers: "Vendor directory",
    halls: "Dining halls",
    movements: "Stock movements",
    actuals: "Service actuals",
})[page];
