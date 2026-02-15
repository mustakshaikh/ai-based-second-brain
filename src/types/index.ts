export type SyncStatus = "idle" | "syncing" | "synced" | "error";

export type ActionItemOwner = "me" | "other";
export type ActionItemStatus = "open" | "done" | "dismissed";
export type TagType = "project" | "person" | "topic";
export type DigestType = "daily" | "weekly";

export interface SearchResult {
  id: string;
  subject: string;
  sender: string;
  date: string;
  snippet: string;
  score: number;
  tags: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: EmailSource[];
  createdAt: string;
}

export interface EmailSource {
  emailId: string;
  subject: string;
  sender: string;
  date: string;
  snippet: string;
}

export interface ParsedEmail {
  gmailId: string;
  threadId: string | null;
  subject: string | null;
  sender: string;
  recipients: string[];
  bodyText: string | null;
  bodyHtml: string | null;
  date: Date;
  labels: string[];
  hasAttachments: boolean;
}

export interface SyncResult {
  emailsProcessed: number;
  nextPageToken: string | null;
  status: SyncStatus;
}

export interface SyncStatusResponse {
  status: SyncStatus;
  emailCount: number;
}
