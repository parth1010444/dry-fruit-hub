import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";

const schema = z.object({ id: z.string().cuid().optional(), markAllRead: z.boolean().optional() }).refine((value) => Boolean(value.id || value.markAllRead), "Choose a notification to mark as read.");

export async function GET() {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to view notifications." }, { status: 401 });
  try {
    const notifications = await db.notification.findMany({ where: { userId: customer.id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, orderId: true, title: true, body: true, readAt: true, createdAt: true } });
    return NextResponse.json({ notifications });
  } catch (error) {
    console.error("Customer notifications failed", error);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to update notifications." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a notification to mark as read." }, { status: 400 });
  try {
    const result = await db.notification.updateMany({ where: { userId: customer.id, ...(parsed.data.id ? { id: parsed.data.id } : {}), readAt: null }, data: { readAt: new Date() } });
    return NextResponse.json({ updated: result.count });
  } catch (error) {
    console.error("Customer notification update failed", error);
    return NextResponse.json({ error: "Could not update notifications." }, { status: 503 });
  }
}
