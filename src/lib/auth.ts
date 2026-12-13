import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getSetting, setSetting } from "./db";

export const SESSION_COOKIE = "iso_portal_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function authEnabled(): boolean {
  return Boolean(process.env.PORTAL_PASSWORD);
}

function secret(): string {
  let value = getSetting("auth_secret");
  if (!value) {
    value = randomBytes(32).toString("hex");
    setSetting("auth_secret", value);
  }
  return value;
}

function hmac(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export function createSessionToken(): string {
  const expires = Date.now() + MAX_AGE_SECONDS * 1000;
  const payload = `v1.${expires}`;
  return `${payload}.${hmac(payload)}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = hmac(payload);
  const given = parts[2];
  if (given.length !== expected.length) return false;
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return false;
  const expires = Number(parts[1]);
  return Number.isFinite(expires) && expires > Date.now();
}

export function checkPassword(input: string): boolean {
  const expected = process.env.PORTAL_PASSWORD || "";
  if (!expected) return false;
  const a = Buffer.from(createHmac("sha256", "portal-pw").update(input).digest());
  const b = Buffer.from(createHmac("sha256", "portal-pw").update(expected).digest());
  return timingSafeEqual(a, b);
}

/** Throws a redirect for pages when the caller is not signed in. */
export async function requireSession(): Promise<void> {
  if (!authEnabled()) return;
  const store = await cookies();
  if (verifySessionToken(store.get(SESSION_COOKIE)?.value)) return;
  const { redirect } = await import("next/navigation");
  redirect("/login");
}

/** Boolean check for route handlers. */
export async function isAuthorized(): Promise<boolean> {
  if (!authEnabled()) return true;
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Darf die Verwaltung nutzen: angemeldet – oder es ist gar kein Passwort gesetzt. */
export async function canManage(): Promise<boolean> {
  if (!authEnabled()) return true;
  return isAuthorized();
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_SECONDS,
  secure: process.env.COOKIE_SECURE === "1",
};
