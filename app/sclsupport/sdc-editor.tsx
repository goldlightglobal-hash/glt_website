import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { getDieLayout } from "./die-layout";
import { ExportPreview } from "./export-preview";
import { isClock, type PinPlan } from "./pin-signals";
import { makeSdc } from "./sdc-export";
import { SdcTimingGraph } from "./sdc-timing-graph";
import { getVerilogInterface } from "./verilog-export";

const defaultPeriod = "10";
const timingFields = [
  { key: "inputMin", label: "Min input delay (ns)", initial: "2.25" },
  { key: "inputMax", label: "Max input delay (ns)", initial: "7.75" },
  { key: "outputMin", label: "Min output delay (ns)", initial: "2.628" },
  { key: "outputMax", label: "Max output delay (ns)", initial: "3.931" },
  { key: "outputLoad", label: "Output load (pF)", initial: "5" },
] as const;

type TimingField = (typeof timingFields)[number]["key"];

function numericValue(input: string) {
  return input.trim() !== "" && Number.isFinite(Number(input)) ? Number(input) : undefined;
}

export function SdcEditor({
  plan,
  layout,
  filename,
  onDownload,
}: {
  plan: PinPlan;
  layout: ReturnType<typeof getDieLayout>;
  filename: string;
  onDownload: (filename: string, source: string) => void;
}) {
  const [clockPeriods, setClockPeriods] = useState<Record<string, string>>({});
  const [references, setReferences] = useState({ input: "", output: "" });
  const [timing, setTiming] = useState<Partial<Record<TimingField, string>>>({});
  const { signals, ports } = getVerilogInterface(layout, plan);
  const clocks = signals.filter(isClock);
  const reference = (direction: "input" | "output") =>
    clocks.find(({ name }) => name === references[direction])?.name ?? clocks[0]?.name;
  const periods = Object.fromEntries(clocks.map(({ name }) => [name, numericValue(clockPeriods[name] ?? defaultPeriod)]));
  const values = Object.fromEntries(
    timingFields.map(({ key, initial }) => [key, numericValue(timing[key] ?? initial)]),
  ) as Record<TimingField, number | undefined>;
  const invalidPeriods = clocks.some(({ name }) => (periods[name] ?? 0) <= 0);
  const invalidTiming = timingFields.some(({ key }) => Boolean(timing[key]?.trim()) && values[key] === undefined) ||
    (values.inputMin ?? -Infinity) > (values.inputMax ?? Infinity) ||
    (values.outputMin ?? -Infinity) > (values.outputMax ?? Infinity) ||
    (values.outputLoad ?? 0) < 0;
  const graphPorts = (direction: "input" | "output") => signals
    .filter((signal) => signal.direction === direction && !isClock(signal))
    .map(({ name, firstBit, width }) => firstBit === undefined
      ? ports.get(name)!
      : `${ports.get(name)}[${firstBit + width - 1}:${firstBit}]`);
  const source = makeSdc(signals, ports, {
    ...values,
    periods,
    inputClock: reference("input"),
    outputClock: reference("output"),
  });

  return (
    <div className="space-y-4">
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">Clock and I/O timing</legend>
        {clocks.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {clocks.map(({ name }) => (
              <label key={name} className="text-sm font-medium">
                {ports.get(name)} period (ns)
                <Input
                  className="mt-1" type="number" min={0} step="any"
                  value={clockPeriods[name] ?? defaultPeriod}
                  aria-invalid={(periods[name] ?? 0) <= 0}
                  onChange={(event) => setClockPeriods((current) => ({ ...current, [name]: event.target.value }))}
                />
              </label>
            ))}
            {clocks.length > 1 && (["input", "output"] as const).map((direction) => (
              <label key={direction} className="text-sm font-medium">
                {direction === "input" ? "Input reference clock" : "Output reference clock"}
                <select
                  className="mt-1 block h-11 w-full rounded-md border border-border bg-background px-3"
                  value={reference(direction)}
                  onChange={(event) => setReferences((current) => ({ ...current, [direction]: event.target.value }))}
                >
                  {clocks.map(({ name }) => <option key={name} value={name}>{ports.get(name)}</option>)}
                </select>
              </label>
            ))}
          </div>
        ) : <p className="text-sm text-muted">Assign a clock pad to add clock and I/O delay constraints.</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {timingFields.filter(({ key }) => key === "outputLoad" || clocks.length > 0).map(({ key, label, initial }) => (
            <label key={key} className="text-sm">
              {label}
              <Input
                className="mt-1" type="number" step="any" placeholder="Optional"
                value={timing[key] ?? initial}
                onChange={(event) => setTiming((current) => ({ ...current, [key]: event.target.value }))}
              />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Review the sample timing values for your design. Clear an I/O delay or load field to omit it.</p>
        {(invalidPeriods || invalidTiming) && (
          <p role="alert" className="text-sm text-red-300">Use positive periods, nonnegative load, and minimum delays no greater than maximum delays.</p>
        )}
      </fieldset>
      <SdcTimingGraph
        clocks={clocks.map(({ name }) => ({ name, port: ports.get(name)!, period: periods[name] }))}
        inputClock={reference("input")}
        outputClock={reference("output")}
        inputPorts={graphPorts("input")}
        outputPorts={graphPorts("output")}
        inputMin={values.inputMin}
        inputMax={values.inputMax}
        outputMin={values.outputMin}
        outputMax={values.outputMax}
      />
      <ExportPreview filename={filename} format="sdc" source={source}
        downloadDisabled={invalidPeriods || invalidTiming} onDownload={() => onDownload(filename, source)} />
    </div>
  );
}
