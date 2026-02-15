import { google } from "googleapis";
import { prisma } from "@/lib/db/prisma";

export async function getValidAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
  });

  if (!account) {
    throw new Error("No Google account linked for this user");
  }

  if (!account.access_token) {
    throw new Error("No access token found");
  }

  // Check if token expires within 5 minutes
  const bufferSeconds = 5 * 60;
  const now = Math.floor(Date.now() / 1000);

  if (account.expires_at && account.expires_at - now > bufferSeconds) {
    return account.access_token;
  }

  // Token expired or about to expire — refresh it
  return refreshAccessToken(account);
}

async function refreshAccessToken(account: {
  id: string;
  refresh_token: string | null;
}): Promise<string> {
  if (!account.refresh_token) {
    throw new Error("No refresh token available. User must re-authenticate.");
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  oauth2Client.setCredentials({ refresh_token: account.refresh_token });

  const { credentials } = await oauth2Client.refreshAccessToken();

  if (!credentials.access_token) {
    throw new Error("Failed to refresh access token");
  }

  const expiresAt = credentials.expiry_date
    ? Math.floor(credentials.expiry_date / 1000)
    : null;

  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: credentials.access_token,
      expires_at: expiresAt,
      ...(credentials.refresh_token && {
        refresh_token: credentials.refresh_token,
      }),
    },
  });

  return credentials.access_token;
}
