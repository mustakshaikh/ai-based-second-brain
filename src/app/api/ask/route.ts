import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { searchEmails } from "@/lib/search/email-search";
import { anthropic } from "@/lib/ai/claude";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const question = typeof body.question === "string" ? body.question.trim() : "";

  if (!question) {
    return NextResponse.json(
      { error: "Please provide a question." },
      { status: 400 }
    );
  }

  // Search for relevant emails to use as context
  const results = await searchEmails(session.user.id, question, 10);

  if (results.length === 0) {
    return NextResponse.json({
      answer:
        "I couldn't find any emails related to your question. Try rephrasing or asking about a different topic.",
      sources: [],
    });
  }

  const context = results
    .map(
      (r, i) =>
        `[Email ${i + 1}] Subject: ${r.subject}\nFrom: ${r.sender}\nDate: ${new Date(r.date).toLocaleDateString()}\nSnippet: ${r.snippet}`
    )
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `You are an AI assistant that answers questions based on the user's email history. Use ONLY the provided emails as context. If the emails don't contain enough information to answer, say so.

Here are the relevant emails:

${context}

Question: ${question}

Answer concisely. Reference specific emails when possible (e.g. "Based on the email from X on Y...").`,
      },
    ],
  });

  const answer =
    response.content[0].type === "text"
      ? response.content[0].text
      : "Sorry, I could not generate an answer.";

  const sources = results.slice(0, 5).map((r) => ({
    id: r.id,
    subject: r.subject,
    sender: r.sender,
    date: r.date,
  }));

  return NextResponse.json({ answer, sources });
}
