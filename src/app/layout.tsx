import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { CartProvider } from "@/lib/cart";

export const metadata: Metadata = { title: "Saanjh — The good things, gathered", description: "Small-batch dry fruits, thoughtfully sourced and beautifully packed." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><CartProvider><SiteHeader />{children}</CartProvider></body></html>;
}
