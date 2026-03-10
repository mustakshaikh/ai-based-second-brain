import { prisma } from "@/lib/db/prisma";
import { anthropic } from "@/lib/ai/claude";

interface ExtractedItem {
  description: string;
  owner: "me" | "other";
  dueDate: string | null;
}

interface ExtractionResult {
  emailsProcessed: number;
  itemsExtracted: number;
  errors: string[];
}

export async function extractActionItems(
  userId: string,
  batchSize = 10
): Promise<ExtractionResult> {
  const emails = await prisma.email.findMany({
    where: {
      userId,
      processedAt: null,
      bodyText: { not: null },
    },
    take: batchSize,
    orderBy: { date: "desc" },
    select: {
      id: true,
      subject: true,
      bodyText: true,
      sender: true,
    },
  });

  if (emails.length === 0) {
    return { emailsProcessed: 0, itemsExtracted: 0, errors: [] };
  }

  let processed = 0;
  let totalItems = 0;
  const errors: string[] = [];

  for (const email of emails) {
    if (!email.bodyText || email.bodyText.trim().length === 0) {
      await prisma.email.update({
        where: { id: email.id },
        data: { processedAt: new Date() },
      });
      processed++;
      continue;
    }

    const truncatedBody = email.bodyText.slice(0, 3000);

    try {
      const response = await anthropic.messages.create({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: `Analyze this email and extract any action items (tasks, commitments, requests, deadlines).

Subject: ${email.subject || "(no subject)"}
From: ${email.sender}
Body:
${truncatedBody}

Return a JSON array of action items. Each item should have:
- "description": a concise description of the action item
- "owner": "me" if I need to do something, "other" if someone else committed to doing something
- "dueDate": ISO date string if a deadline is mentioned, or null

If there are no action items, return an empty array [].
Return ONLY the JSON array, no other text.`,
          },
        ],
      });

      const text =
        response.content[0].type === "text" ? response.content[0].text : "[]";

      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        errors.push(
          `Email "${email.subject}": Could not parse AI response`
        );
        await prisma.email.update({
          where: { id: email.id },
          data: { processedAt: new Date() },
        });
        processed++;
        continue;
      }

      const items: ExtractedItem[] = JSON.parse(jsonMatch[0]);

      if (items.length > 0) {
        await prisma.actionItem.createMany({
          data: items.map((item) => ({
            userId,
            emailId: email.id,
            description: item.description,
            owner: item.owner,
            dueDate: item.dueDate ? new Date(item.dueDate) : null,
            status: "open",
          })),
        });
        totalItems += items.length;
      }

      await prisma.email.update({
        where: { id: email.id },
        data: { processedAt: new Date() },
      });
      processed++;
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Unknown error";
      errors.push(`Email "${email.subject}": ${msg}`);
      console.error(`Failed to process email ${email.id}:`, error);
    }
  }

  return { emailsProcessed: processed, itemsExtracted: totalItems, errors };
}
