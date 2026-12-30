"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DieDiagram } from "./die-diagram";
import { ExportPreview } from "./export-preview";
import { SdcEditor } from "./sdc-editor";
import { PinEditor } from "./pin-editor";
import { controlSignals, isClock, planPins, powerRails, type PinPlan } from "./pin-signals";
import { getDieLayout } from "./die-layout";
import { makeGenusTcl } from "./genus-export";
import { makeInnovusTcl } from "./innovus-export";
import { makeIoFile } from "./io-export";
import { makeVerilogNetlist, verilogKeywords } from "./verilog-export";
import { defaultPinCount, dieSizes, packageLeadPitchUm, qfnPackagesByDie } from "./qfn-packages";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const selectClass = "mt-2 w-full rounded-md border border-border bg-background px-3 py-2.5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

const rightTabs = [
  { value: "diagram", label: "Die diagram" },
  { value: "v", label: "Verilog" },
  { value: "sdc", label: "SDC" },
  { value: "genus", label: "Genus .tcl" },
  { value: "io", label: "Innovus .io" },
  { value: "tcl", label: "Innovus .tcl" },
] as const;

type RightTab = (typeof rightTabs)[number]["value"];

function PinSummary({ plan }: { plan: PinPlan }) {
  let controls = 0;
  let inputs = 0;
  let outputs = 0;
  let clockBuffers = 0;

  for (const signal of plan.signals) {
    const clock = isClock(signal);
    if (clock) clockBuffers += 1;
    if (clock || signal.control || controlSignals.some((name) => name === signal.name)) controls += signal.width;
    else if (signal.direction === "input") inputs += signal.width;
    else outputs += signal.width;
  }

  const applicationPins = controls + inputs + outputs;
  const assignedSupplies = Object.values(plan.power);

  return (
    <section aria-label="Pin summary" className="mt-5 space-y-4 border-t border-border pt-4 text-sm">
      <h4 className="font-heading text-base font-semibold">Pin summary</h4>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums sm:grid-cols-3">
        {[
          ["Control pins", controls],
          ["Input pins", inputs],
          ["Output pins", outputs],
          ["Total application pins", applicationPins],
          ["Clock-buffer pads", clockBuffers],
          ["Minimum pad positions", applicationPins + clockBuffers + powerRails.length],
        ].map(([label, count]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="mt-1 font-semibold">{count}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">Minimum pad positions include the application pins, clock buffers, and one pad per supply rail.</p>
      <div>
        <h5 className="mb-2 font-medium">Assigned supply pads</h5>
        <dl className="grid grid-cols-4 gap-2 tabular-nums">
          {powerRails.map((rail) => (
            <div key={rail} className="rounded-md border border-border p-2">
              <dt className="text-muted">{rail}</dt>
              <dd className="mt-1 font-semibold">{assignedSupplies.filter((supply) => supply === rail).length}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function DieCalculator({ preview = false }: { preview?: boolean }) {
  const [hasImportedDraft, setHasImportedDraft] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const [dieSize, setDieSize] = useState(2000);
  const [pinCount, setPinCount] = useState(preview ? 32 : defaultPinCount);
  const [plans, setPlans] = useState<Partial<Record<string, PinPlan>>>(() => {
    if (!preview) return {};
    const sample = planPins(getDieLayout(2000, 2000, 32).sides, [
      { name: "clk", direction: "input", width: 1, control: true },
      { name: "rst", direction: "input", width: 1, control: true },
      { name: "en", direction: "input", width: 1, control: true },
      { name: "din", direction: "input", width: 8, firstBit: 0 },
      { name: "dout", direction: "output", width: 8, firstBit: 0 },
    ]);
    return "error" in sample ? {} : { "2000-32": sample };
  });
  const [tab, setTab] = useState<RightTab>("diagram");
  const [topModuleInput, setTopModuleInput] = useState(preview ? "example" : "scl180");
  const coreModule = topModuleInput.trim().replace(/_chip$/, "");
  const topModule = coreModule + "_chip";
  const validTopModule = /^[A-Za-z_][A-Za-z0-9_]*$/.test(coreModule) &&
    !verilogKeywords.has(coreModule);
  const fileStem = `scl180-${dieSize}x${dieSize}-${pinCount}pin`;
  const packageKey = `${dieSize}-${pinCount}`;
  const plan = plans[packageKey];
  const activeTab = plan && validTopModule ? tab : "diagram";
  const packages = qfnPackagesByDie[dieSize];
  const selectedPackage = packages.find(({ pins }) => pins === pinCount)!;
  const layout = getDieLayout(dieSize, dieSize, selectedPackage.pins);

  function savePlan(next: PinPlan) {
    setPlans((current) => ({ ...current, [packageKey]: next }));
  }

  function getContents(extension: Exclude<RightTab, "diagram" | "sdc">) {
    if (!plan || !validTopModule) return "";
    switch (extension) {
      case "io": return makeIoFile(dieSize, layout, plan);
      case "v": return makeVerilogNetlist(dieSize, layout, plan, topModule, coreModule);
      case "tcl": return makeInnovusTcl(coreModule, dieSize, topModule);
      case "genus": return makeGenusTcl(fileStem, topModule, coreModule, layout, plan);
    }
  }

  function exportFilename(format: Exclude<RightTab, "diagram" | "sdc">) {
    switch (format) {
      case "genus": return `${coreModule}_syn.tcl`;
      case "io": return `${coreModule}.io`;
      case "tcl": return `.${coreModule}_floorplan.tcl`;
      case "v": return `${fileStem}.v`;
    }
  }

  function downloadContents(filename: string, contents: string) {
    const file = new Blob([contents], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function selectSuggestedPackage(size: number, pins: number) {
    setDieSize(size);
    setPinCount(pins);
    setTab("diagram");
  }

  function selectDieSize(size: number) {
    if (!hasImportedDraft) setEditorVersion((version) => version + 1);
    setTab("diagram");
    setDieSize(size);
    if (!qfnPackagesByDie[size].some(({ pins }) => pins === pinCount)) {
      setPinCount(defaultPinCount);
    }
  }

  return (
    <section
      aria-label="Die calculator"
      className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="space-y-6 p-5 sm:p-6">
          {layout.fits && (
            <PinEditor
              key={editorVersion}
              declarationOpen={!preview}
              sides={layout.sides}
              plan={plan}
              onChange={(next) => {
                savePlan(next);
                setHasImportedDraft(false);
              }}
              onImportModule={(moduleName) => {
                setTopModuleInput(moduleName);
                setHasImportedDraft(true);
              }}
              packageKey={packageKey}
              onSelectPackage={selectSuggestedPackage}
            />
          )}
          <div className="grid grid-cols-[minmax(9.25rem,1fr)_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(9.25rem,1.15fr)_6.25rem_minmax(0,1fr)]">
            <label className="text-sm font-medium">
              Die size (µm)
              <select
                className={selectClass}
                value={dieSize}
                onChange={(event) => selectDieSize(Number(event.target.value))}
              >
                {dieSizes.map((size) => (
                  <option key={size} value={size}>
                    {number.format(size)} × {number.format(size)}
                  </option>
                ))}
              </select>
            </label>
            <label className="whitespace-nowrap text-sm font-medium">
              Package pins
              <select
                className={selectClass + " block max-w-[5.5rem]"}
                value={pinCount}
                onChange={(event) => {
                  setTab("diagram");
                  if (!hasImportedDraft) setEditorVersion((version) => version + 1);
                  setPinCount(Number(event.target.value));
                }}
                aria-describedby="io-pin-hint"
              >
                {packages.map(({ pins }) => <option key={pins} value={pins}>{pins}</option>)}
              </select>
            </label>
            <label className="col-span-2 text-sm font-medium sm:col-span-1">
              Application name
              <Input
                className="mt-2 font-mono"
                value={topModuleInput}
                onChange={(event) => setTopModuleInput(event.target.value)}
                aria-invalid={!validTopModule}
                aria-describedby={!validTopModule ? "top-module-error" : undefined}
                spellCheck={false}
              />
            </label>
            <p id="io-pin-hint" className="col-span-full text-sm text-muted">
              The planner models one pad position per package pin, including positions used by clock buffers and supplies. Corner cells are separate.
            </p>
            {!validTopModule && (
              <p id="top-module-error" className="col-span-full text-sm text-red-300">
                Start with a letter or underscore and use only letters, digits, or underscores. The core name must be a valid Verilog identifier.
              </p>
            )}
          </div>

          <div className="border-t border-border pt-5" aria-live="polite" aria-atomic="true">
            <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 text-sm">
              <div>
                <dt className="text-muted">CoB package</dt>
                <dd className="mt-1 whitespace-nowrap font-medium">
                  QFN · {number.format(selectedPackage.sizeUm)} × {number.format(selectedPackage.sizeUm)} µm
                </dd>
              </div>
              <div className="relative left-[1cm] pl-4">
                <dt className="whitespace-nowrap text-muted">Package lead pitch</dt>
                <dd className="mt-1 font-medium">{number.format(packageLeadPitchUm)} µm</dd>
              </div>
            </dl>
            <h3 className="text-sm font-medium text-muted">Core area</h3>
            <p className="mt-1 font-heading text-2xl font-semibold text-gold">{number.format(layout.coreArea)} µm²</p>
            <p className="mt-1 text-sm text-muted">
              {number.format(layout.coreWidth)} × {number.format(layout.coreHeight)} µm
            </p>
            {!layout.fits && (
              <p className="mt-4 text-sm text-red-300">
                This die fits at most {layout.capacity} I/O pads at zero gap. Select fewer pins or a larger die.
              </p>
            )}
          </div>
        </Card>

        <Card className="min-w-0 p-5 sm:p-6">
          <div role="tablist" aria-label="Die diagram and exports" className="mb-4 flex flex-wrap gap-2">
            {rightTabs.map(({ value, label }) => (
              <Button
                key={value}
                id={`scl-tab-${value}`}
                type="button"
                size="sm"
                variant={activeTab === value ? "default" : "outline"}
                role="tab"
                aria-selected={activeTab === value}
                aria-controls={`scl-panel-${value}`}
                tabIndex={activeTab === value ? 0 : -1}
                disabled={value !== "diagram" && (!plan || !validTopModule)}
                onClick={() => setTab(value)}
                onKeyDown={(event) => {
                  const tabs = [...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]:enabled') ?? [])];
                  const index = tabs.indexOf(event.currentTarget);
                  const next = event.key === "ArrowRight" ? tabs[(index + 1) % tabs.length]
                    : event.key === "ArrowLeft" ? tabs[(index - 1 + tabs.length) % tabs.length]
                    : event.key === "Home" ? tabs[0]
                    : event.key === "End" ? tabs[tabs.length - 1]
                    : undefined;
                  if (!next) return;
                  event.preventDefault();
                  next.click();
                  next.focus();
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          <div id="scl-panel-diagram" role="tabpanel" aria-labelledby="scl-tab-diagram" hidden={activeTab !== "diagram"}>
            {!plan && <p className="mb-2 text-xs text-muted">Submit the I/O signals to open the export tabs.</p>}
            <DieDiagram
              key={packageKey}
              width={dieSize}
              height={dieSize}
              layout={layout}
              plan={plan}
              onReassign={savePlan}
            />
            {plan && <PinSummary plan={plan} />}

          </div>
          {rightTabs.filter((tab) => tab.value !== "diagram").map(({ value: format }) => (
            <div
              key={format}
              id={`scl-panel-${format}`}
              role="tabpanel"
              aria-labelledby={`scl-tab-${format}`}
              hidden={activeTab !== format}
            >
              {format === "sdc" && plan && validTopModule && (
                <SdcEditor key={packageKey} plan={plan} layout={layout} filename={`${coreModule}.sdc`} onDownload={downloadContents} />
              )}
              {format !== "sdc" && activeTab === format && (
                <ExportPreview
                  key={packageKey}
                  filename={exportFilename(format)}
                  format={format}
                  source={getContents(format)}
                  onDownload={() => downloadContents(exportFilename(format), getContents(format))}
                />
              )}
            </div>
          ))}
        </Card>
      </div>
    </section>
  );
}
