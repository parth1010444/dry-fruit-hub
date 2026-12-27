import { NextRequest, NextResponse } from "next/server";
import { createAdminSession, validAdminCredentials } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.email !== "string" || typeof body.password !== "string" || body.password.length > 256) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  if (!validAdminCredentials(body.email, body.password)) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  await createAdminSession();
  return NextResponse.json({ ok: true });
}
export async function DELETE() { const { clearAdminSession } = await import("@/lib/auth"); await clearAdminSession(); return NextResponse.json({ ok: true }); }
