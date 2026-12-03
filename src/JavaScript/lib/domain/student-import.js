export const STUDENT_CSV_TEMPLATE = [
    "studentCode,name,email,hallName,mealPlan,dietaryNotes,status",
    "STU-201,Aarav Sharma,aarav.sharma@campus.edu.in,Main Dining Hall,Veg,No onion/garlic on Tue,Active",
    "STU-202,Priya Verma,priya.verma@campus.edu.in,Hostel 2 Hall,Non-Veg,,Active",
    "STU-203,Rohan Jain,rohan.jain@campus.edu.in,Main Dining Hall,Jain,Strict Jain meal,Active",
].join("\n");
function splitCsvLine(line) {
    const cells = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i += 1;
            }
            else {
                inQuotes = !inQuotes;
            }
        }
        else if (ch === "," && !inQuotes) {
            cells.push(current.trim());
            current = "";
        }
        else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}
function normalizeHeaderKey(raw) {
    return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}
function normalizeStatus(raw) {
    const clean = raw.trim().toLowerCase();
    if (!clean || clean === "active")
        return "Active";
    if (clean === "on leave" || clean === "on_leave" || clean === "leave")
        return "On leave";
    if (clean === "suspended" || clean === "inactive")
        return "Suspended";
    return null;
}
export function parseStudentCsvImport(csvText, existingCodes, defaultHallName = "Main Dining Hall") {
    const cleanedText = csvText.replace(/^\uFEFF/, "").trim();
    if (!cleanedText) {
        return {
            totalRows: 0,
            validRows: [],
            errors: [{ rowNumber: 1, studentCode: "", name: "", error: "CSV file is empty." }],
        };
    }
    const lines = cleanedText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
    if (lines.length < 2) {
        return {
            totalRows: 0,
            validRows: [],
            errors: [
                {
                    rowNumber: 1,
                    studentCode: "",
                    name: "",
                    error: "Include a header row plus at least one student data row.",
                },
            ],
        };
    }
    const headerCells = splitCsvLine(lines[0]).map(normalizeHeaderKey);
    const colIndex = (aliases) => headerCells.findIndex((h) => aliases.includes(h));
    const codeIdx = colIndex(["studentcode", "rollno", "rollnumber", "code", "id"]);
    const nameIdx = colIndex(["name", "fullname", "studentname"]);
    const emailIdx = colIndex(["email", "emailaddress"]);
    const hallIdx = colIndex(["hallname", "hall", "dininghall", "hostel"]);
    const planIdx = colIndex(["mealplan", "plan", "diet"]);
    const notesIdx = colIndex(["dietarynotes", "notes", "allergies"]);
    const statusIdx = colIndex(["status"]);
    if (codeIdx < 0 || nameIdx < 0) {
        return {
            totalRows: Math.max(0, lines.length - 1),
            validRows: [],
            errors: [
                {
                    rowNumber: 1,
                    studentCode: "",
                    name: "",
                    error: "Missing required CSV headers: studentCode (or rollNo) and name (or fullName).",
                },
            ],
        };
    }
    const normalizedExisting = new Set(Array.from(existingCodes)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean));
    const seenInCsv = new Set();
    const validRows = [];
    const errors = [];
    for (let i = 1; i < lines.length; i += 1) {
        const rowNumber = i + 1;
        const cells = splitCsvLine(lines[i]);
        const rawCode = (cells[codeIdx] ?? "").trim().toUpperCase();
        const rawName = (cells[nameIdx] ?? "").trim();
        const rawEmail = emailIdx >= 0 ? (cells[emailIdx] ?? "").trim().toLowerCase() : "";
        const rawHall = hallIdx >= 0 ? (cells[hallIdx] ?? "").trim() : "";
        const rawPlan = planIdx >= 0 ? (cells[planIdx] ?? "").trim() : "";
        const rawNotes = notesIdx >= 0 ? (cells[notesIdx] ?? "").trim() : "";
        const rawStatus = statusIdx >= 0 ? (cells[statusIdx] ?? "").trim() : "Active";
        if (!rawCode || rawCode.length > 40 || !/^[A-Z0-9_-]+$/.test(rawCode)) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: "Invalid or missing studentCode (use 1–40 letters, digits, '-' or '_').",
            });
            continue;
        }
        if (rawName.length < 2 || rawName.length > 120) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: "Student name must be 2–120 characters.",
            });
            continue;
        }
        if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: `Invalid email format "${rawEmail}".`,
            });
            continue;
        }
        const normalizedStatus = normalizeStatus(rawStatus);
        if (!normalizedStatus) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: `Invalid status "${rawStatus}" (allowed: Active, On leave, Suspended).`,
            });
            continue;
        }
        if (normalizedExisting.has(rawCode)) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: `Duplicate studentCode "${rawCode}" already exists in workspace.`,
            });
            continue;
        }
        if (seenInCsv.has(rawCode)) {
            errors.push({
                rowNumber,
                studentCode: rawCode,
                name: rawName,
                error: `Duplicate studentCode "${rawCode}" appears multiple times in CSV.`,
            });
            continue;
        }
        seenInCsv.add(rawCode);
        validRows.push({
            rowNumber,
            studentCode: rawCode,
            name: rawName.slice(0, 120),
            email: rawEmail.slice(0, 160),
            hallName: (rawHall || defaultHallName).slice(0, 100),
            mealPlan: (rawPlan || "Standard").slice(0, 60),
            dietaryNotes: rawNotes.slice(0, 300),
            status: normalizedStatus,
        });
    }
    return {
        totalRows: lines.length - 1,
        validRows,
        errors,
    };
}
export function buildStudentImportErrorCsv(errors) {
    const esc = (v) => {
        const raw = typeof v === "number" ? String(v) : String(v);
        const safe = typeof v === "string" && /^[\s\u00A0]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
        return `"${safe.replace(/"/g, '""')}"`;
    };
    return [
        "rowNumber,studentCode,name,error",
        ...errors.map((e) => [esc(e.rowNumber), esc(e.studentCode), esc(e.name), esc(e.error)].join(",")),
    ].join("\n");
}
