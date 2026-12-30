import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

const variantSchema = z.object({ label: z.string().min(2).max(30), grams: z.number().int().positive(), price: z.number().positive(), wholesalePrice: z.number().positive().optional(), stock: z.number().int().nonnegative() });
const schema = z.object({ name: z.string().min(2).max(100), slug: z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), description: z.string().min(10).max(3000), categoryId: z.string().min(1).optional(), newCategoryName: z.string().trim().min(2).max(80).optional(), image: z.string().url(), origin: z.string().max(100).optional(), featured: z.boolean().default(false), variants: z.array(variantSchema).min(1).max(6) }).refine((data) => !(data.categoryId && data.newCategoryName), { message: "Choose an existing category or enter a new one, not both.", path: ["categoryId"] });

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  try { return NextResponse.json({ products: await db.product.findMany({ include: { category: true, variants: { orderBy: { grams: "asc" } } }, orderBy: { updatedAt: "desc" } }) }); }
  catch (error) { console.error("Admin catalogue read failed", error); return NextResponse.json({ error: "Could not load the catalogue." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the product fields and variant pricing.", details: parsed.error.flatten() }, { status: 400 });
  try {
    const product = await db.$transaction(async (tx) => {
      const { categoryId: selectedCategoryId, newCategoryName, ...productData } = parsed.data;
      let categoryId = selectedCategoryId ?? null;
      if (newCategoryName) {
        const categorySlug = newCategoryName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!categorySlug) throw new Error("Category name must contain letters or numbers.");
        const existingCategory = await tx.category.findFirst({ where: { OR: [{ name: { equals: newCategoryName, mode: "insensitive" } }, { slug: categorySlug }] } });
        const category = existingCategory ?? await tx.category.create({ data: { name: newCategoryName, slug: categorySlug } });
        categoryId = category.id;
      }
      const created = await tx.product.create({ data: { ...productData, categoryId, variants: { create: productData.variants.map((v) => ({ ...v, price: v.price.toFixed(2), wholesalePrice: v.wholesalePrice?.toFixed(2) })) } }, include: { variants: true, category: true } });
      const openingStock = created.variants.filter((variant) => variant.stock > 0);
      if (openingStock.length) await tx.inventoryMovement.createMany({ data: openingStock.map((variant) => ({ variantId: variant.id, type: "MANUAL_ADJUSTMENT", delta: variant.stock, reason: "Opening stock set when product was created.", updatedBy: "ADMIN" })) });
      return created;
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("Product create failed", error);
    return NextResponse.json({ error: "Could not save product. Check that its category exists and its slug is unique." }, { status: 409 });
  }
}
