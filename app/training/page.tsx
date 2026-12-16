import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Clock, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SectionTitle } from "@/components/section-title";
import { ScrollReveal } from "@/components/scroll-reveal";
import { CtaSection } from "@/components/cta-section";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";
import { trainingPrograms, trainingExtras } from "@/lib/data";
import { iconMap } from "@/lib/icons";

export const metadata: Metadata = createPageMetadata(
  "Training",
  "Industry-aligned training programs in FPGA, VLSI, Embedded Systems, AI, MATLAB, and Python with certification and internship opportunities.",
  "/training/"
);

const trainingRecords = [
  {
    date: "16 Jul 2020",
    institution: "Narayanaguru College of Engineering (NGCE)",
    location: "Manjalumoodu, TN",
    program: "Hands-on AI and Digital Image Processing",
    role: "Resource Person — Er. B. Deepesh (GLT)",
    status: "Client-Provided Record",
    notes: "Internal archive",
  },
  {
    date: "23 Nov 2020",
    institution: "Rajas International Institute of Technology for Women (RIIT)",
    location: "Nagercoil, TN",
    program: "Digital Image Processing using Python",
    role: "Resource Person — Er. B. Deepesh (GLT)",
    status: "Client-Provided Record",
    notes: "Internal archive",
  },
  {
    date: "24 Nov 2022",
    institution: "St. Xavier's Catholic College of Engineering (SXCCE)",
    location: "Nagercoil, TN",
    program: "One-day Workshop on Layout Design using CADENCE",
    role: "Resource Person — Er. B. Deepesh (Dept. of ECE)",
    status: "Publicly Verified",
    notes: "SXCCE ECE Log; 15 participants",
  },
  {
    date: "13 Feb 2023",
    institution: "St. Xavier's Catholic College of Engineering (SXCCE)",
    location: "Nagercoil, TN",
    program: 'Hands-on Training: "Chat GPT - Powered AI Search Engine"',
    role: "Resource Person — Er. B. Deepesh (ACM-W Chapter)",
    status: "Publicly Verified",
    notes: "SXCCE Campus Connect; III & IV yr ECE",
  },
  {
    date: "Oct 2025",
    institution: "Host Institution To Be Confirmed",
    location: "—",
    program: "VLSI Skill Enhancement Program",
    role: "Trainer / Resource Person — GLT",
    status: "Client-Provided Record",
    notes: "Specify host college if needed",
  },
  {
    date: "05 Aug 2026",
    institution: "St. Xavier's Catholic College of Engineering (SXCCE)",
    location: "Nagercoil, TN",
    program: "Inauguration & Special Address: Centre of Excellence for EDA Tools",
    role: "Guest Speaker — Mr. B. Deepesh (Dept. of ECE)",
    status: "Publicly Verified",
    notes: "SXCCE Official Post; EDA & VLSI trends",
  },
  {
    date: "Oct 2026",
    institution: "Host Institution To Be Confirmed",
    location: "—",
    program: "VLSI Skill Enhancement Program",
    role: "Trainer / Resource Person — GLT",
    status: "Client-Provided Record",
    notes: "Specify host college if needed",
  },
  {
    date: "03 Nov 2026",
    institution: "RV Institute of Technology and Management (RVITM)",
    institutionUrl: "https://rvitm.edu.in/",
    location: "Bengaluru, KA",
    program: "Prototova",
    role: "Jury Member — Mr. B. Deepesh (GLT)",
    status: "Client-Provided Record",
    notes: "JP Nagar campus, Bengaluru",
  },
  {
    date: "08–12 Dec 2026",
    institution: "Kamaraj College of Engineering and Technology (KCET)",
    institutionUrl: "https://www.kamarajengg.edu.in/tab",
    location: "Virudhunagar, TN",
    program: "Five-Day FDP on Advanced VLSI Design",
    role: "Resource Person — Mr. B. Deepesh (GLT)",
    status: "Client-Provided Record",
    notes: "5-day Faculty Development Program",
  },
] as const;

const fdpImages = [
  "/training/fdp/fdp-01.jpeg",
  "/training/fdp/fdp-02.jpeg",
  "/training/fdp/fdp-03.jpeg",
  "/training/fdp/fdp-04.jpeg",
  "/training/fdp/fdp-05.jpeg",
  "/training/fdp/fdp-06.jpeg",
  "/training/fdp/fdp-07.jpeg",
  "/training/fdp/fdp-08.jpeg",
  "/training/fdp/fdp-09.jpeg",
  "/training/fdp/fdp-10.jpeg",
  "/training/fdp/fdp-11.jpeg",
] as const;

