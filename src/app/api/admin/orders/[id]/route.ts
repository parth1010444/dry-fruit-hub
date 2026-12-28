import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyCustomerOfOrderEvent } from "@/lib/notifications";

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
    if (status && current.userId) {
      const deliveryDetails = status === "DISPATCHED" ? ` ${order.courierName ?? ""} tracking number: ${order.trackingNumber ?? ""}.` : "";
      const eta = order.estimatedDelivery ? ` Estimated delivery: ${order.estimatedDelivery.toLocaleDateString("en-IN")}.` : "";
      await notifyCustomerOfOrderEvent({ eventKey: `${order.id}:${status}`, userId: current.userId, orderId: order.id, email: current.customerEmail, phone: current.customerPhone, title: `Order ${status.replaceAll("_", " ").toLowerCase()} · ${order.orderNumber}`, body: `Your order ${order.orderNumber} is now ${status.replaceAll("_", " ").toLowerCase()}.${deliveryDetails}${eta}` });
    }
    const etaChanged = estimatedDelivery !== undefined && (estimatedDelivery ? current.estimatedDelivery?.getTime() !== new Date(estimatedDelivery).getTime() : current.estimatedDelivery !== null);
    if (etaChanged && current.userId) {
      const eta = order.estimatedDelivery?.toLocaleDateString("en-IN");
      await notifyCustomerOfOrderEvent({ eventKey: `${order.id}:ETA:${order.estimatedDelivery?.toISOString() ?? "REMOVED"}`, userId: current.userId, orderId: order.id, email: current.customerEmail, phone: current.customerPhone, title: `Delivery estimate updated · ${order.orderNumber}`, body: eta ? `The current estimated delivery date for order ${order.orderNumber} is ${eta}.` : `The estimated delivery date for order ${order.orderNumber} has been removed.` });
    }
    return NextResponse.json({ order: { ...order, subtotal: Number(order.subtotal), deliveryFee: Number(order.deliveryFee), discount: Number(order.discount), total: Number(order.total) } });
  } catch (error) {
    console.error("Admin order update failed", error);
    return NextResponse.json({ error: "Could not update this order." }, { status: 500 });
  }
}
