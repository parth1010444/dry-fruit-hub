"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/lib/cart";

type Product = { id: string; slug: string; name: string; description: string; image: string; category: { name: string } | null; variants: { id: string; label: string; grams: number; price: { toString(): string } | string | number; stock: number }[] };
export function ProductCard({ product }: { product: Product }) {
  const first = product.variants[0]; const [selected, setSelected] = useState(first?.id || ""); const [added, setAdded] = useState(false); const { add } = useCart();
  const variant = product.variants.find((v) => v.id === selected) || first;
  if (!variant) return null;
  return <article className="group">
    <Link href={`/products/${product.slug}`} className="relative block aspect-[4/4.45] overflow-hidden rounded-[3px] bg-sage"><Image src={product.image} alt={product.name} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-[1.04]"/><span className="absolute left-3 top-3 rounded-full bg-cream/90 px-3 py-1 text-[10px] uppercase tracking-[.15em] text-forest">{product.category?.name ?? "Uncategorized"}</span></Link>
    <div className="pt-4"><div className="flex items-start justify-between gap-3"><div><Link href={`/products/${product.slug}`} className="text-[17px] font-medium hover:text-forest">{product.name}</Link><p className="mt-1 line-clamp-1 text-xs text-ink/55">{product.description}</p></div><span className="whitespace-nowrap text-sm font-medium">₹{Number(variant.price).toLocaleString("en-IN")}</span></div>
      <div className="mt-4 flex items-center justify-between gap-2"><select aria-label={`Choose pack size for ${product.name}`} value={selected} onChange={(e) => setSelected(e.target.value)} className="min-w-0 rounded-sm border border-ink/15 bg-transparent px-2.5 py-2 text-xs outline-none focus:border-forest">{product.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select><button onClick={() => { add({ productId: product.id, variantId: variant.id, name: product.name, image: product.image, variant: variant.label, grams: variant.grams, price: Number(variant.price) }); setAdded(true); setTimeout(() => setAdded(false), 1200); }} className="flex items-center gap-1.5 border-b border-forest pb-1 text-xs font-medium text-forest hover:opacity-65">{added ? <Check size={14}/> : <Plus size={14}/>} {added ? "Added" : "Add to bag"}</button></div>
    </div>
  </article>;
}
