"use client";
import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { useCart } from "@/lib/cart";

type Product = { id: string; name: string; image: string; variants: { id: string; label: string; grams: number; price: number; stock: number }[] };
export function ProductPurchase({ product }: { product: Product }) {
  const [selected, setSelected] = useState(product.variants[0]?.id || ""); const [quantity, setQuantity] = useState(1); const [added, setAdded] = useState(false); const { add } = useCart();
  const variant = product.variants.find((v) => v.id === selected) || product.variants[0]; if (!variant) return null;
  return <div className="mt-9"><p className="mb-3 text-xs text-ink/55">Choose your pack</p><div className="grid grid-cols-3 gap-2">{product.variants.map((v) => <button key={v.id} onClick={() => setSelected(v.id)} disabled={v.stock < 1} className={`rounded-sm border px-3 py-3 text-left transition ${selected === v.id ? "border-forest bg-sage" : "border-ink/15 hover:border-forest"} disabled:opacity-35`}><span className="block text-xs font-medium">{v.label}</span><span className="mt-1 block text-[11px] text-ink/55">₹{v.price.toLocaleString("en-IN")}</span></button>)}</div>
    <div className="mt-5 flex items-center justify-between"><span className="text-sm text-ink/55">Quantity</span><div className="flex items-center gap-4"><button aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={15}/></button><span className="w-4 text-center text-sm">{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(Math.min(20, quantity + 1))}><Plus size={15}/></button></div></div>
    <button disabled={!variant.stock} onClick={() => { for (let i = 0; i < quantity; i++) add({ productId: product.id, variantId: variant.id, name: product.name, image: product.image, variant: variant.label, grams: variant.grams, price: variant.price }); setAdded(true); setTimeout(() => setAdded(false), 1400); }} className="mt-6 flex w-full items-center justify-center gap-2 bg-forest px-5 py-4 text-xs font-semibold uppercase tracking-[.13em] text-cream transition hover:bg-ink disabled:cursor-not-allowed disabled:opacity-50">{added ? <><Check size={16}/> Added to your bag</> : `Add to bag · ₹${(variant.price * quantity).toLocaleString("en-IN")}`}</button><p className="mt-3 text-center text-[11px] text-ink/45">{variant.stock > 0 ? "Packed with care, ready to send." : "Currently out of stock."}</p>
  </div>;
}
