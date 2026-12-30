"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, Sprout } from "lucide-react";
import { useCart } from "@/lib/cart";
import { NotificationBell } from "@/components/notification-bell";

export function SiteHeader() {
  const pathname = usePathname();
  const { items } = useCart();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  if (pathname.startsWith("/admin")) return null;
  return <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur">
    <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 md:px-10">
      <Link href="/" className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-cream"><Sprout size={19}/></span><span className="text-xl font-semibold tracking-[.18em]">SAANJH</span></Link>
      <nav className="hidden items-center gap-9 text-sm text-ink/75 md:flex"><Link className="hover:text-forest" href="/products">Shop all</Link><Link className="hover:text-forest" href="/orders">Track order</Link><Link className="hover:text-forest" href="/account">Account</Link><Link className="hover:text-forest" href="/#story">Our promise</Link><Link className="hover:text-forest" href="/#journal">The journal</Link></nav>
      <div className="flex items-center gap-2"><NotificationBell/><Link href="/cart" aria-label={`Shopping bag, ${count} items`} className="relative grid h-10 w-10 place-items-center rounded-full border border-ink/15 hover:bg-sage"><ShoppingBag size={19}/>{count > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-forest px-1 text-[10px] text-white">{count}</span>}</Link></div>
    </div>
  </header>;
}
