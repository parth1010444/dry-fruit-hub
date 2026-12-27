import Link from "next/link";
import { Search } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams;
  let products: Prisma.ProductGetPayload<{ include: { category: true; variants: { where: { active: true }; orderBy: { grams: "asc" } } } }>[] = []; let categories: { name: string; slug: string }[] = []; let unavailable = false;
  try {
    [products, categories] = await Promise.all([
      db.product.findMany({ where: { active: true, ...(params.q ? { name: { contains: params.q, mode: "insensitive" } } : {}), ...(params.category ? { category: { slug: params.category } } : {}) }, include: { category: true, variants: { where: { active: true }, orderBy: { grams: "asc" } } }, orderBy: [{ featured: "desc" }, { name: "asc" }] }),
      db.category.findMany({ orderBy: { name: "asc" }, select: { name: true, slug: true } }),
    ]);
  } catch (error) { console.error("Product listing unavailable", error); unavailable = true; }
  return <main className="mx-auto min-h-[72vh] max-w-7xl px-5 py-12 md:px-10 md:py-16"><div className="mb-10 border-b border-ink/10 pb-8"><p className="mb-3 text-[10px] uppercase tracking-[.24em] text-forest">The Saanjh pantry</p><h1 className="font-serif text-4xl md:text-5xl">Good things, in good company.</h1><p className="mt-4 max-w-xl text-sm leading-6 text-ink/60">A considered collection of nuts, fruits, and little everyday rituals.</p></div>
    <form className="mb-8 flex max-w-md items-center gap-3 border-b border-ink/25 pb-2"><Search size={17} className="text-ink/50"/><input name="q" defaultValue={params.q} placeholder="Search the collection" className="w-full bg-transparent text-sm outline-none placeholder:text-ink/40"/><button className="text-xs uppercase tracking-[.12em] text-forest">Search</button></form>
    <div className="mb-9 flex flex-wrap gap-2"><Link href="/products" className={`rounded-full border px-4 py-2 text-xs ${!params.category ? "border-forest bg-forest text-cream" : "border-ink/15 hover:border-forest"}`}>Everything</Link>{categories.map((category) => <Link key={category.slug} href={`/products?category=${category.slug}`} className={`rounded-full border px-4 py-2 text-xs ${params.category === category.slug ? "border-forest bg-forest text-cream" : "border-ink/15 hover:border-forest"}`}>{category.name}</Link>)}</div>
    {unavailable ? <p className="py-16 text-center text-sm text-ink/60">The catalogue is temporarily unavailable. Check the database connection and try again.</p> : products.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={{ id: product.id, slug: product.slug, name: product.name, description: product.description, image: product.image, category: { name: product.category.name }, variants: product.variants.map((variant) => ({ id: variant.id, label: variant.label, grams: variant.grams, price: Number(variant.price), stock: variant.stock })) }}/>)}</div> : <p className="py-16 text-center text-sm text-ink/60">No pantry favourites match that search yet.</p>}
  </main>;
}
