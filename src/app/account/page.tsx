import { CustomerAccount } from "@/components/customer-account";

export default function AccountPage() {
  return <main className="min-h-[70vh] bg-cream px-5 py-14 md:px-10"><div className="mx-auto mb-8 max-w-4xl"><p className="mb-2 text-[10px] uppercase tracking-[.22em] text-forest">Your Saanjh account</p><h1 className="font-serif text-4xl">Account & orders</h1><p className="mt-3 text-sm text-ink/60">Sign in to see the orders you place with your account.</p></div><CustomerAccount/></main>;
}
