import { NextResponse } from "next/server";

export async function GET() {
  // TODO: Fetch action items for current user
  return NextResponse.json({ actionItems: [] });
}
