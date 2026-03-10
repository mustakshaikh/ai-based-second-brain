import { google } from "googleapis";
import { parseGmailMessage } from "./parser";
import type { ParsedEmail } from "@/types";

export function getGmailClient(accessToken: string) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.gmail({ version: "v1", auth });
}

export async function fetchMessages(
  accessToken: string,
  options: { maxResults?: number; pageToken?: string; query?: string } = {}
) {
  const gmail = getGmailClient(accessToken);
  const { maxResults = 100, pageToken, query } = options;

  const response = await gmail.users.messages.list({
    userId: "me",
    maxResults,
    pageToken,
    q: query,
  });

  return {
    messages: response.data.messages ?? [],
    nextPageToken: response.data.nextPageToken ?? null,
  };
}

export async function fetchMessage(accessToken: string, messageId: string) {
  const gmail = getGmailClient(accessToken);

  const response = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full",
  });

  return response.data;
}

export async function fetchMessagesBatch(
  accessToken: string,
  messageIds: string[],
  batchSize = 20
): Promise<ParsedEmail[]> {
  const results: ParsedEmail[] = [];

  for (let i = 0; i < messageIds.length; i += batchSize) {
    const batch = messageIds.slice(i, i + batchSize);

    const settled = await Promise.allSettled(
      batch.map((id) => fetchMessageWithRetry(accessToken, id))
    );

    for (const result of settled) {
      if (result.status === "fulfilled") {
        results.push(parseGmailMessage(result.value));
      }
    }

    // Pause between batches to stay within rate limits
    if (i + batchSize < messageIds.length) {
      await sleep(1000);
    }
  }

  return results;
}

async function fetchMessageWithRetry(
  accessToken: string,
  messageId: string,
  maxRetries = 3
) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fetchMessage(accessToken, messageId);
    } catch (error: unknown) {
      const status = (error as { status?: number }).status;
      if ((status === 429 || status === 403) && attempt < maxRetries) {
        // Exponential backoff: 2s, 4s, 8s
        await sleep(2000 * Math.pow(2, attempt));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Max retries exceeded");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
