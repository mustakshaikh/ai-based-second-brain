import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateDigest } from "@/lib/digests/generate";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const type = body.type === "weekly" ? "weekly" : "daily";

  try {
    const result = await generateDigest(session.user.id, type);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Digest generation failed:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to generate digest: ${msg}` },
      { status: 500 }
    );
  }
}
