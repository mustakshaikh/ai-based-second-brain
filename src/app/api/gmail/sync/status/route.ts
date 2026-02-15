import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import type { SyncStatusResponse } from "@/types";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user, emailCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { syncStatus: true },
    }),
    prisma.email.count({
      where: { userId: session.user.id },
    }),
  ]);

  const response: SyncStatusResponse = {
    status: (user?.syncStatus as SyncStatusResponse["status"]) ?? "idle",
    emailCount,
  };

  return NextResponse.json(response);
}
