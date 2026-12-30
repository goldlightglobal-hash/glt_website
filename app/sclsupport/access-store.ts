import { createHash } from "node:crypto";

export const challengeCookie = "gltchip_request";
export const sessionCookie = "gltchip_access";
export const challengeSeconds = 24 * 60 * 60;
export const sessionSeconds = 2 * 24 * 60 * 60;

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/sclsupport",
};

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function accessKey(kind: "request" | "session", token: string) {
  return `{gltchip-access}:${kind}:${digest(token)}`;
}

export async function redis<T>(...command: (string | number)[]): Promise<T> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Access storage is not configured");

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error("Access storage request failed");
  return data.result;
}

export async function hasAccess(token?: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  return (await redis<string | null>("GET", accessKey("session", token))) === "approved";
}
