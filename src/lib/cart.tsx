"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { productId: string; variantId: string; name: string; image: string; variant: string; grams: number; price: number; quantity: number };
type CartContextValue = { items: CartItem[]; add: (item: Omit<CartItem, "quantity">) => void; setQuantity: (variantId: string, quantity: number) => void; remove: (variantId: string) => void; clear: () => void };
const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "saanjh-cart-v1";
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => { try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw) as CartItem[]); } catch { localStorage.removeItem(STORAGE_KEY); } }, []);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }, [items]);
  const value = useMemo<CartContextValue>(() => ({
    items,
    add: (item) => setItems((current) => { const found = current.find((line) => line.variantId === item.variantId); return found ? current.map((line) => line.variantId === item.variantId ? { ...line, quantity: line.quantity + 1 } : line) : [...current, { ...item, quantity: 1 }]; }),
    setQuantity: (id, quantity) => setItems((current) => quantity < 1 ? current.filter((line) => line.variantId !== id) : current.map((line) => line.variantId === id ? { ...line, quantity: Math.min(99, quantity) } : line)),
    remove: (id) => setItems((current) => current.filter((line) => line.variantId !== id)),
    clear: () => setItems([]),
  }), [items]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() { const value = useContext(CartContext); if (!value) throw new Error("useCart must be used inside CartProvider"); return value; }
