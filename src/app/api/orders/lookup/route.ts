import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const schema = z.object({ orderNumber: z.string().trim().min(6).max(40), email: z.string().trim().email().max(254) });

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter the order number and checkout email." }, { status: 400 });
  try {
    const order = await db.order.findFirst({ where: { orderNumber: { equals: parsed.data.orderNumber, mode: "insensitive" }, customerEmail: parsed.data.email.toLowerCase() }, include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } } });
    if (!order) return NextResponse.json({ error: "We could not find an order with those details." }, { status: 404 });
    return NextResponse.json({ order: {
      orderNumber: order.orderNumber, createdAt: order.createdAt, status: order.status, paymentStatus: order.paymentStatus,
      total: Number(order.total), currency: order.currency, courierName: order.courierName, trackingNumber: order.trackingNumber,
      estimatedDelivery: order.estimatedDelivery, dispatchedAt: order.dispatchedAt, deliveredAt: order.deliveredAt,
      items: order.items.map((item) => ({ productName: item.productName, variantLabel: item.variantLabel, quantity: item.quantity, unitPrice: Number(item.unitPrice), lineTotal: Number(item.lineTotal) })),
      statusHistory: order.statusHistory,
    } });
  } catch (error) {
    console.error("Guest order lookup failed", error);
    return NextResponse.json({ error: "Could not look up the order right now." }, { status: 503 });
  }
}
