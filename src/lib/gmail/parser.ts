import type { gmail_v1 } from "googleapis";
import type { ParsedEmail } from "@/types";

export function parseGmailMessage(
  message: gmail_v1.Schema$Message
): ParsedEmail {
  const headers = message.payload?.headers ?? [];

  const getHeader = (name: string): string | null => {
    const header = headers.find(
      (h) => h.name?.toLowerCase() === name.toLowerCase()
    );
    return header?.value ?? null;
  };

  const subject = getHeader("Subject");
  const sender = getHeader("From") ?? "unknown";
  const toHeader = getHeader("To");
  const ccHeader = getHeader("Cc");
  const dateHeader = getHeader("Date");

  const recipients: string[] = [];
  if (toHeader) recipients.push(...splitAddresses(toHeader));
  if (ccHeader) recipients.push(...splitAddresses(ccHeader));

  const { text, html } = extractBody(message.payload ?? null);
  const hasAttachments = checkAttachments(message.payload ?? null);

  return {
    gmailId: message.id ?? "",
    threadId: message.threadId ?? null,
    subject,
    sender,
    recipients,
    bodyText: text,
    bodyHtml: html,
    date: dateHeader ? new Date(dateHeader) : new Date(),
    labels: message.labelIds ?? [],
    hasAttachments,
  };
}

function splitAddresses(header: string): string[] {
  return header
    .split(",")
    .map((addr) => addr.trim())
    .filter(Boolean);
}

function extractBody(
  payload: gmail_v1.Schema$MessagePart | null
): { text: string | null; html: string | null } {
  if (!payload) return { text: null, html: null };

  let text: string | null = null;
  let html: string | null = null;

  function walk(part: gmail_v1.Schema$MessagePart) {
    const mimeType = part.mimeType ?? "";

    if (mimeType === "text/plain" && part.body?.data && !text) {
      text = decodeBase64Url(part.body.data);
    } else if (mimeType === "text/html" && part.body?.data && !html) {
      html = decodeBase64Url(part.body.data);
    }

    if (part.parts) {
      for (const child of part.parts) {
        walk(child);
      }
    }
  }

  // Handle single-part messages (no nested parts)
  if (!payload.parts && payload.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    if (payload.mimeType === "text/html") {
      return { text: null, html: decoded };
    }
    return { text: decoded, html: null };
  }

  walk(payload);
  return { text, html };
}

function checkAttachments(
  payload: gmail_v1.Schema$MessagePart | null
): boolean {
  if (!payload) return false;

  function walk(part: gmail_v1.Schema$MessagePart): boolean {
    if (part.filename && part.filename.length > 0) {
      return true;
    }
    if (part.parts) {
      return part.parts.some(walk);
    }
    return false;
  }

  return walk(payload);
}

function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64").toString("utf-8");
}
