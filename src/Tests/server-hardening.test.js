import { afterEach, describe, expect, it } from "vitest";
import { handleGeminiApiRequest, resetGeminiRateLimiterForTests } from "../Backend/gemini.server.js";
import server from "../Backend/server.js";
describe("Server health, security headers, and Gemini rate limiting", () => {
    afterEach(() => {
        resetGeminiRateLimiterForTests();
    });
    it("returns 200 OK with security headers from GET /api/health", async () => {
        const res = await server.fetch(new Request("http://localhost:3000/api/health"), {}, {});
        expect(res.status).toBe(200);
        expect(res.headers.get("x-content-type-options")).toBe("nosniff");
        expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
        expect(res.headers.get("cache-control")).toBe("no-store");
        const body = (await res.json());
        expect(body.status).toBe("ok");
        expect(body.service).toBe("smartmess-foodflow");
        expect(typeof body.geminiConfigured).toBe("boolean");
        expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    });
    it("rejects non-POST methods cleanly on /api/gemini/*", async () => {
        const res = await handleGeminiApiRequest(new Request("http://localhost:3000/api/gemini/chat", { method: "GET" }));
        expect(res?.status).toBe(405);
        expect(res?.headers.get("cache-control")).toBe("no-store");
    });
    it("enforces sliding-window per-client rate limiting with 429 and Retry-After", async () => {
        const headers = {
            "content-type": "application/json",
            "x-forwarded-for": "203.0.113.42",
        };
        for (let i = 0; i < 30; i += 1) {
            const res = await handleGeminiApiRequest(new Request("http://localhost:3000/api/gemini/chat", {
                method: "POST",
                headers,
                body: JSON.stringify({ message: "hi" }),
            }));
            expect(res?.status).not.toBe(429);
        }
        const blocked = await handleGeminiApiRequest(new Request("http://localhost:3000/api/gemini/chat", {
            method: "POST",
            headers,
            body: JSON.stringify({ message: "hi" }),
        }));
        expect(blocked?.status).toBe(429);
        expect(blocked?.headers.get("retry-after")).toBeTruthy();
        const payload = (await blocked?.json());
        expect(payload.code).toBe("RATE_LIMITED");
    });
});
