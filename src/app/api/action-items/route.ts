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
  const status = searchParams.get("status");
  const owner = searchParams.get("owner");

  const where: Record<string, unknown> = { userId: session.user.id };
  if (status) where.status = status;
  if (owner) where.owner = owner;

  const actionItems = await prisma.actionItem.findMany({
    where,
    include: {
      email: {
        select: {
          subject: true,
          sender: true,
          date: true,
        },
      },
    },
    orderBy: [
      { dueDate: { sort: "asc", nulls: "last" } },
      { createdAt: "desc" },
    ],
  });

  return NextResponse.json({ actionItems });
}

export async function PATCH(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { id, status } = body;

  if (!id || !status || !["done", "dismissed"].includes(status)) {
    return NextResponse.json(
      { error: "Invalid request. Provide id and status (done|dismissed)." },
      { status: 400 }
    );
  }

  const existing = await prisma.actionItem.findFirst({
    where: { id, userId: session.user.id },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Action item not found" },
      { status: 404 }
    );
  }

  const updated = await prisma.actionItem.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json({ actionItem: updated });
}
