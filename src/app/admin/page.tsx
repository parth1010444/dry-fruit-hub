import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdminPanel } from "@/components/admin-panel";
import { Prisma, Category } from "@prisma/client";

export const dynamic = "force-dynamic";
export default async function AdminPage() {
  if (!await isAdmin()) redirect("/admin/login");
  let products: Prisma.ProductGetPayload<{ include: { category: true; variants: { orderBy: { grams: "asc" } } } }>[] = []; let categories: Category[] = [];
  try { [products, categories] = await Promise.all([db.product.findMany({ include: { category: true, variants: { orderBy: { grams: "asc" } } }, orderBy: { updatedAt: "desc" } }), db.category.findMany({ orderBy: { name: "asc" } })]); }
  catch (error) { console.error("Admin page catalogue unavailable", error); }
  const serializable = JSON.parse(JSON.stringify(products));
  return <main className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 md:px-10"><div className="mb-9 flex items-end justify-between"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh operations</p><h1 className="font-serif text-4xl">Product catalogue</h1></div><div className="flex gap-5 text-xs"><Link href="/admin/orders" className="text-forest hover:underline">Manage orders</Link><Link href="/" className="text-ink/55 hover:text-forest">View storefront ↗</Link></div></div><AdminPanel initialProducts={serializable} categories={JSON.parse(JSON.stringify(categories))}/></main>;
}
