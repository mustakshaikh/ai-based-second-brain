import { NextResponse } from "next/server";

export async function POST() {
  // TODO: Implement Q&A with Claude
  return NextResponse.json({ message: "Q&A not yet implemented" }, { status: 501 });
}
