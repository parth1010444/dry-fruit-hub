import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const scrypt = promisify(scryptCallback);
const COOKIE = "dfh_customer";
const ADMIN_COOKIE = "dfh_admin";
const MAX_AGE = 14 * 24 * 60 * 60;

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return createHmac("sha256", secret).update(value).digest("hex");
}

function equal(left: string, right: string) {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, saved: string | null) {
  if (!saved) return false;
  const [scheme, salt, digest] = saved.split("$");
  if (scheme !== "scrypt" || !salt || !digest) return false;
  const key = await scrypt(password, salt, 64) as Buffer;
  return equal(key.toString("hex"), digest);
}

export async function createCustomerSession(userId: string) {
  const value = `${userId}.${Date.now()}`;
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  jar.set(COOKIE, `${value}.${sign(value)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE });
}

export async function clearCustomerSession() { (await cookies()).delete(COOKIE); }

export async function getCustomer() {
  const jar = await cookies();
  if (jar.get(ADMIN_COOKIE)?.value) return null;
  const value = jar.get(COOKIE)?.value;
  if (!value) return null;
  const lastDot = value.lastIndexOf(".");
  const valueEnd = value.lastIndexOf(".", lastDot - 1);
  if (lastDot < 0 || valueEnd < 1) return null;
  const signedValue = value.slice(0, lastDot);
  const digest = value.slice(lastDot + 1);
  const [userId, issued] = signedValue.split(".");
  const timestamp = Number(issued);
  if (!userId || !Number.isFinite(timestamp) || timestamp > Date.now() || Date.now() - timestamp > MAX_AGE * 1000) return null;
  try { if (!equal(digest, sign(signedValue))) return null; } catch { return null; }
  return db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } }).then((user) => user?.role === "CUSTOMER" ? user : null);
}
