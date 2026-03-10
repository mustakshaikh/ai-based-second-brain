import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type");

  const where: Record<string, unknown> = { userId: session.user.id };
  if (type === "daily" || type === "weekly") where.type = type;

  const digests = await prisma.digest.findMany({
    where,
    orderBy: { generatedAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ digests });
}
