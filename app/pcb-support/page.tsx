import type { Metadata } from "next";
import { CheckCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ScrollReveal } from "@/components/scroll-reveal";
import { CtaSection } from "@/components/cta-section";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata(
  "PCB Design & Fabrication Support",
  "Single-sided PCB prototyping at minimal cost for students and R&D projects, with design and fabrication support.",
  "/pcb-support/"
);

const supportOptions = [
  "Single-sided PCB design and prototyping",
  "Low-cost prototypes for student and academic projects",
  "PCB prototyping support for research and development (R&D)",
  "Design support and fabrication-ready files",
];

export default function PcbSupportPage() {
  return (
    <>
      <PageHeader
        title="PCB Design & Fabrication Support"
        description="Single-sided PCB prototyping at minimal cost for students and R&D projects."
      />

      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <article className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h2 className="font-heading text-2xl sm:text-3xl font-bold mb-4">
                Affordable single-sided PCB prototyping
              </h2>
              <p className="text-muted leading-relaxed mb-6">
                We provide PCB design and fabrication support for student
                projects and R&amp;D. Our single-sided prototyping option helps
                keep project costs to a minimum.
              </p>
              <ul className="space-y-3" role="list">
                {supportOptions.map((option) => (
                  <li
                    key={option}
                    className="flex items-start gap-3 text-sm text-muted leading-relaxed"
                  >
                    <CheckCircle
                      className="h-4 w-4 text-gold mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    {option}
                  </li>
                ))}
              </ul>
            </article>
          </ScrollReveal>
        </div>
      </section>

      <CtaSection
        title="Need PCB design or prototyping support?"
        description="Tell us about your student project or R&D prototype and our team will discuss the next steps."
        buttonText="Discuss Your PCB Project"
      />
    </>
  );
}
