"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useCart, CartItem } from "@/lib/cart";

type ProviderOrder = { orderId: string; orderNumber: string; amount: number; currency: string; razorpayOrderId: string; keyId: string };
type ProviderSuccess = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type CheckoutOptions = { key: string; amount: number; currency: string; name: string; description: string; order_id: string; prefill: { name: string; email: string; contact: string }; theme: { color: string }; handler: (response: ProviderSuccess) => void; modal: { ondismiss: () => void } };
type CheckoutInstance = { open: () => void; on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void };
declare global { interface Window { Razorpay?: new (options: CheckoutOptions) => CheckoutInstance } }

let scriptPromise: Promise<void> | null = null;
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
    script.onload = () => resolve(); script.onerror = () => { scriptPromise = null; reject(new Error("Could not load the payment form.")); };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export function CheckoutForm({ items }: { items: CartItem[] }) {
  const { clear } = useCart(); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [success, setSuccess] = useState(""); const [customer, setCustomer] = useState<{ name: string; email: string } | null>(null); const [authLoading, setAuthLoading] = useState(true);
  useEffect(() => { void fetch("/api/auth/customer").then((response) => response.json()).then((data) => setCustomer(data.user ? { name: data.user.name, email: data.user.email } : null)).catch(() => setCustomer(null)).finally(() => setAuthLoading(false)); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    const payloadDetails = { customer: { name: form.get("name"), email: form.get("email"), phone: form.get("phone") }, address: { line1: form.get("line1"), line2: form.get("line2"), landmark: form.get("landmark"), city: form.get("city"), state: form.get("state"), postalCode: form.get("postalCode"), type: form.get("type") }, items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })).sort((a, b) => a.variantId.localeCompare(b.variantId)) };
    const fingerprint = JSON.stringify(payloadDetails); const storageKey = "saanjh-checkout-request-v1";
    let idempotencyKey = "";
    try { const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { fingerprint?: string; key?: string } | null; if (saved?.fingerprint === fingerprint && saved.key) idempotencyKey = saved.key; } catch { localStorage.removeItem(storageKey); }
    if (!idempotencyKey) { idempotencyKey = crypto.randomUUID(); localStorage.setItem(storageKey, JSON.stringify({ fingerprint, key: idempotencyKey })); }
    const payload = { ...payloadDetails, idempotencyKey };
    try {
      const response = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json(); if (!response.ok) { if (response.status === 502) localStorage.removeItem(storageKey); throw new Error(body.error || "Could not prepare checkout."); }
      const order = body as ProviderOrder;
      await loadRazorpay();
      if (!window.Razorpay) throw new Error("The payment form did not become available. Try again.");
      const checkout = new window.Razorpay({ key: order.keyId, amount: order.amount, currency: order.currency, name: "Saanjh Pantry", description: `Order ${order.orderNumber}`, order_id: order.razorpayOrderId, prefill: { name: String(form.get("name")), email: String(form.get("email")), contact: `+91${String(form.get("phone"))}` }, theme: { color: "#314d3a" }, modal: { ondismiss: () => setBusy(false) }, handler: (result) => { void (async () => { try { const verify = await fetch("/api/payments/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: order.orderId, ...result }) }); const resultBody = await verify.json(); if (!verify.ok) throw new Error(resultBody.error || "Could not verify payment."); localStorage.removeItem(storageKey); setSuccess(`Thank you. Order ${resultBody.orderNumber} is ${resultBody.paymentStatus === "CAPTURED" ? "confirmed" : "waiting for payment confirmation"}.`); clear(); } catch (e) { setError(e instanceof Error ? e.message : "Payment verification is pending."); } finally { setBusy(false); } })(); } });
      checkout.on("payment.failed", (result) => { setError(result.error?.description || "Payment did not complete. You can retry checkout."); setBusy(false); });
      checkout.open();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start payment."); setBusy(false); }
  }

  if (success) return <div role="status" className="rounded-sm border border-forest/20 bg-white/60 p-7"><p className="text-[10px] uppercase tracking-[.2em] text-forest">Order update</p><h2 className="mt-3 font-serif text-3xl">Thank you.</h2><p className="mt-3 text-sm leading-6 text-ink/65">{success}</p><p className="mt-4 text-xs text-ink/50">We’ll use the email and phone number on your account for order updates.</p></div>;
  if (authLoading) return <div className="rounded-sm border border-ink/10 bg-white/50 p-7 text-sm text-ink/55">Checking your account…</div>;
  if (!customer) return <section className="rounded-sm border border-ink/10 bg-white/60 p-7"><p className="text-[10px] uppercase tracking-[.2em] text-forest">Account required</p><h2 className="mt-3 font-serif text-2xl">Sign in before checkout</h2><p className="mt-2 text-sm leading-6 text-ink/60">Create an account or sign in to continue to payment and keep your orders together.</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/account?next=%2Fcheckout" className="rounded-full bg-forest px-5 py-3 text-xs text-white">Sign in or create account</Link><a href="/api/auth/google/start?next=%2Fcheckout" className="rounded-full border border-ink/20 px-5 py-3 text-xs hover:bg-sage">Continue with Google</a></div></section>;
  return <form onSubmit={submit} className="space-y-7 rounded-sm border border-ink/10 bg-white/50 p-5 sm:p-7"><section><h2 className="mb-4 font-serif text-2xl">Contact details</h2><p className="mb-4 text-xs text-ink/55">Signed in as {customer.email}</p><div className="grid gap-3 sm:grid-cols-2"><Field label="Full name" name="name" autoComplete="name" defaultValue={customer.name} required/><Field label="Email" name="email" type="email" autoComplete="email" defaultValue={customer.email} readOnly required/><Field label="Mobile number" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" required/></div></section><section><h2 className="mb-4 border-t border-ink/10 pt-6 font-serif text-2xl">Delivery address</h2><div className="grid gap-3 sm:grid-cols-2"><Field label="House / flat and street" name="line1" autoComplete="address-line1" required/><Field label="Apartment, area, or locality (optional)" name="line2" autoComplete="address-line2"/><Field label="Landmark (optional)" name="landmark"/><Field label="City" name="city" autoComplete="address-level2" required/><Field label="State" name="state" autoComplete="address-level1" required/><Field label="PIN code" name="postalCode" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" title="Enter a 6-digit PIN code" required/><label className="block text-xs">Address type<select name="type" className="mt-2 w-full border border-ink/15 bg-cream px-3 py-3 text-sm"><option value="HOME">Home</option><option value="OFFICE">Office</option><option value="OTHER">Other</option></select></label></div></section>{error && <p role="alert" className="rounded-sm bg-red-50 p-3 text-xs leading-5 text-red-800">{error}</p>}<button disabled={busy || !items.length} className="w-full bg-forest px-5 py-4 text-xs font-semibold uppercase tracking-[.12em] text-cream transition hover:bg-ink disabled:opacity-60">{busy ? "Preparing secure payment…" : "Continue to secure payment"}</button><p className="text-center text-[10px] leading-5 text-ink/50">Your payment is processed by Razorpay. Card and UPI details are entered in Razorpay Checkout.</p></form>;
}

function Field({ label, name, type = "text", required = false, placeholder = "", autoComplete, inputMode, pattern, title, defaultValue, readOnly = false }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; autoComplete?: string; inputMode?: "text" | "numeric" | "tel"; pattern?: string; title?: string; defaultValue?: string; readOnly?: boolean }) {
  return <label className="block text-xs">{label}<input name={name} type={type} required={required} placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} pattern={pattern} title={title} defaultValue={defaultValue} readOnly={readOnly} className="mt-2 w-full border border-ink/15 bg-cream px-3 py-3 text-sm outline-none focus:border-forest read-only:text-ink/60"/></label>;
}
