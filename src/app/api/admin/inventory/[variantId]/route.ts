import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ stock: z.number().int().min(0).max(1_000_000), reason: z.string().trim().min(3).max(300) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ variantId: string }> }) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a stock count and a reason of at least 3 characters." }, { status: 400 });
  const { variantId } = await params;
  try {
    const variant = await db.$transaction(async (tx) => {
      const current = await tx.variant.findUnique({ where: { id: variantId }, include: { product: { select: { name: true, slug: true, active: true } } } });
      if (!current) throw new Error("VARIANT_NOT_FOUND");
      const delta = parsed.data.stock - current.stock;
      if (delta) {
        const updated = await tx.variant.updateMany({ where: { id: variantId, stock: current.stock }, data: { stock: parsed.data.stock } });
        if (!updated.count) throw new Error("STOCK_CHANGED");
        await tx.inventoryMovement.create({ data: { variantId, type: "MANUAL_ADJUSTMENT", delta, reason: parsed.data.reason, updatedBy: "ADMIN" } });
      }
      return tx.variant.findUniqueOrThrow({ where: { id: variantId }, include: { product: { select: { name: true, slug: true, active: true } } } });
    });
    return NextResponse.json({ variant: { id: variant.id, productName: variant.product.name, productSlug: variant.product.slug, productActive: variant.product.active, label: variant.label, price: Number(variant.price), grams: variant.grams, stock: variant.stock, active: variant.active } });
  } catch (error) {
    if (error instanceof Error && error.message === "VARIANT_NOT_FOUND") return NextResponse.json({ error: "Pack size not found." }, { status: 404 });
    if (error instanceof Error && error.message === "STOCK_CHANGED") return NextResponse.json({ error: "Stock changed while you were editing. Refresh and try again." }, { status: 409 });
    console.error("Admin inventory update failed", error);
    return NextResponse.json({ error: "Could not save this stock update." }, { status: 503 });
  }
}
