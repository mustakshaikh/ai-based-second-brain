"use client";

import { useState, useEffect, useCallback } from "react";
import { DigestType } from "@/types";

interface DigestSection {
  title: string;
  summary: string;
  emailCount: number;
}

interface DigestContent {
  type: DigestType;
  period: string;
  highlights: string;
  sections: DigestSection[];
  totalEmails: number;
}

interface Digest {
  id: string;
  type: string;
  content: DigestContent;
  generatedAt: string;
}

export default function DigestsPage() {
  const [digests, setDigests] = useState<Digest[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateType, setGenerateType] = useState<DigestType>("daily");
  const [error, setError] = useState<string | null>(null);

  const fetchDigests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/digests");
      const data = await res.json();
      setDigests(data.digests ?? []);
    } catch {
      setDigests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDigests();
  }, [fetchDigests]);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/digests/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: generateType }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        fetchDigests();
      }
    } catch {
      setError("Failed to generate digest. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Digests</h1>
          <p className="mt-2 text-gray-600">
            AI-curated summaries of your email activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={generateType}
            onChange={(e) => setGenerateType(e.target.value as DigestType)}
            disabled={generating}
            className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {generating ? "Generating..." : "Generate Digest"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {generating && (
        <div className="mt-6 flex items-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="ml-2 text-sm text-gray-500">
            Analyzing your emails and generating digest...
          </span>
        </div>
      )}

      {loading && !generating && (
        <div className="mt-6 flex items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="ml-2 text-sm text-gray-500">Loading...</span>
        </div>
      )}

      {!loading && !generating && digests.length === 0 && (
        <p className="mt-8 text-center text-sm text-gray-400">
          No digests yet. Generate your first one above.
        </p>
      )}

      {!loading && digests.length > 0 && (
        <div className="mt-6 space-y-6">
          {digests.map((digest) => (
            <div
              key={digest.id}
              className="rounded-lg border border-gray-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      digest.type === "daily"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-purple-100 text-purple-700"
                    }`}
                  >
                    {digest.type === "daily" ? "Daily" : "Weekly"}
                  </span>
                  <span className="text-sm text-gray-500">
                    {digest.content.period}
                  </span>
                </div>
                <span className="text-xs text-gray-400">
                  {digest.content.totalEmails} emails
                </span>
              </div>

              <p className="mt-3 text-sm text-gray-900">
                {digest.content.highlights}
              </p>

              {digest.content.sections.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {digest.content.sections.map((section, i) => (
                    <div
                      key={i}
                      className="rounded-md border border-gray-100 bg-gray-50 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-gray-700">
                          {section.title}
                        </h4>
                        <span className="text-xs text-gray-400">
                          {section.emailCount} emails
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        {section.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-3 text-xs text-gray-400">
                Generated {new Date(digest.generatedAt).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
