import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { AdminOrders } from "@/components/admin-orders";

export const dynamic = "force-dynamic";
export default async function AdminOrdersPage() {
  if (!await isAdmin()) redirect("/admin/login");
  return <main className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 md:px-10"><div className="mb-8 flex items-end justify-between"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh operations</p><h1 className="font-serif text-4xl">Order management</h1></div><Link href="/admin" className="text-xs text-ink/55 hover:text-forest">Product catalogue →</Link></div><AdminOrders/></main>;
}
