import { describe, expect, it } from "vitest";
import { buildStudentImportErrorCsv, parseStudentCsvImport, STUDENT_CSV_TEMPLATE, } from "../JavaScript/lib/domain/student-import.js";
describe("Student Bulk CSV Import & Validation", () => {
    it("parses the official CSV template cleanly with zero errors", () => {
        const res = parseStudentCsvImport(STUDENT_CSV_TEMPLATE, new Set());
        expect(res.totalRows).toBe(3);
        expect(res.validRows).toHaveLength(3);
        expect(res.errors).toHaveLength(0);
        expect(res.validRows[0]).toMatchObject({
            studentCode: "STU-201",
            name: "Aarav Sharma",
            email: "aarav.sharma@campus.edu.in",
            hallName: "Main Dining Hall",
            mealPlan: "Veg",
            status: "Active",
        });
    });
    it("flags duplicates against existing workspace codes and duplicate rows inside the CSV", () => {
        const csv = [
            "studentCode,name,email,hallName,mealPlan,dietaryNotes,status",
            "24CS101,Neha Gupta,neha@campus.edu.in,North Hall,Vegetarian,,Active",
            "24CS102,Bad Email,not-an-email,North Hall,Standard,,Active",
            "24CS103,Valid Student,valid@campus.edu.in,,,No peanuts,On leave",
            "24CS103,Duplicate In Csv,dup@campus.edu.in,North Hall,Vegan,,Active",
            "24CS104,Bad Status,bad@campus.edu.in,North Hall,Standard,,Graduated",
        ].join("\n");
        const res = parseStudentCsvImport(csv, new Set(["24CS101"]), "Central Hall");
        expect(res.totalRows).toBe(5);
        expect(res.validRows).toHaveLength(1);
        expect(res.validRows[0]?.studentCode).toBe("24CS103");
        expect(res.validRows[0]?.hallName).toBe("Central Hall");
        expect(res.validRows[0]?.status).toBe("On leave");
        expect(res.errors).toHaveLength(4);
        expect(res.errors[0]?.error).toContain("already exists");
        expect(res.errors[1]?.error).toContain("Invalid email format");
        expect(res.errors[2]?.error).toContain("multiple times in CSV");
        expect(res.errors[3]?.error).toContain("Invalid status");
        const errCsv = buildStudentImportErrorCsv(res.errors);
        expect(errCsv).toContain("rowNumber,studentCode,name,error");
        expect(errCsv).toContain("24CS101");
    });
    it("reports missing required headers clearly", () => {
        const csv = "email,hall\na@b.com,North";
        const res = parseStudentCsvImport(csv, new Set());
        expect(res.validRows).toHaveLength(0);
        expect(res.errors[0]?.error).toContain("Missing required CSV headers");
    });
});
