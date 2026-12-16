import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({ status: "ok", app: "CFRSI Learn", timestamp: new Date().toISOString() });
}