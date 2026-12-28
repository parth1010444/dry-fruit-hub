"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Boxes, RefreshCw, Search } from "lucide-react";

type Variant = { id: string; productName: string; productSlug: string; productActive: boolean; label: string; price: number; grams: number; stock: number; active: boolean };
type InventoryProduct = { productName: string; productSlug: string; productActive: boolean; variants: Variant[] };
type Movement = { id: string; productName: string; label: string; orderNumber: string | null; type: string; delta: number; reason: string | null; updatedBy: string; createdAt: string };
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

export function AdminInventory() {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [selectedByProduct, setSelectedByProduct] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/inventory");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load inventory.");
      setVariants(data.variants);
      setMovements(data.movements);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const products = useMemo(() => {
    const grouped = new Map<string, InventoryProduct>();
    for (const variant of variants) {
      const product = grouped.get(variant.productSlug) ?? { productName: variant.productName, productSlug: variant.productSlug, productActive: variant.productActive, variants: [] };
      product.variants.push(variant);
      grouped.set(variant.productSlug, product);
    }
    return [...grouped.values()];
  }, [variants]);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesSearch = `${product.productName} ${product.variants.map((variant) => variant.label).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesStock = !lowOnly || (product.productActive && product.variants.some((variant) => variant.active && variant.stock <= 5));
    return matchesSearch && matchesStock;
  }), [products, query, lowOnly]);

  const lowCount = variants.filter((variant) => variant.active && variant.productActive && variant.stock <= 5).length;
  const totalUnits = variants.reduce((sum, variant) => sum + variant.stock, 0);

  async function save(event: FormEvent<HTMLFormElement>, variant: Variant) {
    event.preventDefault();
    const stock = Number(drafts[variant.id] ?? variant.stock);
    const reason = reasons[variant.id]?.trim() ?? "";
    if (!Number.isInteger(stock) || stock < 0) { setError("Stock must be a whole number at or above zero."); return; }
    if (stock === variant.stock) { setError("Enter a different stock count before saving."); return; }
    if (reason.length < 3) { setError("Add a short reason for this stock change."); return; }
    setSaving(variant.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/inventory/${variant.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stock, reason }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save stock.");
      setNotice(`${variant.productName} ${variant.label} stock updated.`);
      setDrafts((old) => { const next = { ...old }; delete next[variant.id]; return next; });
      setReasons((old) => { const next = { ...old }; delete next[variant.id]; return next; });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save stock.");
    } finally {
      setSaving(null);
    }
  }

  return <div className="space-y-6">
    <section className="grid gap-3 sm:grid-cols-3">
      <article className="rounded-2xl border border-ink/10 bg-white p-5"><p className="text-xs text-ink/55">Products tracked</p><p className="mt-3 font-serif text-3xl">{products.length}</p></article>
      <article className="rounded-2xl border border-ink/10 bg-white p-5"><p className="text-xs text-ink/55">Low stock pack sizes · 5 or fewer</p><p className="mt-3 font-serif text-3xl">{lowCount}</p></article>
      <article className="rounded-2xl border border-ink/10 bg-white p-5"><p className="text-xs text-ink/55">Packs on hand</p><p className="mt-3 font-serif text-3xl">{totalUnits.toLocaleString("en-IN")}</p></article>
    </section>

    <section className="rounded-2xl border border-ink/10 bg-white p-5 md:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] uppercase tracking-[.2em] text-forest">Product stock</p><h2 className="mt-1 font-serif text-2xl">Manage pack inventory</h2></div><button onClick={() => void load()} disabled={loading} className="flex items-center gap-2 rounded-full border border-ink/15 px-3 py-2 text-[10px] text-ink/60 disabled:opacity-50"><RefreshCw size={13}/> Refresh</button></div>
      <p className="mb-5 text-xs leading-5 text-ink/55">Each product appears once. Choose a pack size to review or update its stock. Every manual change requires a reason and is recorded below.</p>
      <div className="mb-4 flex flex-wrap gap-3"><label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-ink/15 px-3"><Search size={15} className="text-ink/45"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a product or pack size" className="h-10 w-full bg-transparent text-xs outline-none"/></label><label className="flex items-center gap-2 rounded-lg border border-ink/15 px-3 text-xs text-ink/60"><input type="checkbox" checked={lowOnly} onChange={(event) => setLowOnly(event.target.checked)}/>Low stock only</label></div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-sage/50 p-3 text-xs text-forest">{notice}</p>}
      {loading ? <p className="py-12 text-center text-sm text-ink/50">Loading inventory…</p> : visibleProducts.length ? <div className="grid gap-3 md:grid-cols-2">{visibleProducts.map((product) => {
        const selected = product.variants.find((variant) => variant.id === selectedByProduct[product.productSlug]) ?? product.variants[0];
        if (!selected) return null;
        return <form key={product.productSlug} onSubmit={(event) => void save(event, selected)} className="rounded-xl border border-ink/10 p-4">
          <div className="mb-4 flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-medium">{product.productName}</h3><p className="mt-1 text-[10px] text-ink/50">{product.productActive ? "Product live" : "Product hidden from customers"}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] ${selected.stock <= 5 && selected.active && product.productActive ? "bg-amber-50 text-amber-800" : "bg-sage/50 text-forest"}`}>{selected.stock === 0 ? "Out of stock" : `${selected.stock} on hand`}</span></div>
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]"><label className="text-[10px] text-ink/55">Pack size<select aria-label={`Pack size for ${product.productName}`} value={selected.id} onChange={(event) => setSelectedByProduct((old) => ({ ...old, [product.productSlug]: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-ink/15 bg-white px-3 text-xs text-ink">{product.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.label}{variant.active ? "" : " · hidden"}</option>)}</select></label><label className="text-[10px] text-ink/55">Stock<input type="number" min="0" max="1000000" value={drafts[selected.id] ?? String(selected.stock)} onChange={(event) => setDrafts((old) => ({ ...old, [selected.id]: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border border-ink/15 px-3 text-sm text-ink"/></label></div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3"><label className="min-w-40 flex-1 text-[10px] text-ink/55">Reason for change<input value={reasons[selected.id] ?? ""} onChange={(event) => setReasons((old) => ({ ...old, [selected.id]: event.target.value }))} maxLength={300} placeholder="Restock, count correction…" className="mt-1 h-10 w-full rounded-lg border border-ink/15 px-3 text-xs text-ink"/></label><div className="pb-1 text-right"><p className="text-xs text-ink/60">{money(selected.price)}</p><button disabled={saving === selected.id || loading} className="mt-2 h-9 rounded-full bg-forest px-4 text-[10px] text-white disabled:opacity-50">{saving === selected.id ? "Saving…" : "Save stock"}</button></div></div>
        </form>;
      })}</div> : <div className="rounded-xl bg-sage/40 p-8 text-center text-sm text-ink/55">{products.length ? "No products match this filter." : "No product pack sizes found."}</div>}
    </section>

    <section className="rounded-2xl border border-ink/10 bg-white p-5 md:p-7"><div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[.2em] text-forest">Audit trail</p><h2 className="mt-1 font-serif text-2xl">Recent stock movements</h2></div><span className="text-[10px] text-ink/45">Latest {movements.length}</span></div>{movements.length ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left"><thead className="border-b border-ink/10 text-[9px] uppercase tracking-wider text-ink/40"><tr><th className="py-3 font-medium">Date</th><th className="py-3 font-medium">Product / pack</th><th className="py-3 font-medium">Movement</th><th className="py-3 font-medium">Reason / order</th><th className="py-3 text-right font-medium">Change</th></tr></thead><tbody className="divide-y divide-ink/5">{movements.map((movement) => <tr key={movement.id} className="text-xs"><td className="py-3 text-ink/50">{new Date(movement.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td className="py-3"><p>{movement.productName}</p><p className="mt-1 text-[9px] text-ink/45">{movement.label}</p></td><td className="py-3 text-ink/65">{movement.type.replaceAll("_", " ")}</td><td className="max-w-64 py-3 text-[10px] text-ink/55">{movement.orderNumber ? `${movement.orderNumber} · ` : ""}{movement.reason ?? "—"}</td><td className={`py-3 text-right font-medium ${movement.delta > 0 ? "text-forest" : "text-red-700"}`}>{movement.delta > 0 ? "+" : ""}{movement.delta}</td></tr>)}</tbody></table></div> : <div className="rounded-xl bg-sage/40 p-8 text-center"><Boxes size={18} className="mx-auto text-forest/60"/><p className="mt-2 text-xs text-ink/55">No stock movements have been recorded yet.</p></div>}</section>
  </div>;
}
