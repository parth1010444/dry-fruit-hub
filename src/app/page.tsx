import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, Leaf, PackageCheck, Sparkles } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
async function catalogue() {
  try {
    const products = await db.product.findMany({ where: { active: true }, include: { category: true, variants: { where: { active: true }, orderBy: { grams: "asc" } } }, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take: 4 });
    return { products, unavailable: false };
  } catch (error) { console.error("Homepage catalogue unavailable", error); return { products: [], unavailable: true }; }
}
export default async function HomePage() {
  const { products, unavailable } = await catalogue();
  return <main>
    <section className="relative min-h-[660px] overflow-hidden bg-[#e8e7dd] md:min-h-[690px]">
      <Image src="https://images.unsplash.com/photo-1608797178974-15b35a64ede9?auto=format&fit=crop&w=2200&q=88" alt="A generous bowl of nuts and dried fruit on a warm stone table" fill priority sizes="100vw" className="object-cover object-center" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#1d241d]/70 via-[#1d241d]/35 to-transparent" />
      <div className="relative mx-auto flex min-h-[660px] max-w-7xl items-center px-6 py-20 md:min-h-[690px] md:px-10"><div className="max-w-[600px] text-cream"><p className="mb-7 flex items-center gap-2 text-xs uppercase tracking-[.26em]"><span className="h-px w-8 bg-cream/70"/> A little goodness, every day</p><h1 className="font-serif text-5xl leading-[1.08] tracking-[-.035em] sm:text-6xl md:text-[76px]">The good things,<br/><em className="font-normal">gathered.</em></h1><p className="mt-7 max-w-md text-sm leading-7 text-cream/80 md:text-base">Beautifully sourced nuts and fruits for slower mornings, thoughtful gifting, and everything in between.</p><Link href="/products" className="mt-9 inline-flex items-center gap-3 rounded-sm bg-cream px-6 py-3.5 text-xs font-semibold uppercase tracking-[.12em] text-ink transition hover:bg-white">Explore the collection <ArrowRight size={15}/></Link></div></div>
      <a href="#collection" className="absolute bottom-7 right-8 flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-cream/85">Scroll to discover <ArrowDownRight size={15}/></a>
    </section>
    <section className="mx-auto max-w-7xl px-5 py-16 md:px-10 md:py-20" id="collection"><div className="mb-9 flex items-end justify-between"><div><p className="mb-3 text-[10px] uppercase tracking-[.24em] text-forest">The collection</p><h2 className="font-serif text-3xl md:text-[42px]">A thoughtful pantry</h2></div><Link href="/products" className="hidden items-center gap-2 border-b border-forest pb-1 text-xs text-forest sm:flex">View everything <ArrowRight size={14}/></Link></div>
      {unavailable ? <div className="rounded-sm border border-ink/10 bg-white/50 px-5 py-8 text-sm text-ink/65">The catalogue is waiting for its database connection. Set up PostgreSQL, then run the seed command to add the starter collection.</div> : products.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4 md:gap-x-6">{products.map((product) => <ProductCard key={product.id} product={product}/>)}</div> : <div className="rounded-sm border border-ink/10 bg-white/50 px-5 py-8 text-sm text-ink/65">The shelves are being stocked. Add your first products in the admin catalogue.</div>}
    </section>
    <section className="border-y border-ink/10 bg-[#eeece4]" id="story"><div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-2 md:items-center md:px-10 md:py-24"><div className="relative aspect-[1.13] overflow-hidden"><Image src="https://images.unsplash.com/photo-1536591375667-fcfd5a6c1db9?auto=format&fit=crop&w=1200&q=85" alt="Sunlit orchard leaves" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover"/></div><div className="max-w-lg md:pl-9"><p className="mb-4 text-[10px] uppercase tracking-[.24em] text-forest">A considered kind of good</p><h2 className="font-serif text-4xl leading-tight md:text-5xl">Rooted in care.<br/><em className="font-normal">Made for sharing.</em></h2><p className="mt-6 text-sm leading-7 text-ink/65">We look for the small details: where it grew, how it was handled, and how it arrives at your table. A simple promise, packed with care.</p><div className="mt-8 grid grid-cols-3 gap-4 border-t border-ink/15 pt-6 text-xs"><div><Leaf className="mb-3 text-forest" size={18}/>Thoughtfully sourced</div><div><Sparkles className="mb-3 text-forest" size={18}/>Small batch quality</div><div><PackageCheck className="mb-3 text-forest" size={18}/>Packed with care</div></div></div></div></section>
    <section className="mx-auto max-w-7xl px-5 py-14 md:px-10"><div className="flex flex-wrap items-center justify-between gap-6 rounded-sm bg-forest px-7 py-9 text-cream md:px-12 md:py-11"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-cream/65">A good place to begin</p><h2 className="font-serif text-3xl">Find your everyday favourite.</h2></div><Link href="/products" className="inline-flex items-center gap-3 rounded-sm border border-cream/50 px-5 py-3 text-xs uppercase tracking-[.12em] hover:bg-cream hover:text-forest">Shop the collection <ArrowRight size={15}/></Link></div></section>
    <footer id="journal" className="border-t border-ink/10"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 text-xs text-ink/55 sm:flex-row sm:items-center sm:justify-between md:px-10"><span className="font-semibold tracking-[.18em] text-ink">SAANJH</span><span>Good things, gathered with care.</span><Link href="/admin" className="hover:text-forest">Trade &amp; admin</Link><span>© {new Date().getFullYear()} Saanjh Pantry</span></div></footer>
  </main>;
}
