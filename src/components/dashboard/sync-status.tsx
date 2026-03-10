"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, useCallback, useRef } from "react";
import type { SyncResult, SyncStatusResponse, SyncStatus } from "@/types";

export function SyncStatusPanel() {
  const { data: session } = useSession();
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [emailCount, setEmailCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/gmail/sync/status");
      if (!res.ok) return;
      const data: SyncStatusResponse = await res.json();
      setStatus(data.status);
      setEmailCount(data.emailCount);
    } catch {
      // Silently fail on status poll
    }
  }, []);

  // Poll status while syncing
  useEffect(() => {
    if (status === "syncing") {
      pollingRef.current = setInterval(fetchStatus, 2000);
    } else if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [status, fetchStatus]);

  // Fetch initial status on mount
  useEffect(() => {
    if (session?.user) {
      fetchStatus();
    }
  }, [session, fetchStatus]);

  const startSync = useCallback(
    async (pageToken?: string) => {
      setError(null);
      setStatus("syncing");

      try {
        const res = await fetch("/api/gmail/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageToken }),
        });

        if (!res.ok) {
          throw new Error("Sync request failed");
        }

        const data: SyncResult = await res.json();
        setStatus(data.status);

        // Continue pagination if there's more
        if (data.nextPageToken) {
          // Small delay to avoid hammering the API
          setTimeout(() => startSync(data.nextPageToken!), 2000);
        } else {
          fetchStatus();
        }
      } catch (err) {
        setStatus("error");
        setError(err instanceof Error ? err.message : "Sync failed");
      }
    },
    [fetchStatus]
  );

  if (!session?.user) return null;

  const statusConfig: Record<
    SyncStatus,
    { label: string; color: string }
  > = {
    idle: { label: "Not synced", color: "bg-gray-100 text-gray-700" },
    syncing: { label: "Syncing...", color: "bg-blue-100 text-blue-700" },
    synced: { label: "Synced", color: "bg-green-100 text-green-700" },
    error: { label: "Error", color: "bg-red-100 text-red-700" },
  };

  const { label, color } = statusConfig[status];

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Gmail Sync</h2>
          <div className="mt-2 flex items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}
            >
              {label}
            </span>
            <span className="text-sm text-gray-500">
              {emailCount.toLocaleString()} emails
            </span>
          </div>
          {error && (
            <p className="mt-2 text-sm text-red-600">{error}</p>
          )}
        </div>
        <button
          onClick={() => startSync()}
          disabled={status === "syncing"}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "syncing" ? "Syncing..." : "Sync Gmail"}
        </button>
      </div>
    </div>
  );
}