export default function TrainingPage() {
  return (
    <>
      <PageHeader
        title="Industry Training"
        description="Hands-on engineering programs designed by industry practitioners for real-world readiness."
      />

      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionTitle
              subtitle="Programs"
              title="Training Programs"
              description="Comprehensive courses with lab sessions, real projects, and industry mentorship."
            />
          </ScrollReveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {trainingPrograms.map((program, i) => {
              const Icon = iconMap[program.icon];
              return (
                <ScrollReveal key={program.title} delay={i * 0.06}>
                  <article className="group rounded-xl border border-border bg-card p-6 transition-all duration-300 hover:border-gold/30 hover:shadow-lg hover:-translate-y-1 h-full flex flex-col">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-gold/10 text-gold group-hover:bg-gold/20 transition-colors">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-lg font-semibold mb-2">
                      {program.title}
                    </h3>
                    <p className="text-sm text-muted leading-relaxed flex-1 mb-4">
                      {program.description}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-gold font-medium">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {program.duration}
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-y border-border/60 py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionTitle
              subtitle="Training Record"
              title="Workshops, Talks & Faculty Development Programs"
              description="Selected institutional engagements and training activities."
            />
          </ScrollReveal>
          <ScrollReveal>
            <div className="mt-10 overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
                <thead className="bg-secondary/70">
                  <tr>
                    {[
                      "Year / Date",
                      "Institution",
                      "Location",
                      "Program / Event Title",
                      "Role / Organizer",
                      "Record Status & Notes",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="border-b border-border px-4 py-3 font-heading text-xs font-semibold uppercase tracking-wide text-foreground"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trainingRecords.map((record) => (
                    <tr
                      key={`${record.date}-${record.institution}-${record.program}`}
                      className="border-b border-border/70 align-top last:border-b-0 even:bg-secondary/20"
                    >
                      <td className="whitespace-nowrap px-4 py-4 font-medium text-foreground">
                        {record.date}
                      </td>
                      <td className="px-4 py-4">
                        {"institutionUrl" in record ? (
                          <Link
                            href={record.institutionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-blue underline-offset-4 hover:underline"
                          >
                            {record.institution}
                          </Link>
                        ) : record.institution.includes("Host Institution") ? (
                          <span className="italic">{record.institution}</span>
                        ) : (
                          record.institution
                        )}
                      </td>
                      <td className="px-4 py-4 text-muted">{record.location}</td>
                      <td className="px-4 py-4 font-medium text-foreground">
                        {record.program.startsWith("Hands-on Training") ? (
                          <>
                            Hands-on Training: <em>&quot;Chat GPT - Powered AI Search Engine&quot;</em>
                          </>
                        ) : (
                          record.program
                        )}
                      </td>
                      <td className="px-4 py-4 text-muted">{record.role}</td>
                      <td className="px-4 py-4">
                        <span
                          className={
                            record.status === "Publicly Verified"
                              ? "font-semibold text-blue"
                              : "font-semibold"
                          }
                        >
                          {record.status}
                        </span>{" "}
                        <span className="text-muted">
                          (
                          {record.notes === "SXCCE ECE Log; 15 participants" ? (
                            <>
                              <em>SXCCE ECE Log</em>; <strong>15 participants</strong>
                            </>
                          ) : record.notes.startsWith("SXCCE Campus Connect") ? (
                            <>
                              <em>SXCCE Campus Connect</em>; III &amp; IV yr ECE
                            </>
                          ) : record.notes.startsWith("SXCCE Official Post") ? (
                            <>
                              <em>SXCCE Official Post</em>; EDA &amp; VLSI trends
                            </>
                          ) : (
                            record.notes
                          )}
                          )
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionTitle
              subtitle="FDP Gallery"
              title="Advanced VLSI Design Faculty Development Program"
              description="Highlights from our five-day faculty development program."
            />
          </ScrollReveal>
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {fdpImages.map((src, i) => (
              <ScrollReveal key={src} delay={(i % 3) * 0.08}>
                <figure className="group overflow-hidden rounded-xl border border-border bg-secondary">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image
                      src={src}
                      alt={`Advanced VLSI Design FDP highlight ${i + 1}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  </div>
                </figure>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <SectionTitle
              subtitle="Beyond Training"
              title="Certification, Internships & Workshops"
              description="Additional pathways to accelerate your engineering career."
            />
          </ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {trainingExtras.map((extra, i) => {
              const Icon = iconMap[extra.icon];
              return (
                <ScrollReveal key={extra.title} delay={i * 0.08}>
                  <div className="rounded-xl border border-border bg-card p-8 text-center h-full">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue/10 text-blue">
                      <Icon className="h-7 w-7" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-xl font-semibold mb-3">
                      {extra.title}
                    </h3>
                    <p className="text-sm text-muted leading-relaxed">
                      {extra.description}
                    </p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
          <ScrollReveal className="text-center mt-10">
            <Button asChild variant="default" size="lg">
              <Link href="/contact/">
                Enroll Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </ScrollReveal>
        </div>
      </section>

      <CtaSection
        title="Ready to Start Your Engineering Journey?"
        description="Join thousands of engineers trained by GoldLighT Technologies."
        buttonText="Get in Touch"
      />
    </>
  );
}
