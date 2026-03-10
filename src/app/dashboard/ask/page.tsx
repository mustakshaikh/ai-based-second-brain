"use client";

import { useState, FormEvent } from "react";

interface Source {
  id: string;
  subject: string;
  sender: string;
  date: string;
}

interface QAEntry {
  question: string;
  answer: string;
  sources: Source[];
}

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QAEntry[]>([]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    setLoading(true);
    setQuestion("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (data.error) {
        setHistory((prev) => [
          { question: q, answer: data.error, sources: [] },
          ...prev,
        ]);
      } else {
        setHistory((prev) => [
          { question: q, answer: data.answer, sources: data.sources ?? [] },
          ...prev,
        ]);
      }
    } catch {
      setHistory((prev) => [
        { question: q, answer: "Something went wrong. Please try again.", sources: [] },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Ask Your Inbox</h1>
      <p className="mt-2 text-gray-600">
        Ask questions about your email history and get AI-powered answers.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 flex gap-3">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. What did John say about the project deadline?"
          disabled={loading}
          className="flex-1 rounded-md border border-gray-300 px-4 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>

      {loading && (
        <div className="mt-6 flex items-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="ml-2 text-sm text-gray-500">
            Searching your emails and generating answer...
          </span>
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-6 space-y-6">
          {history.map((entry, i) => (
            <div
              key={i}
              className="rounded-lg border border-gray-200 bg-white p-5"
            >
              <p className="text-sm font-medium text-gray-500">
                {entry.question}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-gray-900">
                {entry.answer}
              </p>
              {entry.sources.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-3">
                  <p className="text-xs font-medium text-gray-400">Sources</p>
                  <div className="mt-2 space-y-1">
                    {entry.sources.map((src) => (
                      <div
                        key={src.id}
                        className="flex items-center justify-between text-xs text-gray-500"
                      >
                        <span className="truncate">
                          {src.subject} — {src.sender}
                        </span>
                        <span className="ml-2 shrink-0">
                          {new Date(src.date).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && history.length === 0 && (
        <div className="mt-12 text-center text-sm text-gray-400">
          Ask anything about your emails — meetings, deadlines, conversations, and more.
        </div>
      )}
    </div>
  );
}
