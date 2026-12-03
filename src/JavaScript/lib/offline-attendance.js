/**
 * FoodFlow Pro Max - Offline Attendance Engine
 * IndexedDB offline queue + local fallback + auto-sync for mess counters.
 */
const DB_NAME = "foodflow_attendance_offline";
const DB_VERSION = 1;
const STORE_NAME = "queued_scans";
function openDb() {
    return new Promise((resolve, reject) => {
        if (typeof window === "undefined" || !window.indexedDB) {
            reject(new Error("IndexedDB is not available in this environment"));
            return;
        }
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "clientUuid" });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}
export async function queueAttendance(record) {
    let db = null;
    try {
        db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(record);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
            tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
        });
    }
    catch {
        // LocalStorage fallback
        try {
            const stored = localStorage.getItem("foodflow_offline_scans") || "[]";
            const list = JSON.parse(stored);
            const filtered = list.filter((r) => r.clientUuid !== record.clientUuid);
            filtered.push(record);
            localStorage.setItem("foodflow_offline_scans", JSON.stringify(filtered));
        }
        catch {
            // ignore
        }
    }
    finally {
        db?.close();
    }
}
export async function getPendingAttendanceQueue() {
    let db = null;
    try {
        db = await openDb();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);
            const req = store.getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
    }
    catch {
        try {
            const stored = localStorage.getItem("foodflow_offline_scans") || "[]";
            return JSON.parse(stored);
        }
        catch {
            return [];
        }
    }
    finally {
        db?.close();
    }
}
export async function removeSyncedAttendance(clientUuids) {
    if (!clientUuids.length)
        return;
    let db = null;
    try {
        db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            clientUuids.forEach((id) => store.delete(id));
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
    catch {
        try {
            const stored = localStorage.getItem("foodflow_offline_scans") || "[]";
            const list = JSON.parse(stored);
            const filtered = list.filter((r) => !clientUuids.includes(r.clientUuid));
            localStorage.setItem("foodflow_offline_scans", JSON.stringify(filtered));
        }
        catch {
            // ignore
        }
    }
    finally {
        db?.close();
    }
}
export async function syncPendingAttendance(syncRecord) {
    const queue = await getPendingAttendanceQueue();
    const report = {
        success: true,
        totalAttempted: queue.length,
        syncedCount: 0,
        duplicateCount: 0,
        failedCount: 0,
        errors: [],
    };
    if (!queue.length)
        return report;
    const syncedIds = [];
    for (const record of queue) {
        try {
            const ok = await syncRecord(record);
            if (ok) {
                syncedIds.push(record.clientUuid);
                report.syncedCount++;
            }
            else {
                report.failedCount++;
            }
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.toLowerCase().includes("duplicate") || msg.toLowerCase().includes("already")) {
                syncedIds.push(record.clientUuid);
                report.duplicateCount++;
            }
            else {
                report.failedCount++;
                report.errors.push(msg);
            }
        }
    }
    if (syncedIds.length > 0) {
        await removeSyncedAttendance(syncedIds);
    }
    report.success = report.failedCount === 0;
    return report;
}
