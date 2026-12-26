import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata(
  "GLTchip Designer user guide",
  "Plan an SCL180 pad ring, assign pins, set timing constraints, and export Verilog, SDC, Genus, and Innovus files.",
  "/sclsupport/guide/",
);

const example = [
  "module counter_8bit (",
  "  input wire clk,",
  "  input wire reset,",
  "  output wire [7:0] count",
  ");",
].join("\n");

const exports = [
  ["Verilog", "scl180-2000x2000-32pin.v", "Chip wrapper with external pad ports, internal core signals, pad cells, and a core instance. Use it with your core RTL."],
  ["SDC", "counter_8bit.sdc", "Clock definitions, I/O delays, and output loads based on your settings and assigned pad ports."],
  ["Genus .tcl", "counter_8bit_syn.tcl", "Reads the RTL and timing constraints, preserves named pad instances, and runs synthesis. Writes a final netlist ending in _incremental.v."],
  ["Innovus .io", "counter_8bit.io", "Pad instance names, edge assignments and offsets. Use it with the matching Verilog or synthesized netlist."],
  ["Innovus .tcl", ".counter_8bit_floorplan.tcl", "Imports the synthesized netlist and the .io file, then sets up the die and core floorplan. The filename starts with a dot."],
] as const;

function GuideFigure({ image, alt, caption }: { image: string; alt: string; caption: string }) {
  const src = `/images/gltchip-guide/${image}.webp`;
  return (
    <figure className="my-6">
      <a href={src} className="block rounded-xl border border-border focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold">
        <Image src={src} width={1250} height={image === "chip" ? 992 : 950} sizes="(min-width: 1024px) 960px, 100vw" alt={alt} className="h-auto w-full rounded-xl" />
      </a>
      <figcaption className="mt-2 text-sm text-muted">{caption} Select the screenshot to view it at full size.</figcaption>
    </figure>
  );
}

