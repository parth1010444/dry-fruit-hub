import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { OrderStatus, Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const status = request.nextUrl.searchParams.get("status") ?? "";
  const where: Prisma.OrderWhereInput = {
    ...(Object.values(OrderStatus).includes(status as OrderStatus) ? { status: status as OrderStatus } : {}),
    ...(query ? { OR: [
      { orderNumber: { contains: query, mode: "insensitive" } },
      { customerName: { contains: query, mode: "insensitive" } },
      { customerEmail: { contains: query, mode: "insensitive" } },
    ] } : {}),
  };
  try {
    const orders = await db.order.findMany({ where, include: { items: true, statusHistory: { orderBy: { createdAt: "desc" } } }, orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ orders: orders.map((order) => ({ ...order, subtotal: Number(order.subtotal), deliveryFee: Number(order.deliveryFee), discount: Number(order.discount), total: Number(order.total), items: order.items.map((item) => ({ ...item, unitPrice: Number(item.unitPrice), lineTotal: Number(item.lineTotal) })) })) });
  } catch (error) {
    console.error("Admin order list failed", error);
    return NextResponse.json({ error: "Could not load orders." }, { status: 503 });
  }
}
