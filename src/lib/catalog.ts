import { db } from "@/lib/db";

export const productInclude = { category: true, variants: { where: { active: true }, orderBy: { grams: "asc" as const } } };
export async function getProducts(searchParams?: { q?: string; category?: string; sort?: string }) {
  const products = await db.product.findMany({
    where: { active: true, ...(searchParams?.category ? { category: { slug: searchParams.category } } : {}), ...(searchParams?.q ? { name: { contains: searchParams.q, mode: "insensitive" } } : {}) },
    include: productInclude,
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });
  if (searchParams?.sort === "name") return products.sort((a, b) => a.name.localeCompare(b.name));
  if (searchParams?.sort === "price") return products.sort((a, b) => Number(a.variants[0]?.price ?? Infinity) - Number(b.variants[0]?.price ?? Infinity));
  return products;
}
