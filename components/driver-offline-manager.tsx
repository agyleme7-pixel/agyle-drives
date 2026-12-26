"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type QueuedUpdate = { id: string; deliveryId: string; status: string; notes: string; createdAt: number };
const DB_NAME = "agyle-drives-offline";
const STORE = "status-queue";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveUpdate(update: QueuedUpdate) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(update);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function readQueue(): Promise<QueuedUpdate[]> {
  const db = await openDb();
  const rows = await new Promise<QueuedUpdate[]>((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as QueuedUpdate[]).sort((a, b) => a.createdAt - b.createdAt));
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows;
}
async function removeUpdate(id: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function clearQueue() {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export default function DriverOfflineManager() {
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [message, setMessage] = useState("");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/driver-sw.js").then(() => {
        if (!navigator.serviceWorker.controller && sessionStorage.getItem("agyle-driver-sw-reloaded") !== "1") {
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            sessionStorage.setItem("agyle-driver-sw-reloaded", "1");
            window.location.reload();
          }, { once: true });
        }
      }).catch(() => setMessage("Offline app setup could not start. Please reload while online."));
    }

    let running = false;
    const refreshCount = async () => {
      try {
        const rows = await readQueue();
        setQueued(rows.length);
        for (const row of rows) {
          const forms = Array.from(document.querySelectorAll<HTMLFormElement>(".driver-status-form, .driver-complete-form"));
          const form = forms.find((candidate) => candidate.querySelector<HTMLInputElement>('input[name="delivery_id"]')?.value === row.deliveryId);
          const badge = form?.closest(".driver-delivery-card")?.querySelector(".dashboard-status");
          if (badge) {
            badge.textContent = row.status.replace("_", " ");
            badge.className = "dashboard-status status-" + row.status;
          }
        }
      } catch { /* IndexedDB unavailable */ }
    };
    const syncQueue = async () => {
      if (!navigator.onLine || running) return;
      running = true;
      setSyncing(true);
      try {
        const supabase = createClient();
        const rows = await readQueue();
        for (const row of rows) {
          const { error } = await supabase.rpc("driver_update_delivery_status", {
            p_delivery_id: row.deliveryId,
            p_next_status: row.status,
            p_notes: row.notes || null,
          });
          if (error) {
            setMessage("Sync paused: " + error.message);
            break;
          }
          await removeUpdate(row.id);
        }
        const remaining = await readQueue();
        setQueued(remaining.length);
        if (remaining.length === 0) {
          setMessage(rows.length ? "All offline updates synced." : "");
          if (rows.length) window.location.reload();
        }
      } catch {
        setMessage("Updates are saved on this phone and will sync when connection is stable.");
      } finally {
        running = false;
        setSyncing(false);
      }
    };

    const handleOnline = () => { setOnline(true); void syncQueue(); };
    const handleOffline = () => { setOnline(false); setMessage("Offline mode: saved deliveries remain available on this device."); };
    const handleSubmit = async (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !form.matches(".driver-status-form, .driver-complete-form")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const data = new FormData(form);
      const deliveryId = String(data.get("delivery_id") || "");
      const status = String(data.get("status") || "");
      const notes = String(data.get("status_notes") || "");
      if (!deliveryId || !status) return;
      if (status === "failed" && !notes.trim()) {
        setMessage("Please enter a reason for failed delivery.");
        return;
      }
      try {
        await saveUpdate({ id: crypto.randomUUID(), deliveryId, status, notes, createdAt: Date.now() });
        await refreshCount();
        const card = form.closest(".driver-delivery-card");
        const badge = card?.querySelector(".dashboard-status");
        if (badge) {
          badge.textContent = status.replace("_", " ");
          badge.className = "dashboard-status status-" + status;
        }
        setMessage(navigator.onLine ? "Update saved. Syncing…" : "Update saved on this phone. It will sync automatically when internet returns.");
        if (navigator.onLine) void syncQueue();
      } catch {
        setMessage("Could not save offline update. Check available phone storage and try again.");
      }
    };
    const handleClick = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".driver-fullscreen-user .logout-button")) {
        void clearQueue();
        navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_DRIVER_CACHE" });
      }
    };

    document.addEventListener("submit", handleSubmit, true);
    document.addEventListener("click", handleClick, true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void refreshCount();
    const interval = window.setInterval(() => { if (navigator.onLine) void syncQueue(); }, 30000);
    return () => {
      document.removeEventListener("submit", handleSubmit, true);
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.clearInterval(interval);
    };
  }, []);

  return <div className={"driver-offline-status" + (online ? " is-online" : " is-offline")} role="status" aria-live="polite">
    <span className="driver-offline-dot" />
    <span>{online ? (syncing ? "Syncing updates…" : "Online") : "Offline · saved deliveries available"}</span>
    {queued > 0 && <b>{queued} update{queued === 1 ? "" : "s"} waiting</b>}
    {message && <small>{message}</small>}
  </div>;
}
