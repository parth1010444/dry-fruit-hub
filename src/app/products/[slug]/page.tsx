import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Leaf, PackageCheck, Sparkles } from "lucide-react";
import { ProductPurchase } from "@/components/product-purchase";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let product;
  try { product = await db.product.findUnique({ where: { slug, active: true }, include: { category: true, variants: { where: { active: true }, orderBy: { grams: "asc" } } } }); }
  catch (error) { console.error("Product detail unavailable", error); return <main className="mx-auto max-w-7xl px-6 py-24 text-center text-sm">Product details are temporarily unavailable.</main>; }
  if (!product) notFound();
  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-12"><Link href="/products" className="mb-8 inline-flex items-center gap-2 text-xs text-ink/60 hover:text-forest"><ArrowLeft size={14}/> Back to the collection</Link><div className="grid gap-10 md:grid-cols-2 md:gap-16"><div className="relative aspect-[.92] overflow-hidden rounded-sm bg-sage"><Image src={product.image} alt={product.name} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover"/></div><div className="flex flex-col justify-center py-3"><p className="mb-4 text-[10px] uppercase tracking-[.24em] text-forest">{product.category?.name ?? "Uncategorized"}{product.origin ? ` · ${product.origin}` : ""}</p><h1 className="font-serif text-4xl md:text-5xl">{product.name}</h1><p className="mt-6 text-sm leading-7 text-ink/65">{product.description}</p>{product.variants.length ? <ProductPurchase product={{ id: product.id, name: product.name, image: product.image, variants: product.variants.map((v) => ({ id: v.id, label: v.label, grams: v.grams, price: Number(v.price), stock: v.stock })) }}/> : <p className="mt-8 text-sm text-ink/60">Currently being restocked.</p>}<div className="mt-9 grid grid-cols-3 gap-3 border-t border-ink/10 pt-6 text-[11px] leading-5 text-ink/60"><div><Leaf size={17} className="mb-2 text-forest"/>Carefully sourced</div><div><Sparkles size={17} className="mb-2 text-forest"/>Quality checked</div><div><PackageCheck size={17} className="mb-2 text-forest"/>Sealed for freshness</div></div></div></div></main>;
}
