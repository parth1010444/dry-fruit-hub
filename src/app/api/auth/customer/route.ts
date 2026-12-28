import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clearCustomerSession, createCustomerSession, getCustomer, hashPassword, verifyPassword } from "@/lib/customer-auth";

const schema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("register"), name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), password: z.string().min(10).max(128) }),
  z.object({ mode: z.literal("login"), email: z.string().trim().email().max(254), password: z.string().min(1).max(128) }),
]);

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your name, email, and password. Passwords must be at least 10 characters." }, { status: 400 });
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) return NextResponse.json({ error: "Account sessions are not configured yet." }, { status: 503 });
  const email = parsed.data.email.toLowerCase();
  try {
    if (parsed.data.mode === "register") {
      const user = await db.user.create({ data: { name: parsed.data.name, email, password: await hashPassword(parsed.data.password), role: "CUSTOMER" }, select: { id: true, name: true, email: true } });
      await createCustomerSession(user.id);
      return NextResponse.json({ user }, { status: 201 });
    }
    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.role !== "CUSTOMER" || !await verifyPassword(parsed.data.password, user.password)) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    await createCustomerSession(user.id);
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return NextResponse.json({ error: "An account with this email already exists. Sign in instead." }, { status: 409 });
    console.error("Customer account request failed", error);
    return NextResponse.json({ error: "Could not access your account right now." }, { status: 503 });
  }
}

export async function DELETE() {
  await clearCustomerSession();
  return NextResponse.json({ ok: true });
}

export async function GET() {
  const user = await getCustomer();
  return NextResponse.json({ user: user ? { id: user.id, name: user.name, email: user.email } : null });
}
