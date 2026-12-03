import { BarChart3, Bot, CalendarDays, ChefHat, ClipboardList, FileSpreadsheet, LineChart, Package, QrCode, ShoppingCart, Smartphone, Trash2, } from "lucide-react";
export const NAV_LINKS = [
    { href: "/#features", label: "Features" },
    { href: "/#how", label: "How it works" },
    { href: "/#pricing", label: "Pricing" },
    { href: "/#faq", label: "FAQ" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
];
export const PROBLEM_SOLUTION_PAIRS = [
    {
        problem: "Guessing tomorrow's headcount on paper registers causes 15–25% plate waste on holidays and exam weeks.",
        solution: "Live meal skips, academic calendar factors (Campus holiday, Exam day), and weather context adjust today's prep sheet automatically.",
    },
    {
        problem: "Hostel basement dining halls lose Wi-Fi mid-lunch, causing queues and duplicate meal tokens.",
        solution: "Offline-first IndexedDB QR check-in validates student codes in under 0.3s, blocks duplicate scans locally, and syncs on reconnect.",
    },
    {
        problem: "Accountants spend days calculating prorated mess fees, leave rebates, guest meals, and pending dues in spreadsheets.",
        solution: "Whole-paise billing computes leave rebates, guest charges, and 5% GST in one click with Excel/PDF exports and UPI Test Mode receipts.",
    },
];
export const FEATURE_VISUALS = [
    {
        src: "/brand/foodflow-preview-prep.svg",
        alt: "SmartMess FoodFlow lunch prep sheet preview showing 260 expected diners on a campus holiday and scaled raw rice and dal kilogram weights",
        title: "Scaled Prep Sheet & Holiday Adjustments",
        caption: "Distinguishes expected diners, cooked portions, and raw kilogram weights automatically.",
    },
    {
        src: "/brand/foodflow-preview-qr.svg",
        alt: "SmartMess FoodFlow offline QR attendance scanner blocking duplicate student scans alongside surplus food donation and waste logs",
        title: "Offline QR Check-In & Surplus Donation",
        caption: "Blocks duplicate swipes offline and tracks both leftover weight and safe NGO food donations.",
    },
    {
        src: "/brand/foodflow-preview-billing.svg",
        alt: "SmartMess FoodFlow monthly student mess invoice breakdown showing leave rebates, guest meal fees, GST, PDF receipt, Excel dues export, and Test Mode UPI",
        title: "Whole-Paise Billing, Dues & UPI Receipts",
        caption: "Transparent monthly mess fee ledger with downloadable PDF receipts, Excel dues lists, and Test Mode UPI.",
    },
];
export const PLACEHOLDER_TESTIMONIALS = [
    {
        quote: "[Placeholder Pilot Feedback] Switching our 420-bed boys hostel from paper registers to FoodFlow holiday forecasts cut Monday lunch rice over-prep from day one.",
        author: "Dr. R. Nair (Placeholder)",
        role: "Chief Hostel Warden · Engineering Campus Pilot",
    },
    {
        quote: "[Placeholder Pilot Feedback] Chefs no longer wait until 11 AM for headcounts. The Hindi/English prep sheet shows exact raw dal and sabzi weights on a phone.",
        author: "Mahesh Yadav (Placeholder)",
        role: "Mess Kitchen Head · Residential Hostel",
    },
    {
        quote: "[Placeholder Pilot Feedback] Students get clear leave rebates and instant UPI test receipts, and our accounts office exports the monthly dues Excel sheet in 10 seconds.",
        author: "Priya Kulkarni (Placeholder)",
        role: "Hostel Accounts Officer · University Dining",
    },
];
export const LOOP = [
    { label: "Plan menu", icon: ClipboardList },
    { label: "Forecast", icon: LineChart },
    { label: "Buy smart", icon: ShoppingCart },
    { label: "Cook", icon: ChefHat },
    { label: "Serve", icon: QrCode },
    { label: "Measure", icon: BarChart3 },
];
export const FEATURES = [
    {
        title: "Forecasts you can trust",
        body: "Predicts plates per meal and hall from recent attendance, weekday patterns, exams, festivals and approved leaves — with a confidence score.",
        icon: LineChart,
        tone: "teal",
    },
    {
        title: "QR attendance that works offline",
        body: "Scan student passes on any phone. Duplicate scans are blocked, and scans made without internet sync on their own.",
        icon: QrCode,
        tone: "saffron",
    },
    {
        title: "Stock that never runs out",
        body: "FIFO batches, expiry alerts, a tamper-proof movement ledger and auto purchase suggestions from next week's menu.",
        icon: Package,
        tone: "ink",
    },
    {
        title: "Kitchen board",
        body: "To prepare → Cooking → Ready → Served. Marking a dish cooked deducts its ingredients automatically.",
        icon: ChefHat,
        tone: "teal",
    },
    {
        title: "Waste & surplus donations",
        body: "Prepared, served, leftover and spoiled per dish—plus a dedicated Food Donation log for safe surplus redistribution.",
        icon: Trash2,
        tone: "saffron",
    },
    {
        title: "Ask FoodFlow",
        body: "“How much rice for Friday?” “Why did waste rise last week?” Answers from your own data, clearly marked as AI suggestions.",
        icon: Bot,
        tone: "ink",
    },
];
export const EXTRAS = [
    { label: "Student app: menu, QR pass, ratings, bills", icon: Smartphone },
    { label: "PDF, CSV & Excel reports", icon: FileSpreadsheet },
    { label: "Academic calendar that feeds the forecast", icon: CalendarDays },
];
export const STEPS = [
    {
        n: "01",
        title: "Set up in 10 minutes",
        body: "Add your institution, halls and meal timings. Invite your manager, kitchen staff, accountant, warden and students.",
    },
    {
        n: "02",
        title: "Bring your data",
        body: "Import students and stock from CSV with a row-by-row validation preview that flags every error before saving.",
    },
    {
        n: "03",
        title: "Run the mess on autopilot",
        body: "Publish the weekly menu, scan attendance offline or online, cook to scaled forecast, and export monthly bills and audit reports.",
    },
];
export const OUTCOMES = [
    {
        k: "Waste %",
        v: "Tracked per dish",
        d: "Leftover and spoiled food logged every meal, with donation tracking.",
    },
    {
        k: "Cost per plate",
        v: "Live, to the paisa",
        d: "From real recipe costs and actual plates served.",
    },
    {
        k: "Stock-outs",
        v: "Flagged days ahead",
        d: "Menu × forecast − stock tells you what to buy before it's gone.",
    },
    {
        k: "Manager time",
        v: "2+ hrs back daily",
        d: "No registers, no spreadsheets, no evening tally.",
    },
];
export const PLANS = [
    {
        name: "Starter",
        price: "₹2,999",
        cadence: "/month",
        blurb: "For a single hostel or school mess.",
        features: [
            "Up to 300 students & CSV bulk import",
            "1 dining hall & meal timing cut-offs",
            "Weekly menu, inventory & offline QR check-in",
            "Student dining portal (EN + हिन्दी)",
            "Monthly bills, dues list & PDF receipts",
        ],
        featured: false,
    },
    {
        name: "Pro",
        price: "₹7,999",
        cadence: "/month",
        blurb: "For colleges running multiple halls.",
        features: [
            "Up to 1,500 students & multiple halls",
            "Demand forecast with holiday & weather factors",
            "Vendor directory & purchase order tracking",
            "Ask FoodFlow non-PII AI insights",
            "Excel (.xls), CSV & PDF operational reports",
            "UPI Test Mode + role-based audit log",
        ],
        featured: true,
    },
    {
        name: "Institution",
        price: "Custom",
        cadence: "",
        blurb: "For universities, groups and multi-block campuses.",
        features: [
            "Unlimited students & dining blocks",
            "Multi-workspace switcher & custom roles",
            "Guided CSV onboarding & 2-week pilot support",
            "Full JSON/CSV workspace data export",
            "Priority support from engineering team",
        ],
        featured: false,
    },
];
export const FAQS = [
    {
        q: "Does it work for veg, non-veg and Jain menus?",
        a: "Yes. Every dish carries diet and allergen tags, the weekly menu shows them as badges, and students see them in their portal.",
    },
    {
        q: "What if the internet goes down during a meal?",
        a: "Attendance keeps working. Scans are saved in browser IndexedDB and sync automatically when the connection returns — duplicates are still blocked.",
    },
    {
        q: "How does the forecast work?",
        a: "It blends recent attendance with weekday patterns, the academic calendar (Campus holiday, Exam day, Campus fest), approved leaves, and weather conditions. Managers can override any number.",
    },
    {
        q: "Can students pay or see their bill?",
        a: "Yes. Students see their monthly bill (base fee minus approved leave rebates plus guest meals and optional GST), download a PDF receipt, and can test UPI checkout in Test Mode.",
    },
    {
        q: "Is our data safe from other institutions?",
        a: "Each institution's data is isolated under workspaces/{workspaceId} with Firestore Security Rules enforcing active role membership. Sensitive actions are recorded in an append-only audit log.",
    },
    {
        q: "Is it available in Hindi?",
        a: "Yes. The app ships in English and Hindi, with Indian number and date formats throughout.",
    },
];
export const AUDIENCES = [
    "Engineering colleges",
    "University hostels",
    "Residential schools",
    "Corporate canteens",
    "PG & co-living messes",
    "Medical colleges",
    "Coaching hostels",
    "Hospital kitchens",
];
