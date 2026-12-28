import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "dfh_admin";
const CUSTOMER_COOKIE = "dfh_customer";
function signature(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return createHmac("sha256", secret).update(value).digest("hex");
}
function safeEqual(left: string, right: string) {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function validAdminCredentials(email: string, password: string) {
  return !!process.env.ADMIN_EMAIL && !!process.env.ADMIN_PASSWORD && safeEqual(email, process.env.ADMIN_EMAIL) && safeEqual(password, process.env.ADMIN_PASSWORD);
}
export async function createAdminSession() {
  const value = `${Date.now()}`;
  const jar = await cookies();
  jar.delete(CUSTOMER_COOKIE);
  jar.set(COOKIE, `${value}.${signature(value)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
}
export async function clearAdminSession() { (await cookies()).delete(COOKIE); }
export async function isAdmin() {
  const jar = await cookies();
  if (jar.get(CUSTOMER_COOKIE)?.value) return false;
  const value = jar.get(COOKIE)?.value;
  if (!value) return false;
  const [issued, digest] = value.split(".");
  if (!issued || !digest || !/^\d+$/.test(issued)) return false;
  const age = Date.now() - Number(issued);
  if (age < 0 || age > 12 * 60 * 60 * 1000) return false;
  try { return safeEqual(digest, signature(issued)); } catch { return false; }
}
