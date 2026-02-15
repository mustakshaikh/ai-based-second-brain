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
  batchSize = 50
): Promise<ParsedEmail[]> {
  const results: ParsedEmail[] = [];

  for (let i = 0; i < messageIds.length; i += batchSize) {
    const batch = messageIds.slice(i, i + batchSize);

    const settled = await Promise.allSettled(
      batch.map((id) => fetchMessage(accessToken, id))
    );

    for (const result of settled) {
      if (result.status === "fulfilled") {
        results.push(parseGmailMessage(result.value));
      }
    }
  }

  return results;
}
