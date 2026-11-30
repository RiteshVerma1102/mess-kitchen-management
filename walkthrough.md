# Security Summary

During the engineering and security audit of **SmartMess FoodFlow | Campus Kitchen**, Batch 1 identified and remediated the following security, integrity, and reliability risks:

1. **Removed Hardcoded Payment HMAC Fallback & Hardened Idempotency (`src/lib/payments.server.ts`)**:
   - Replaced the static source-code HMAC key fallback with an ephemeral per-process 256-bit secret generated at runtime (`crypto.randomBytes(32)`) whenever `RAZORPAY_KEY_SECRET` is omitted in Test Mode.
   - Replaced `Math.random()` order-ID entropy with `crypto.randomBytes(8)`.
   - Added parameter verification (`workspaceId`, `invoiceId`, `amountPaise`) on idempotency-key hits so mismatched parameters fail with `409 Conflict`, enforced a 32 KB payload limit (`413`), added bounded map pruning for rate-limit and order stores, and redacted `studentName`/`vpa` from `GET /api/payments/order-status`.
2. **Spreadsheet Formula Injection Neutralization (`src/lib/export-helpers.ts`, `src/lib/domain/student-import.ts`)**:
   - Added `sanitizeSpreadsheetCell` across CSV exports (`exportToCSV`), Excel HTML exports (`exportToExcel`), and student import error reports (`buildStudentImportErrorCsv`) so user-supplied values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` (even after leading whitespace) are prefixed with a literal apostrophe (`'`) before rendering, while numeric negatives remain unaffected.
3. **Transactional Payment Integrity & Non-Destructive Monthly Billing (`src/lib/workspace-firestore.ts`, `src/lib/domain/mess-ops.ts`)**:
   - Upgraded `recordPaymentAtomic` and `recordOnlineUpiPaymentAtomic` to execute inside Firestore `runTransaction`, reading authoritative server `paidPaise` to prevent concurrent double-credit or overpayment beyond `totalPayablePaise`.
   - Upgraded `generateMonthlyInvoicesAtomic` to query existing month invoices and perform partial `batch.update` (preserving `paidPaise`, `createdBy`, `createdAt` and recalculating `status`) rather than unconditionally overwriting `paidPaise: 0, status: "unpaid"`, chunked both invoice generation and `bulkImportStudentsAtomic` in 400-write Firestore batches instead of silently truncating at 350/250 records, and accurately calculated cross-month approved leave overlaps.
4. **Input Validation, Resource Cleanup & Route Code-Splitting (`src/routes/student.tsx`, `src/components/modules/lazy-modules.tsx`, `src/lib/offline-attendance.ts`, `src/routes/*.tsx`)**:
   - Enforced strict leave date-range validation (`endDate >= startDate`) in `/student` and guarded against rapid duplicate submissions across student and billing actions.
   - Closed `IDBDatabase` handles cleanly in `finally` blocks in `offline-attendance.ts`.
   - Removed unnecessary named page exports from TanStack route modules to restore route-level bundle splitting.

## PoC Verification

- **Ephemeral Secret, Idempotency Conflict, Body Size Cap & Redacted Order Status**:
  1. Call `POST /api/payments/create-order` with `idempotencyKey: "shared-key-1"`, `amountPaise: 250000`, `workspaceId: "ws-alpha"`, `invoiceId: "inv-1"`. Observe `200 OK`.
  2. Replay `POST /api/payments/create-order` with the same `idempotencyKey: "shared-key-1"` but altered `amountPaise: 100`. Observe `409 Conflict` (`Idempotency key conflict`) instead of silently returning the ₹2,500 order.
  3. Call `GET /api/payments/order-status?orderId=<id>&workspaceId=ws-alpha`. Observe `studentName` and `vpa` are omitted; supplying `&workspaceId=ws-other` returns `404`.
  4. Send a `>32 KB` JSON payload to `POST /api/payments/create-order`. Observe `413 Payload Too Large`.
- **CSV / Excel Formula Injection Neutralization**:
  1. Pass `"=CMD|'/C calc'!A0"` and `" +SUM(1,2)"` to `sanitizeSpreadsheetCell` and `buildStudentImportErrorCsv`.
  2. Verify outputs are prefixed as `"'=CMD|'/C calc'!A0"` and `"' +SUM(1,2)"`, preventing formula execution in Excel/LibreOffice/Sheets while numeric `-42.5` remains `"-42.5"`.
- **Invoice Regeneration Payment Preservation & Cross-Month Leave Overlap**:
  1. Call `computeInvoiceBillFields` with `existingPaidPaise: 150000` and `totalPayablePaise: 367500`; observe `paidPaise` remains `150000` and `status` computes as `"partial"` (`"paid"` when `367500`).
  2. Call `computeLeaveOverlapDaysInMonth("2026-10-29", "2026-11-04", "2026-11")`; observe `4` days credited to November instead of `0`.
- **Student Leave Reverse Date Rejection**:
  1. Open `/student`, select `Leave`, enter Start Date `2026-12-10` and End Date `2026-12-05`.
  2. Observe inline alert `"End date must be on or after the start date."` and disabled Submit button; form submission cannot create a corrupted 1-day leave record.
