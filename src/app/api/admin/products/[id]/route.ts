import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdmin()) return NextResponse.json({ error: "Admin access required." }, { status: 401 });
  const { id } = await params; const body = await request.json().catch(() => null);
  if (typeof body?.active !== "boolean") return NextResponse.json({ error: "A valid availability value is required." }, { status: 400 });
  try { return NextResponse.json({ product: await db.product.update({ where: { id }, data: { active: body.active } }) }); }
  catch (error) { console.error("Product update failed", error); return NextResponse.json({ error: "Could not update this product." }, { status: 404 }); }
}
