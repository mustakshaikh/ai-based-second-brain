import { prisma } from "@/lib/db/prisma";
import { getValidAccessToken } from "./token-manager";
import { fetchMessages, fetchMessagesBatch } from "./client";
import type { SyncResult, ParsedEmail } from "@/types";

const SYNC_LIMIT = 1000;

export async function syncEmails(
  userId: string,
  options?: { pageToken?: string }
): Promise<SyncResult> {
  // Check if already syncing (prevent concurrent syncs)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { syncStatus: true },
  });

  if (user?.syncStatus === "syncing" && !options?.pageToken) {
    return { emailsProcessed: 0, nextPageToken: null, status: "syncing" };
  }

  try {
    // Mark as syncing
    await prisma.user.update({
      where: { id: userId },
      data: { syncStatus: "syncing" },
    });

    // Get valid access token
    const accessToken = await getValidAccessToken(userId);

    // Fetch message list
    const { messages, nextPageToken } = await fetchMessages(accessToken, {
      maxResults: 100,
      pageToken: options?.pageToken,
    });

    if (messages.length === 0) {
      await prisma.user.update({
        where: { id: userId },
        data: { syncStatus: "synced" },
      });
      return { emailsProcessed: 0, nextPageToken: null, status: "synced" };
    }

    // Batch-fetch full message details
    const messageIds = messages
      .map((m) => m.id)
      .filter((id): id is string => id != null);

    const parsedEmails = await fetchMessagesBatch(accessToken, messageIds);

    // Upsert emails and threads
    await upsertEmails(userId, parsedEmails);

    // Check if we've hit the sync limit
    const totalEmails = await prisma.email.count({ where: { userId } });
    const limitReached = totalEmails >= SYNC_LIMIT;

    const effectiveNextPageToken = limitReached ? null : nextPageToken;
    const status = effectiveNextPageToken ? "syncing" : "synced";

    if (!effectiveNextPageToken) {
      await prisma.user.update({
        where: { id: userId },
        data: { syncStatus: "synced" },
      });
    }

    return {
      emailsProcessed: parsedEmails.length,
      nextPageToken: effectiveNextPageToken,
      status,
    };
  } catch (error) {
    await prisma.user.update({
      where: { id: userId },
      data: { syncStatus: "error" },
    });
    throw error;
  }
}

async function upsertEmails(
  userId: string,
  emails: ParsedEmail[]
): Promise<void> {
  for (const email of emails) {
    // Upsert thread if threadId exists
    let threadDbId: string | null = null;
    if (email.threadId) {
      const thread = await prisma.thread.upsert({
        where: {
          userId_gmailThreadId: {
            userId,
            gmailThreadId: email.threadId,
          },
        },
        create: {
          userId,
          gmailThreadId: email.threadId,
          subject: email.subject,
          participantEmails: [
            email.sender,
            ...email.recipients,
          ],
          emailCount: 1,
          lastActivity: email.date,
        },
        update: {
          emailCount: { increment: 1 },
          lastActivity: email.date,
          participantEmails: {
            push: [email.sender, ...email.recipients],
          },
        },
      });
      threadDbId = thread.id;
    }

    await prisma.email.upsert({
      where: {
        userId_gmailId: {
          userId,
          gmailId: email.gmailId,
        },
      },
      create: {
        userId,
        gmailId: email.gmailId,
        threadId: threadDbId,
        subject: email.subject,
        sender: email.sender,
        recipients: email.recipients,
        bodyText: email.bodyText,
        bodyHtml: email.bodyHtml,
        date: email.date,
        labels: email.labels,
        hasAttachments: email.hasAttachments,
      },
      update: {
        subject: email.subject,
        sender: email.sender,
        recipients: email.recipients,
        bodyText: email.bodyText,
        bodyHtml: email.bodyHtml,
        date: email.date,
        labels: email.labels,
        hasAttachments: email.hasAttachments,
      },
    });
  }
}
