import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { createPageMetadata } from "@/lib/seo";

import { DieCalculator } from "./die-calculator";

const appTitle = "GLTchip Designer";
const description = "SCL180 die and pad-ring planner";

export const metadata: Metadata = createPageMetadata(
  appTitle,
  description,
  "/sclsupport/"
);

export default function SclSupportPage() {
  return (
    <>
      <PageHeader title={appTitle} description={description} className="pb-12 md:pb-14" />
      <DieCalculator />
    </>
  );
}
