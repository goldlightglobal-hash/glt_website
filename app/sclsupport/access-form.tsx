"use client";

import { useActionState } from "react";
import { requestAccess, verifyAccess } from "./access-actions";

const inputClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const buttonClass = "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60";

export function AccessForm({ hasRequest }: { hasRequest: boolean }) {
  const [request, requestAction, requesting] = useActionState(requestAccess, {});
  const [verification, verifyAction, verifying] = useActionState(verifyAccess, {});
  const awaitingCode = hasRequest || request.sent;

  const requestForm = (
    <form action={requestAction} className="mt-4 grid gap-3">
      <label className="grid gap-1 text-sm font-medium">
        Name
        <input name="name" autoComplete="name" maxLength={100} required className={inputClass} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Email address
        <input name="email" type="email" autoComplete="email" maxLength={254} required className={inputClass} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        WhatsApp number with country code
        <input name="phone" type="tel" autoComplete="tel" placeholder="+91…" maxLength={25} required className={inputClass} />
      </label>
      {request.error && <p role="alert" className="text-sm text-destructive">{request.error}</p>}
      <button disabled={requesting} className={buttonClass}>
        {requesting ? "Sending request…" : "Request access"}
      </button>
    </form>
  );

  return (
    <section className="mx-auto mb-16 w-full max-w-lg px-4" aria-labelledby="access-title">
      <div className="rounded-xl border bg-card p-6 text-card-foreground">
        <h2 id="access-title" className="text-xl font-semibold">{awaitingCode ? "Enter your access code" : "Request access"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {awaitingCode
            ? "If approved, you will receive a code by email or WhatsApp. Enter it in this browser within 24 hours of requesting access."
            : "Enter your email and WhatsApp number to request access. If approved, you will receive a one-time code."}
        </p>
        {awaitingCode ? (
          <>
            <form action={verifyAction} className="mt-4 grid gap-3">
              <label className="grid gap-1 text-sm font-medium">
                Access code
                <input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required className={inputClass} />
              </label>
              {verification.error && <p role="alert" className="text-sm text-destructive">{verification.error}</p>}
              <button disabled={verifying} className={buttonClass}>
                {verifying ? "Checking code…" : "Unlock designer"}
              </button>
            </form>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer">Request a new code</summary>
              {requestForm}
            </details>
          </>
        ) : requestForm}
      </div>
    </section>
  );
}
