import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { AdminInventory } from "@/components/admin-inventory";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  if (!await isAdmin()) redirect("/admin/login");
  return <main className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 md:px-10"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh operations</p><h1 className="font-serif text-4xl">Inventory</h1><p className="mt-2 text-sm text-ink/55">Review pack-level quantities and record stock changes.</p></div><div className="flex gap-5 text-xs"><Link href="/admin" className="text-forest hover:underline">Dashboard</Link><Link href="/admin/orders" className="text-ink/55 hover:text-forest">Orders</Link></div></div><AdminInventory/></main>;
}
