import { NextResponse } from "next/server";
import { getCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";

export async function GET() {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to view your orders." }, { status: 401 });
  try {
    const orders = await db.order.findMany({ where: { userId: customer.id }, include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ orders: orders.map((order) => ({ orderNumber: order.orderNumber, createdAt: order.createdAt, status: order.status, paymentStatus: order.paymentStatus, total: Number(order.total), currency: order.currency, estimatedDelivery: order.estimatedDelivery, courierName: order.courierName, trackingNumber: order.trackingNumber, items: order.items.map((item) => ({ productName: item.productName, variantLabel: item.variantLabel, quantity: item.quantity, lineTotal: Number(item.lineTotal) })), statusHistory: order.statusHistory.map(({ id, newStatus, createdAt }) => ({ id, newStatus, createdAt })) })) });
  } catch (error) {
    console.error("Customer order history failed", error);
    return NextResponse.json({ error: "Could not load your orders." }, { status: 503 });
  }
}
