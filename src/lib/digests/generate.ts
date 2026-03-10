import { prisma } from "@/lib/db/prisma";
import { anthropic } from "@/lib/ai/claude";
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

export async function generateDigest(
  userId: string,
  type: DigestType
): Promise<{ digestId: string; content: DigestContent }> {
  const now = new Date();
  const since = new Date(now);
  if (type === "daily") {
    since.setDate(since.getDate() - 1);
  } else {
    since.setDate(since.getDate() - 7);
  }

  const emails = await prisma.email.findMany({
    where: {
      userId,
      date: { gte: since },
      bodyText: { not: null },
    },
    orderBy: { date: "desc" },
    take: 50,
    select: {
      subject: true,
      sender: true,
      bodyText: true,
      date: true,
    },
  });

  if (emails.length === 0) {
    const content: DigestContent = {
      type,
      period: `${since.toLocaleDateString()} – ${now.toLocaleDateString()}`,
      highlights: "No emails found for this period.",
      sections: [],
      totalEmails: 0,
    };

    const digest = await prisma.digest.create({
      data: {
        userId,
        type,
        content: content as unknown as Record<string, unknown>,
        generatedAt: now,
      },
    });

    return { digestId: digest.id, content };
  }

  const emailSummaries = emails
    .map(
      (e, i) =>
        `[${i + 1}] From: ${e.sender} | Subject: ${e.subject || "(no subject)"} | Date: ${e.date.toLocaleDateString()}\n${(e.bodyText || "").slice(0, 300)}`
    )
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: `Create a ${type} email digest summarizing these ${emails.length} emails from ${since.toLocaleDateString()} to ${now.toLocaleDateString()}.

${emailSummaries}

Return a JSON object with:
- "highlights": a 2-3 sentence overview of the most important things
- "sections": an array of thematic groupings, each with:
  - "title": category name (e.g. "Work", "Shopping", "Newsletters", "Social")
  - "summary": 1-3 sentence summary of emails in this category
  - "emailCount": number of emails in this category

Return ONLY the JSON object, no other text.`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "{}";

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { highlights: "Could not generate digest.", sections: [] };

  const content: DigestContent = {
    type,
    period: `${since.toLocaleDateString()} – ${now.toLocaleDateString()}`,
    highlights: parsed.highlights || "",
    sections: parsed.sections || [],
    totalEmails: emails.length,
  };

  const digest = await prisma.digest.create({
    data: {
      userId,
      type,
      content: content as unknown as Record<string, unknown>,
      generatedAt: now,
    },
  });

  return { digestId: digest.id, content };
}
