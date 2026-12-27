import { AdminLogin } from "@/components/admin-login";
import { isAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default async function AdminLoginPage() { if (await isAdmin()) redirect("/admin"); return <main className="mx-auto grid min-h-[75vh] max-w-7xl place-items-center px-5 py-12"><div className="w-full max-w-md"><p className="mb-3 text-[10px] uppercase tracking-[.22em] text-forest">Saanjh operations</p><h1 className="font-serif text-4xl">Welcome back.</h1><p className="mb-8 mt-3 text-sm text-ink/55">Sign in to manage your product catalogue.</p><AdminLogin/></div></main>; }