export default function SclSupportGuidePage() {
  return (
    <>
      <PageHeader title="GLTchip Designer user guide" description="SCL180 die and pad-ring planning, from Verilog ports to synthesis and floorplan files." />
      <article className="mx-auto max-w-5xl space-y-10 px-4 pb-20 sm:px-6 lg:px-8">
        <nav aria-label="Guide contents" className="flex flex-wrap gap-x-5 gap-y-2 border-b border-border pb-4 text-sm font-medium text-gold">
          <Link href="/sclsupport" className="hover:underline">Back to GLTchip Designer</Link>
          <a href="#purpose" className="hover:underline">Purpose</a>
          <a href="#workflow" className="hover:underline">How to use</a>
          <a href="#downloads" className="hover:underline">Downloadable files</a>
        </nav>

        <section id="purpose" className="scroll-mt-24 space-y-3" aria-labelledby="purpose-title">
          <h2 id="purpose-title" className="font-heading text-2xl font-semibold">Purpose</h2>
          <p>GLTchip Designer helps you choose a supported SCL180 die and QFN package, estimate the usable core area, and plan the I/O pad ring. It turns your port list into a placed pin plan and produces matching files for synthesis and floorplanning.</p>
          <p>The read-only preview and this guide are available without an OTP. Approved access enables editing, pin reassignment, timing settings, and file downloads.</p>
        </section>

        <section id="workflow" className="scroll-mt-24 space-y-8" aria-labelledby="workflow-title">
          <h2 id="workflow-title" className="font-heading text-2xl font-semibold">How to use</h2>

          <section className="space-y-3" aria-labelledby="access-step">
            <h3 id="access-step" className="font-heading text-xl font-semibold">Request access</h3>
            <p>Open SCL Support and select <strong>Request access</strong>. Enter your name, email address, and WhatsApp number with its country code. If your request is approved, you receive an eight-digit code by email or WhatsApp. Enter it in the same browser and select <strong>Unlock designer</strong>. Enter the code within 24 hours of requesting it. Approved access lasts two days.</p>
          </section>

          <section className="space-y-3" aria-labelledby="import-step">
            <h3 id="import-step" className="font-heading text-xl font-semibold">Import or enter I/O signals</h3>
            <p>Under <strong>I/O signals</strong>, open <strong>Paste module declaration</strong> and paste the Verilog module header. Select <strong>Import declaration</strong> to read the module name, input and output widths, and recognized controls. Try this example:</p>
            <pre className="overflow-x-auto rounded-lg border border-border bg-card p-4 text-sm"><code>{example}</code></pre>
            <p>For manual entry, select the controls you need, add custom controls as required, and add input or output signals. Turn on the bus option for multi-bit signals and enter the width. Review the <strong>Application name</strong> before generating files.</p>
            <GuideFigure image="import" alt="Verilog declaration and I/O controls alongside the SCL180 die diagram" caption="Paste and import a Verilog module header in the I/O signals panel." />
          </section>

          <section className="space-y-3" aria-labelledby="layout-step">
            <h3 id="layout-step" className="font-heading text-xl font-semibold">Choose the package and assign pads</h3>
            <p>Select a die size in µm and the package pin count. After importing, you can use a suggested package or bypass the recommendations and choose manually. Enable <strong>Split across two edges</strong> if a wide bus cannot fit on one edge. Select <strong>Submit</strong> to place the pads.</p>
            <p>Review the pin summary, including inputs, outputs, controls, clock buffers, and the VDD, VSS, VDDO, and VSSO supply counts. Each clock uses a data pad followed by a clock-buffer pad. The planner assigns unused pad positions to the supply rails. To change a placement, select the pad on the drawing and choose from the available assignments.</p>
            <p>Turn on <strong>Structure labels</strong> to see die, pad, seal-ring, power-ring, and gap dimensions in µm. Use <strong>Expand chip view</strong> or the magnifier to inspect the layout and pad-to-pad spacing.</p>
            <GuideFigure image="chip" alt="Expanded SCL180 chip drawing with labels for the core, pads, seal ring, supply rings, and gaps" caption="Inspect pad assignments and dimensions in the expanded chip view." />
          </section>

          <section className="space-y-3" aria-labelledby="timing-step">
            <h3 id="timing-step" className="font-heading text-xl font-semibold">Set timing constraints</h3>
            <p>Open <strong>SDC</strong> after placing pads. Set the period for each selected clock and the minimum and maximum I/O delays in ns. Review the generated constraints and the launch and capture edges in the timing diagram. Replace the example values with the requirements of your application before downloading.</p>
            <GuideFigure image="timing" alt="SDC editor with timing fields and a waveform showing launch and capture edges" caption="Review clock periods and I/O delays against the timing diagram." />
          </section>
        </section>

        <section id="downloads" className="scroll-mt-24 space-y-4" aria-labelledby="downloads-title">
          <h2 id="downloads-title" className="font-heading text-2xl font-semibold">Downloadable files</h2>
          <p>After submitting the pin plan, select a tab on the right to preview its file with syntax highlighting. Use <strong>Download</strong> in that tab. These filenames illustrate a 2,000 × 2,000 µm, 32-pin design named <code>counter_8bit</code>.</p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="bg-card">
                <tr><th scope="col" className="p-3">Tab</th><th scope="col" className="p-3">Example filename</th><th scope="col" className="p-3">What it contains</th></tr>
              </thead>
              <tbody>
                {exports.map(([tab, filename, purpose]) => (
                  <tr key={tab} className="border-t border-border">
                    <th scope="row" className="p-3 align-top font-medium">{tab}</th>
                    <td className="p-3 align-top"><code>{filename}</code></td>
                    <td className="p-3 align-top">{purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Before running Genus or Innovus, check the library paths, filenames, and top module against your SCL180 setup. In the Innovus script, set <code>init_verilog</code> to your actual synthesized netlist and use the matching <code>.io</code> file. Run the usual design-rule and signoff checks in your implementation flow.</p>
          <GuideFigure image="exports" alt="Syntax-highlighted generated Tcl shown in the planner export panel" caption="Open an export tab to review its generated source before downloading." />
          <Link href="/sclsupport" className="inline-block font-medium text-gold hover:underline">Back to GLTchip Designer</Link>
        </section>
      </article>
    </>
  );
}
