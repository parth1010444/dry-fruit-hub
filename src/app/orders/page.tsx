import { OrderLookup } from "@/components/order-lookup";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order = "" } = await searchParams;
  return <main className="min-h-[70vh] bg-cream px-5 py-14 md:px-10"><div className="mx-auto mb-8 max-w-3xl"><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh care</p><h1 className="font-serif text-4xl">Track your order</h1><p className="mt-3 max-w-xl text-sm leading-6 text-ink/60">Enter the order number from your checkout and the email address you used to see its latest status.</p></div><OrderLookup initialOrder={order}/></main>;
}
