import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  status: z.enum(["PROCESSING", "PACKED", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED"]).optional(),
  courierName: z.string().trim().max(100).nullable().optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
  estimatedDelivery: z.string().datetime().nullable().optional(),
  remarks: z.string().trim().max(500).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one update.");

const nextStatus: Record<string, string> = { CONFIRMED: "PROCESSING", PROCESSING: "PACKED", PACKED: "DISPATCHED", DISPATCHED: "OUT_FOR_DELIVERY", OUT_FOR_DELIVERY: "DELIVERED" };

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid order update.", details: parsed.error.flatten() }, { status: 400 });
  const { id } = await params;
  const current = await db.order.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const { status, remarks, estimatedDelivery, ...metadata } = parsed.data;
  if (status && nextStatus[current.status] !== status) return NextResponse.json({ error: `This order cannot move from ${current.status} to ${status}.` }, { status: 409 });
  if (status && current.paymentStatus !== "CAPTURED") return NextResponse.json({ error: "Only paid orders can move through fulfillment." }, { status: 409 });
  if (status === "DISPATCHED" && !((metadata.courierName ?? current.courierName) && (metadata.trackingNumber ?? current.trackingNumber))) return NextResponse.json({ error: "Add the courier and tracking number before dispatch." }, { status: 400 });
  try {
    const order = await db.$transaction(async (tx) => {
      const updated = await tx.order.update({ where: { id }, data: {
        ...metadata,
        ...(estimatedDelivery !== undefined ? { estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : null } : {}),
        ...(status ? { status, ...(status === "DISPATCHED" ? { dispatchedAt: new Date() } : {}), ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}), statusHistory: { create: { previousStatus: current.status, newStatus: status, updatedBy: "ADMIN", remarks: remarks || null } } } : {}),
      } });
      return updated;
    });
    return NextResponse.json({ order: { ...order, subtotal: Number(order.subtotal), deliveryFee: Number(order.deliveryFee), discount: Number(order.discount), total: Number(order.total) } });
  } catch (error) {
    console.error("Admin order update failed", error);
    return NextResponse.json({ error: "Could not update this order." }, { status: 500 });
  }
}
