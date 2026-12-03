import "../JavaScript/lib/error-capture.js";
import { consumeLastCapturedError } from "../JavaScript/lib/error-capture.js";
import { renderErrorPage } from "../JavaScript/lib/error-page.js";
import { handleGeminiApiRequest } from "./gemini.server.js";
import { handlePaymentsApiRequest } from "./payments.server.js";
let serverEntryPromise;
async function getServerEntry() {
    if (!serverEntryPromise) {
        serverEntryPromise = import("@tanstack/react-start/server-entry").then((m) => (m.default ?? m));
    }
    return serverEntryPromise;
}
// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response) {
    if (response.status < 500)
        return response;
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json"))
        return response;
    const body = await response.clone().text();
    if (!isH3SwallowedErrorBody(body))
        return response;
    console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
    return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
    });
}
function isH3SwallowedErrorBody(body) {
    try {
        const payload = JSON.parse(body);
        return payload.unhandled === true && payload.message === "HTTPError";
    }
    catch {
        return false;
    }
}
function withSecurityHeaders(response) {
    const headers = new Headers(response.headers);
    if (!headers.has("x-content-type-options")) {
        headers.set("x-content-type-options", "nosniff");
    }
    if (!headers.has("referrer-policy")) {
        headers.set("referrer-policy", "strict-origin-when-cross-origin");
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
function handleHealthRequest(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/health")
        return null;
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(JSON.stringify({ error: "Method not allowed" }), {
            status: 405,
            headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
            },
        });
    }
    return new Response(JSON.stringify({
        status: "ok",
        service: "smartmess-foodflow",
        geminiConfigured: Boolean(process.env["GEMINI_API_KEY"]?.trim()),
        razorpayTestModeConfigured: Boolean(process.env["RAZORPAY_KEY_ID"]?.trim().startsWith("rzp_test_") &&
            process.env["RAZORPAY_KEY_SECRET"]?.trim()),
        timestamp: new Date().toISOString(),
    }), {
        status: 200,
        headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
    async fetch(request, env, ctx) {
        try {
            const healthResponse = handleHealthRequest(request);
            if (healthResponse)
                return withSecurityHeaders(healthResponse);
            const geminiResponse = await handleGeminiApiRequest(request);
            if (geminiResponse)
                return withSecurityHeaders(geminiResponse);
            const paymentsResponse = await handlePaymentsApiRequest(request);
            if (paymentsResponse)
                return withSecurityHeaders(paymentsResponse);
            const handler = await getServerEntry();
            const response = await handler.fetch(request, env, ctx);
            return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response));
        }
        catch (error) {
            console.error(error);
            return withSecurityHeaders(new Response(renderErrorPage(), {
                status: 500,
                headers: { "content-type": "text/html; charset=utf-8" },
            }));
        }
    },
};
