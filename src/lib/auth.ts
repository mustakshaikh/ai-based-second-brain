import { type NextAuthOptions } from "next-auth";
import type { Adapter, AdapterAccount } from "next-auth/adapters";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db/prisma";

function stripUnknownFields(adapter: Adapter): Adapter {
  const original = adapter.linkAccount;
  adapter.linkAccount = (account: AdapterAccount) => {
    // Remove fields that Google sends but our schema doesn't have
    const { refresh_token_expires_in, ...rest } = account as AdapterAccount & {
      refresh_token_expires_in?: number;
    };
    void refresh_token_expires_in;
    return original!(rest);
  };
  return adapter;
}

export const authOptions: NextAuthOptions = {
  adapter: stripUnknownFields(
    PrismaAdapter(prisma) as Adapter
  ) as NextAuthOptions["adapter"],
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/gmail.readonly",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
    async signIn({ account }) {
      if (account?.provider === "google" && account.access_token) {
        // Update tokens if account already exists (re-auth)
        const existing = await prisma.account.findFirst({
          where: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        });
        if (existing) {
          await prisma.account.update({
            where: { id: existing.id },
            data: {
              access_token: account.access_token,
              refresh_token: account.refresh_token ?? existing.refresh_token,
              expires_at: account.expires_at ?? undefined,
            },
          });
        }
        // If no existing account, PrismaAdapter.linkAccount will create it
      }
      return true;
    },
  },
  pages: {
    signIn: "/login",
  },
};
