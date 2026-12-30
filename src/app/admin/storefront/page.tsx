import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Eye, Package } from "lucide-react";
import { Prisma } from "@prisma/client";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type PreviewProduct = Prisma.ProductGetPayload<{ include: { category: true; variants: { orderBy: { grams: "asc" } } } }>;

export default async function AdminStorefrontPage() {
  if (!await isAdmin()) redirect("/admin/login");
  let products: PreviewProduct[] = [];
  let unavailable = false;
  try {
    products = await db.product.findMany({ include: { category: true, variants: { orderBy: { grams: "asc" } } }, orderBy: [{ featured: "desc" }, { name: "asc" }] });
  } catch (error) {
    console.error("Admin storefront preview unavailable", error);
    unavailable = true;
  }
  return <main className="min-h-screen bg-cream">
    <header className="border-b border-ink/10 bg-white/70"><div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 md:px-10"><Link href="/admin" className="flex items-center gap-3 text-xs text-ink/65 hover:text-forest"><ArrowLeft size={15}/> Dashboard</Link><span className="flex items-center gap-2 rounded-full bg-sage/70 px-3 py-1.5 text-[9px] uppercase tracking-[.15em] text-forest"><Eye size={13}/> Admin preview</span></div></header>
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-10 md:py-14"><div className="mb-9 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Storefront preview</p><h1 className="font-serif text-4xl md:text-5xl">Full catalogue</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-ink/60">This admin view includes active and inactive products and every configured pack size. Customers only see active products and pack sizes.</p></div><p className="flex items-center gap-2 text-xs text-ink/50"><Package size={15}/>{products.length} products</p></div>
      {unavailable ? <div className="rounded-2xl border border-ink/10 bg-white p-10 text-center text-sm text-ink/55">The catalogue could not be loaded. Check the database connection and refresh.</div> : products.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{products.map((product) => <article key={product.id} className="overflow-hidden rounded-2xl border border-ink/10 bg-white"><div className="relative aspect-[4/3] bg-sage"><Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover"/><span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[9px] uppercase tracking-[.12em] ${product.active ? "bg-forest text-white" : "bg-ink/75 text-white"}`}>{product.active ? "Active" : "Inactive"}</span>{product.featured && <span className="absolute right-3 top-3 rounded-full bg-cream/95 px-3 py-1 text-[9px] uppercase tracking-[.12em] text-forest">Featured</span>}</div><div className="p-5"><p className="text-[9px] uppercase tracking-[.18em] text-forest">{product.category?.name ?? "Uncategorized"}</p><h2 className="mt-1 font-serif text-2xl">{product.name}</h2><p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-ink/55">{product.description}</p>{product.variants.length ? <div className="mt-5 grid grid-cols-2 gap-2">{product.variants.map((variant) => <div key={variant.id} className={`rounded-xl border p-3 ${variant.active ? "border-ink/10 bg-cream/65" : "border-dashed border-ink/20 bg-ink/[.025] opacity-60"}`}><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium">{variant.label}</span><span className="text-[9px] text-ink/45">{variant.active ? "Live" : "Hidden"}</span></div><p className="mt-1 text-sm">₹{Number(variant.price).toLocaleString("en-IN")}</p><p className={`mt-1 text-[9px] ${variant.stock === 0 ? "text-red-700" : "text-ink/45"}`}>{variant.stock === 0 ? "Out of stock" : `${variant.stock} in stock`}</p></div>)}</div> : <p className="mt-5 rounded-xl bg-sage/40 p-3 text-xs text-ink/50">No pack sizes configured.</p>}</div></article>)}</div> : <div className="rounded-2xl border border-ink/10 bg-white p-10 text-center"><h2 className="font-serif text-2xl">No products in the catalogue</h2><Link href="/admin#catalogue" className="mt-3 inline-block text-xs text-forest hover:underline">Add your first product →</Link></div>}</div>
  </main>;
}
