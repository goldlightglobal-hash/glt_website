import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { createPageMetadata } from "@/lib/seo";

import { DieCalculator } from "./die-calculator";
import { AccessForm } from "./access-form";
import { challengeCookie, hasAccess, sessionCookie } from "./access-store";

const appTitle = "GLTchip Designer";
const description = "SCL180 die and pad-ring planner";

export const metadata: Metadata = createPageMetadata(
  appTitle,
  description,
  "/sclsupport/"
);

export default async function SclSupportPage() {
  const jar = await cookies();
  const approved = await hasAccess(jar.get(sessionCookie)?.value).catch(() => false);
  return (
    <>
      <PageHeader title={appTitle} description={description} className="pb-12 md:pb-14" />
      <div className="mx-auto mb-5 max-w-7xl px-4 sm:px-6 lg:px-8">
        <Link href="/sclsupport/guide" className="inline-flex rounded-md border border-border px-4 py-2 text-sm font-medium text-gold hover:border-gold">
          User guide
        </Link>
      </div>
      {approved ? (
        <DieCalculator key="approved-planner" />
      ) : (
        <>
          <section className="mx-auto mb-6 max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Planner access">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
              <div>
                <h2 className="font-heading text-lg font-semibold">Read-only preview</h2>
                <p className="text-sm text-muted">Explore an example SCL180 layout below. Request access to edit your design and export files.</p>
              </div>
              <a href="#gltchip-demo" className="text-sm font-medium text-gold hover:underline">Watch demo</a>
            </div>
            <details id="request-access" open={jar.has(challengeCookie)} className="mt-4">
              <summary className="inline-block cursor-pointer list-none rounded-md bg-gold px-4 py-2 text-sm font-semibold text-slate-950">
                {jar.has(challengeCookie) ? "Enter access code" : "Request access"}
              </summary>
              <div className="mt-4">
                <AccessForm hasRequest={jar.has(challengeCookie)} />
              </div>
            </details>
          </section>
          <div inert className="opacity-85" data-planner-preview>
            <DieCalculator key="preview-planner" preview />
          </div>
        </>
      )}
      <section id="gltchip-demo" className="mx-auto max-w-5xl scroll-mt-24 px-4 pb-16 sm:px-6" aria-labelledby="gltchip-demo-title">
        <h2 id="gltchip-demo-title" className="mb-3 font-heading text-2xl font-semibold">GLTchip Designer demo</h2>
        <video className="w-full rounded-xl border border-border bg-black" controls playsInline preload="metadata" aria-labelledby="gltchip-demo-title">
          <source src="/training/gltchip-designer-demo.mp4" type="video/mp4" />
        </video>
      </section>
    </>
  );
}
