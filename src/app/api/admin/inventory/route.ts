import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  try {
    const [variants, movements] = await Promise.all([
      db.variant.findMany({ include: { product: { select: { name: true, slug: true, active: true } } }, orderBy: [{ product: { name: "asc" } }, { grams: "asc" }] }),
      db.inventoryMovement.findMany({ include: { variant: { select: { label: true, product: { select: { name: true } } } }, order: { select: { orderNumber: true } } }, orderBy: { createdAt: "desc" }, take: 60 }),
    ]);
    return NextResponse.json({
      variants: variants.map((variant) => ({ id: variant.id, productName: variant.product.name, productSlug: variant.product.slug, productActive: variant.product.active, label: variant.label, price: Number(variant.price), grams: variant.grams, stock: variant.stock, active: variant.active })),
      movements: movements.map((movement) => ({ id: movement.id, productName: movement.variant?.product.name ?? "Removed product", label: movement.variant?.label ?? "Removed pack", orderNumber: movement.order?.orderNumber ?? null, type: movement.type, delta: movement.delta, reason: movement.reason, updatedBy: movement.updatedBy, createdAt: movement.createdAt.toISOString() })),
    });
  } catch (error) {
    console.error("Admin inventory list failed", error);
    return NextResponse.json({ error: "Could not load inventory." }, { status: 503 });
  }
}
