import { NextRequest, NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";

export async function GET(request: NextRequest) {
  try {
    const products = await getProducts({ q: request.nextUrl.searchParams.get("q") || undefined, category: request.nextUrl.searchParams.get("category") || undefined, sort: request.nextUrl.searchParams.get("sort") || undefined });
    return NextResponse.json({ products });
  } catch (error) {
    console.error("Catalogue read failed", error);
    return NextResponse.json({ error: "Catalogue is unavailable. Check the database setup." }, { status: 503 });
  }
}
