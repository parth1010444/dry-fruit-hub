import Link from "next/link";
import { redirect } from "next/navigation";
import { Category, OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { AdminPanel } from "@/components/admin-panel";
import { AdminOverview } from "@/components/admin-overview";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type ProductWithRelations = Prisma.ProductGetPayload<{ include: { category: true; variants: { orderBy: { grams: "asc" } } } }>;
type DashboardOrder = { orderNumber: string; customerName: string; status: string; paymentStatus: string; total: number; createdAt: string };
type LowStock = { id: string; productName: string; productSlug: string; label: string; stock: number };

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default async function AdminPage() {
  if (!await isAdmin()) redirect("/admin/login");
  let products: ProductWithRelations[] = [];
  let categories: Category[] = [];
  let totalOrders = 0; let pendingOrders = 0; let dispatchedOrders = 0; let deliveredOrders = 0; let customers = 0; let revenue = 0; let lowStockCount = 0; let lowStock: LowStock[] = []; let recentOrders: DashboardOrder[] = []; let dataUnavailable = false;
  const today = new Date(); const firstDay = new Date(today); firstDay.setHours(0, 0, 0, 0); firstDay.setDate(firstDay.getDate() - 6);
  const days = Array.from({ length: 7 }, (_, index) => { const date = new Date(firstDay); date.setDate(firstDay.getDate() + index); return date; });
  let salesRows: { createdAt: Date; total: Prisma.Decimal }[] = [];
  try {
    const lowStockWhere = { active: true, stock: { lte: 5 }, product: { active: true } };
    const [productRows, categoryRows, orderCount, openCount, transitCount, deliveredCount, customerCount, revenueTotal, lowCount, lowRows, recentRows, dailyRows] = await Promise.all([
      db.product.findMany({ include: { category: true, variants: { orderBy: { grams: "asc" } } }, orderBy: { updatedAt: "desc" } }),
      db.category.findMany({ orderBy: { name: "asc" } }),
      db.order.count(),
      db.order.count({ where: { status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.PACKED] } } }),
      db.order.count({ where: { status: { in: [OrderStatus.DISPATCHED, OrderStatus.OUT_FOR_DELIVERY] } } }),
      db.order.count({ where: { status: OrderStatus.DELIVERED } }),
      db.user.count({ where: { role: "CUSTOMER" } }),
      db.order.aggregate({ where: { paymentStatus: PaymentStatus.CAPTURED }, _sum: { total: true } }),
      db.variant.count({ where: lowStockWhere }),
      db.variant.findMany({ where: lowStockWhere, include: { product: { select: { name: true, slug: true } } }, orderBy: [{ stock: "asc" }, { grams: "asc" }], take: 8 }),
      db.order.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { orderNumber: true, customerName: true, status: true, paymentStatus: true, total: true, createdAt: true } }),
      db.order.findMany({ where: { paymentStatus: PaymentStatus.CAPTURED, createdAt: { gte: firstDay } }, select: { createdAt: true, total: true } }),
    ]);
    products = productRows; categories = categoryRows; totalOrders = orderCount; pendingOrders = openCount; dispatchedOrders = transitCount; deliveredOrders = deliveredCount; customers = customerCount; revenue = Number(revenueTotal._sum.total ?? 0); lowStockCount = lowCount;
    lowStock = lowRows.map((row) => ({ id: row.id, productName: row.product.name, productSlug: row.product.slug, label: row.label, stock: row.stock }));
    recentOrders = recentRows.map((order) => ({ ...order, total: Number(order.total), createdAt: order.createdAt.toISOString() }));
    salesRows = dailyRows;
  } catch (error) {
    console.error("Admin dashboard data unavailable", error);
    dataUnavailable = true;
  }
  const saleByDay = new Map<string, number>();
  for (const row of salesRows) { const key = dateKey(row.createdAt); saleByDay.set(key, (saleByDay.get(key) ?? 0) + Number(row.total)); }
  const sales = days.map((date) => ({ date: dateKey(date), label: date.toLocaleDateString("en-IN", { weekday: "short" }), total: saleByDay.get(dateKey(date)) ?? 0 }));
  const serializableProducts = JSON.parse(JSON.stringify(products));
  return <main className="mx-auto min-h-[75vh] max-w-7xl px-5 py-12 md:px-10">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh operations</p><h1 className="font-serif text-4xl">Dashboard</h1><p className="mt-2 text-sm text-ink/55">Sales, orders, and inventory at a glance.</p></div><div className="flex gap-5 text-xs"><Link href="/admin/orders" className="text-forest hover:underline">Manage orders →</Link><Link href="/admin/inventory" className="text-ink/55 hover:text-forest">Inventory</Link><Link href="/admin/storefront" className="text-ink/55 hover:text-forest">View storefront ↗</Link></div></div>
    <AdminOverview totalOrders={totalOrders} pendingOrders={pendingOrders} dispatchedOrders={dispatchedOrders} deliveredOrders={deliveredOrders} customers={customers} revenue={revenue} lowStockCount={lowStockCount} lowStock={lowStock} recentOrders={recentOrders} sales={sales} dataUnavailable={dataUnavailable}/>
    <section id="catalogue"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Store management</p><h2 className="font-serif text-3xl">Product catalogue</h2></div><Link href="/admin/orders" className="text-xs text-forest hover:underline">Open order management →</Link></div><AdminPanel initialProducts={serializableProducts} categories={JSON.parse(JSON.stringify(categories))}/></section>
  </main>;
}
