"use server";

import { randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import {
  accessKey, challengeCookie, challengeSeconds, cookieOptions, digest,
  redis, sessionCookie, sessionSeconds,
} from "./access-store";

import { whatsappAccessNotifier } from "./access-whatsapp";

type FormState = { error?: string; sent?: boolean };

const reserveRequest = `
  if redis.call("EXISTS", KEYS[2]) == 1 then return 0 end
  if tonumber(redis.call("GET", KEYS[1]) or "0") >= 30 then return 0 end
  if redis.call("INCR", KEYS[1]) == 1 then redis.call("EXPIRE", KEYS[1], 3600) end
  redis.call("SET", KEYS[2], "1", "EX", 300)
  redis.call("HSET", KEYS[3], "code", ARGV[1], "attempts", 0)
  redis.call("EXPIRE", KEYS[3], ARGV[2])
  return 1
`;

const redeemRequest = `
  local expected = redis.call("HGET", KEYS[1], "code")
  if not expected then return 0 end
  if expected ~= ARGV[1] then
    if redis.call("HINCRBY", KEYS[1], "attempts", 1) >= 5 then
      redis.call("DEL", KEYS[1])
    end
    return 0
  end
  redis.call("SET", KEYS[2], "approved", "EX", ARGV[2])
  redis.call("DEL", KEYS[1])
  return 1
`;

function formText(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function emailAccessNotifier() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || 465);
  const owner = process.env.GLTCHIP_ACCESS_EMAIL || "enquiries@goldlight.co.in";
  if (!host || !user || !pass) return null;

  return async (name: string, email: string, phone: string, code: string) => {
    const { createTransport } = await import("nodemailer");
    const transport = createTransport({
      host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass },
      connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 10000,
    });
    await transport.sendMail({
      from: process.env.EMAIL_FROM || user,
      to: owner,
      replyTo: email,
      subject: "GLTchip Designer access request",
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        `WhatsApp: ${phone}`,
        `Open WhatsApp: https://wa.me/${phone.slice(1)}`,
        "",
        `One-time code: ${code}`,
        "If you approve the request, reply with this code or forward it on WhatsApp. It expires after 24 hours.",
      ].join("\n"),
    });
  };
}

export async function requestAccess(_: FormState, form: FormData): Promise<FormState> {
  const name = formText(form, "name");
  const email = formText(form, "email");
  if (email.length > 254 || !/^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) {
    return { error: "Enter a valid email address." };
  }
  const phone = formText(form, "phone").replace(/[ ()-]/g, "");
  if (!name || name.length > 100 || !/^\+[1-9]\d{7,14}$/.test(phone)) {
    return { error: "Enter your name and a WhatsApp number with country code." };
  }

  const notifyEmail = emailAccessNotifier();
  const notifyWhatsApp = whatsappAccessNotifier();
  if (!notifyEmail && !notifyWhatsApp) {
    return { error: "Access requests are temporarily unavailable." };
  }

  const token = randomBytes(32).toString("hex");
  const code = String(randomInt(0, 100_000_000)).padStart(8, "0");
  const key = accessKey("request", token);
  try {
    const reserved = await redis<number>(
      "EVAL", reserveRequest, 3, "{gltchip-access}:hourly",
      `{gltchip-access}:phone:${digest(phone)}`, key,
      digest(token + code), challengeSeconds,
    );
    if (!reserved) return { error: "Too many requests. Please try again later." };

    const requester = name.replace(/\s+/g, " ");
    const deliveries = await Promise.allSettled([
      notifyEmail?.(requester, email, phone, code) ?? Promise.resolve(false),
      notifyWhatsApp?.(requester, phone, code) ?? Promise.resolve(false),
    ]);
    const channels = ["Email", "WhatsApp"];
    deliveries.forEach((delivery, index) => {
      if (delivery.status === "rejected") {
        const reason = delivery.reason as { code?: unknown; responseCode?: unknown; command?: unknown; response?: unknown } | undefined;
        console.error(`GLTchip access notification failed via ${channels[index]}.`, {
          code: typeof reason?.code === "string" && /^[A-Z0-9_]+$/.test(reason.code) ? reason.code : undefined,
          responseCode: typeof reason?.responseCode === "number" ? reason.responseCode : undefined,
          command: typeof reason?.command === "string" && /^[A-Z ]+$/.test(reason.command) ? reason.command : undefined,
          status: typeof reason?.response === "string" ? reason.response.match(/^\d{3}[ -]([245]\.\d{1,3}\.\d{1,3})\b/)?.[1] : undefined,
        });
      }
    });
    if (!deliveries.some((delivery) => delivery.status === "fulfilled" && delivery.value !== false)) {
      await redis("DEL", key);
      return { error: "The request could not be delivered. Please try again later." };
    }

    (await cookies()).set(challengeCookie, token, { ...cookieOptions, maxAge: challengeSeconds });
    return { sent: true };
  } catch {
    return { error: "Access requests are temporarily unavailable." };
  }
}

export async function verifyAccess(_: FormState, form: FormData): Promise<FormState> {
  const code = formText(form, "code");
  const jar = await cookies();
  const requestToken = jar.get(challengeCookie)?.value;
  if (!requestToken || !/^[a-f0-9]{64}$/.test(requestToken)) {
    return { error: "Request a new code in this browser." };
  }
  if (!/^\d{8}$/.test(code)) return { error: "Enter the eight-digit access code." };

  const sessionToken = randomBytes(32).toString("hex");
  try {
    const approved = await redis<number>(
      "EVAL", redeemRequest, 2, accessKey("request", requestToken),
      accessKey("session", sessionToken), digest(requestToken + code), sessionSeconds,
    );
    if (!approved) return { error: "Code invalid or expired. After five incorrect attempts, request a new code." };
  } catch {
    return { error: "Code verification is temporarily unavailable." };
  }

  jar.set(sessionCookie, sessionToken, { ...cookieOptions, maxAge: sessionSeconds });
  jar.set(challengeCookie, "", { ...cookieOptions, maxAge: 0 });
  redirect("/sclsupport", RedirectType.replace);
}
