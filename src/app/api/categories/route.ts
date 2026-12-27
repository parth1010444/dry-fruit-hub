import { NextResponse } from "next/server";
import { db } from "@/lib/db";
export async function GET() {
  try { return NextResponse.json({ categories: await db.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }) }); }
  catch (error) { console.error("Category read failed", error); return NextResponse.json({ error: "Categories are unavailable." }, { status: 503 }); }
}
