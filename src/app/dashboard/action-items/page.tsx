"use client";

import { useState, useEffect, useCallback } from "react";
import { ActionItemStatus } from "@/types";

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  dueDate: string | null;
  status: string;
  createdAt: string;
  email: {
    subject: string | null;
    sender: string;
    date: string;
  } | null;
}

const TABS: { label: string; value: ActionItemStatus }[] = [
  { label: "Open", value: "open" },
  { label: "Done", value: "done" },
  { label: "Dismissed", value: "dismissed" },
];

export default function ActionItemsPage() {
  const [items, setItems] = useState<ActionItem[]>([]);
  const [activeTab, setActiveTab] = useState<ActionItemStatus>("open");
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<string | null>(null);
  const [extractErrors, setExtractErrors] = useState<string[]>([]);

  const fetchItems = useCallback(async (status: ActionItemStatus) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/action-items?status=${status}`);
      const data = await res.json();
      setItems(data.actionItems ?? []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems(activeTab);
  }, [activeTab, fetchItems]);

  async function handleExtract() {
    setExtracting(true);
    setExtractResult(null);
    setExtractErrors([]);
    try {
      const res = await fetch("/api/action-items/extract", { method: "POST" });
      const data = await res.json();
      if (data.error) {
        setExtractResult(data.error);
      } else {
        setExtractResult(
          `Processed ${data.emailsProcessed} emails, found ${data.itemsExtracted} action items.`
        );
        if (data.errors?.length > 0) {
          setExtractErrors(data.errors);
        }
      }
      fetchItems(activeTab);
    } catch {
      setExtractResult("Extraction failed. Please try again.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleUpdateStatus(id: string, status: "done" | "dismissed") {
    try {
      await fetch("/api/action-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // silently fail
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Action Items</h1>
          <p className="mt-2 text-gray-600">
            Track commitments, requests, and deadlines from your emails.
          </p>
        </div>
        <button
          onClick={handleExtract}
          disabled={extracting}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {extracting ? "Extracting..." : "Extract from Emails"}
        </button>
      </div>

      {extractResult && (
        <div className="mt-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {extractResult}
        </div>
      )}

      {extractErrors.length > 0 && (
        <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p className="font-medium">Errors during extraction:</p>
          <ul className="mt-1 list-inside list-disc">
            {extractErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex gap-1 border-b border-gray-200">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`px-4 py-2 text-sm font-medium ${
              activeTab === tab.value
                ? "border-b-2 border-blue-600 text-blue-600"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="mt-6 flex items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="ml-2 text-sm text-gray-500">Loading...</span>
        </div>
      )}

      {!loading && items.length === 0 && (
        <p className="mt-6 text-center text-sm text-gray-500">
          No {activeTab} action items.
        </p>
      )}

      {!loading && items.length > 0 && (
        <div className="mt-6 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-gray-200 bg-white p-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="font-medium text-gray-900">
                    {item.description}
                  </p>
                  {item.email && (
                    <p className="mt-1 text-sm text-gray-500">
                      From: {item.email.sender}
                      {item.email.subject && ` — ${item.email.subject}`}
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-3 text-xs text-gray-400">
                    <span className="rounded bg-gray-100 px-2 py-0.5">
                      {item.owner === "me" ? "You" : "Other"}
                    </span>
                    {item.dueDate && (
                      <span>
                        Due: {new Date(item.dueDate).toLocaleDateString()}
                      </span>
                    )}
                    {item.email && (
                      <span>
                        {new Date(item.email.date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                {activeTab === "open" && (
                  <div className="ml-4 flex shrink-0 gap-2">
                    <button
                      onClick={() => handleUpdateStatus(item.id, "done")}
                      className="rounded-md border border-green-300 px-3 py-1 text-xs font-medium text-green-700 hover:bg-green-50"
                    >
                      Mark Done
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(item.id, "dismissed")}
                      className="rounded-md border border-gray-300 px-3 py-1 text-xs font-medium text-gray-500 hover:bg-gray-50"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
