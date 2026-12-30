import { X } from "lucide-react";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { highlightedCode } from "./export-preview";
import { parseModuleDeclaration } from "./module-import";
import { suggestPackages } from "./qfn-packages";
import {
  controlSignals,
  isClock,
  planPins,
  validateSignal,
  type PinPlan,
  type Side,
  type SignalRequest,
} from "./pin-signals";

type DraftSignal = { id: number; name: string; direction: "input" | "output"; bus: boolean; width: string; splitBus?: boolean; control?: boolean; clock?: boolean };
const selectClass = "mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

const defaultControls: SignalRequest[] = controlSignals.map((name) => ({
  name, direction: "input", width: 1, control: true,
}));

function readDraft(controls: string[], rows: DraftSignal[], controlOptions: SignalRequest[]) {
  const signals = controlOptions.filter(({ name }) => controls.includes(name));
  for (const row of rows) {
    const signal: SignalRequest = {
      name: row.name.trim(),
      direction: row.control ? "input" : row.direction,
      control: row.control,
      clock: row.control ? Boolean(row.clock) : undefined,
      width: row.bus ? Number(row.width) : 1,
      firstBit: row.bus ? 0 : undefined,
      splitBus: row.bus && row.splitBus,
    };
    const error = validateSignal(signal, signals);
    if (error) return { error } as const;
    signals.push(signal);
  }
  return { signals } as const;
}

export function PinEditor({
  sides,
  plan,
  onChange,
  declarationOpen,
  onImportModule,
  packageKey,
  onSelectPackage,
}: {
  sides: Side[];
  plan?: PinPlan;
  declarationOpen: boolean;
  onChange: (plan: PinPlan) => void;
  onImportModule: (moduleName: string) => void;
  packageKey: string;
  onSelectPackage: (dieSize: number, pins: number) => void;
}) {
  const [importedControls, setImportedControls] = useState<SignalRequest[]>();
  const controlOptions = importedControls ?? defaultControls;
  const [controls, setControls] = useState<string[]>(() =>
    plan?.signals.filter(({ name }) => controlSignals.some((control) => control === name)).map(({ name }) => name) ?? []);
  const [rows, setRows] = useState<DraftSignal[]>(() =>
    (plan?.signals ?? []).filter(({ name }) => !controlSignals.some((control) => control === name))
      .map((signal, id) => ({
        id, name: signal.name, direction: signal.direction, bus: signal.firstBit !== undefined, splitBus: signal.splitBus, width: String(signal.width), control: signal.control ?? isClock(signal), clock: isClock(signal),
      })));
  const declarationPreview = useRef<HTMLPreElement>(null);
  const [declaration, setDeclaration] = useState("");
  const [nextId, setNextId] = useState(rows.length);
  const [bypassSuggestions, setBypassSuggestions] = useState(false);
  const [imported, setImported] = useState(false);
  const [splitImportedBuses, setSplitImportedBuses] = useState(false);
  const busRows = rows.filter((row) => row.bus);
  const splitBusesChecked = imported && busRows.length
    ? busRows.every((row) => row.splitBus)
    : splitImportedBuses;
  const [notice, setNotice] = useState<{ message: ReactNode; error: boolean }>();
  const [maxWidth = 0, secondWidth = 0] = sides.map(({ pins }) => pins).sort((a, b) => b - a);
  const draft = useMemo(() => readDraft(controls, rows, controlOptions), [controls, rows, controlOptions]);
  const selectedDieSize = Number(packageKey.split("-")[0]);
  const suggestions = useMemo(() => imported && draft.signals ? suggestPackages(draft.signals, selectedDieSize) : undefined,
    [draft, imported, selectedDieSize]);

  function updateRow(id: number, changes: Partial<DraftSignal>) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...changes } : row));
  }

  function importDeclaration() {
    const result = parseModuleDeclaration(declaration);
    if ("error" in result) {
      setNotice({ message: result.error, error: true });
      return;
    }
    const detectedControls = result.signals.filter(({ control }) => control);
    const rows = result.signals.filter(({ control }) => !control)
      .map((signal, id) => ({
        id, name: signal.name, direction: signal.direction, bus: signal.firstBit !== undefined,
        width: String(signal.width), control: signal.control, clock: signal.clock,
        splitBus: signal.firstBit !== undefined && splitBusesChecked,
      }));
    setImportedControls(detectedControls);
    setControls(detectedControls.map(({ name }) => name));
    setRows(rows);
    setNextId(rows.length);
    onImportModule(result.name);
    setImported(true);
    setBypassSuggestions(false);
    setNotice({ message: "Module imported. Review the package and signals, then click Submit to assign pads.", error: false });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.error) {
      setNotice({ message: draft.error, error: true });
      return;
    }
    const signals = draft.signals!;
    const result = planPins(sides, signals);
    if ("error" in result) {
      setNotice({ message: result.error, error: true });
      return;
    }
    onChange(result);
    const signalPins = signals.reduce((total, signal) => total + signal.width, 0);
    const clockPads = signals.filter(isClock).length;
    const supplyPads = Object.keys(result.power).length;
    setNotice({
      message: (
        <>
          Placed <strong>{signalPins}</strong> {signalPins === 1 ? "signal pin" : "signal pins"} with {clockPads}{" "}
          {clockPads === 1 ? "clock-buffer pad" : "clock-buffer pads"} and {supplyPads}{" "}
          {supplyPads === 1 ? "supply pad" : "supply pads"}.
        </>
      ),
      error: false,
    });
  }

  function renderSignalRow(row: DraftSignal, index: number) {
    return (
      <fieldset key={row.id} className="w-full min-w-0 shrink-0 rounded-md border border-border p-3">
        <legend className="sr-only">Signal {index + 1}</legend>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[6rem] flex-1 text-sm">
            {row.control ? "Control signal name" : row.bus ? "Bus name" : "Pin name"}
            <Input className="mt-1 px-2" value={row.name} onChange={(event) => updateRow(row.id, { name: event.target.value })} required spellCheck={false} />
          </label>
          {row.control ? (
            <label className="flex h-11 items-center gap-1.5 text-sm">
              <input type="checkbox" checked={Boolean(row.clock)} onChange={(event) => updateRow(row.id, { clock: event.target.checked })} className="accent-gold" />
              Clock
            </label>
          ) : (
            <>
              <label className="w-[5.5rem] text-sm">
                Direction
                <select className={selectClass + " h-11 px-2"} value={row.direction} onChange={(event) => updateRow(row.id, { direction: event.target.value === "output" ? "output" : "input" })}>
                  <option value="input">Input</option>
                  <option value="output">Output</option>
                </select>
              </label>
              <label className="flex h-11 items-center gap-1.5 text-sm">
                <input type="checkbox" checked={row.bus} onChange={(event) => updateRow(row.id, { bus: event.target.checked })} className="accent-gold" />
                Bus
              </label>
            </>
          )}
          {row.bus && (
            <label className="w-16 text-sm">
              Width
              <Input
                className="mt-1 px-2"
                type="number"
                min={1}
                max={maxWidth + (row.splitBus ? secondWidth : 0)}
                step={1}
                value={row.width}
                onChange={(event) => updateRow(row.id, { width: event.target.value })}
                required
                aria-label="Bus width in bits"
              />
            </label>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-8"
            aria-label={`Remove signal ${index + 1}`}
            title={row.control ? "Remove control signal" : "Remove I/O signal"}
            onClick={() => setRows((current) => current.filter(({ id }) => id !== row.id))}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {row.bus && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(row.splitBus)}
              onChange={(event) => updateRow(row.id, { splitBus: event.target.checked })}
              className="accent-gold"
            />
            Split across two edges
          </label>
        )}
      </fieldset>
    );
  }

  return (
    <form className="min-w-0 space-y-4" onSubmit={submit}>
      <h3 className="font-heading text-xl font-semibold">I/O signals</h3>
      <details open={declarationOpen} className="rounded-md border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Paste module declaration</summary>
        <label htmlFor="verilog-declaration" className="mt-3 block text-sm">Verilog declaration</label>
          <div className="relative mt-2 rounded-lg bg-slate-950">
            <pre
              ref={declarationPreview}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg border border-transparent px-4 py-3 font-mono text-sm leading-6 text-slate-100 forced-colors:hidden [&_span]:font-normal"
            ><code>{highlightedCode(declaration, "v")}{"\n"}</code></pre>
            <Textarea
              id="verilog-declaration"
              className="relative block min-h-32 bg-transparent font-mono leading-6 text-transparent caret-slate-100 selection:bg-sky-500/30 forced-colors:text-[CanvasText]"
              value={declaration}
              onChange={(event) => setDeclaration(event.target.value)}
              onScroll={(event) => {
                const mirror = declarationPreview.current;
                if (!mirror) return;
                mirror.scrollTop = event.currentTarget.scrollTop;
                mirror.scrollLeft = event.currentTarget.scrollLeft;
              }}
              placeholder="module test(input wire clk_pad, output wire [7:0] dout_pad);"
              spellCheck={false}
              wrap="off"
            />
          </div>
        <p className="mt-2 text-xs text-muted">Import replaces the draft signal list. You can edit the imported signals below.</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="button" size="sm" variant="outline" onClick={importDeclaration}>
            Import declaration
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={splitBusesChecked}
              onChange={(event) => {
                const splitBus = event.target.checked;
                setSplitImportedBuses(splitBus);
                if (imported) setRows((current) => current.map((row) => row.bus ? { ...row, splitBus } : row));
              }}
              className="accent-gold"
            />
            Split across two edges
          </label>
        </div>
        {suggestions !== undefined && (
          <fieldset className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
            <legend className="font-medium">Suggested packages</legend>
            <p className="text-xs text-muted">Allow splitting here for all imported buses, or set it for individual buses below.</p>
            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2">
              <input
                type="radio"
                name="suggested-scl-package"
                value="manual"
                checked={bypassSuggestions}
                onChange={() => setBypassSuggestions(true)}
                className="mt-1 accent-gold"
              />
              <span>
                <span className="block font-medium">Skip suggestions</span>
                <span className="text-xs text-muted">Keep the current package or select one manually above.</span>
              </span>
            </label>
            {suggestions.length ? suggestions.map(({ dieSize, pins, sizeUm }, index) => {
              const key = `${dieSize}-${pins}`;
              return (
                <label key={key} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2">
                  <input
                    type="radio"
                    name="suggested-scl-package"
                    value={key}
                    checked={!bypassSuggestions && packageKey === key}
                    onChange={() => {
                      setBypassSuggestions(false);
                      onSelectPackage(dieSize, pins);
                    }}
                    className="mt-1 accent-gold"
                  />
                  <span>
                    <span className="block font-medium">
                      {dieSize.toLocaleString("en")} × {dieSize.toLocaleString("en")} µm die · {pins} pins
                      {index === 0 && <span className="ml-2 text-gold">Recommended</span>}
                    </span>
                    <span className="text-xs text-muted">
                      QFN · {sizeUm.toLocaleString("en")} × {sizeUm.toLocaleString("en")} µm
                    </span>
                  </span>
                </label>
              );
            }) : <p className="text-red-300">No supported package fits the imported signals and buses.</p>}
          </fieldset>
        )}
      </details>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Enable control signals</legend>
        <div className="flex flex-wrap gap-2">
          {controlOptions.map(({ name }) => (
            <label key={name} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={controls.includes(name)}
                onChange={(event) => setControls(event.target.checked ? [...controls, name] : controls.filter((item) => item !== name))}
                className="accent-gold"
              />
              {name}
            </label>
          ))}
          {rows.filter((row) => row.control && row.clock).map(renderSignalRow)}
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setRows((current) => [...current, { id: nextId, name: "", direction: "input", bus: false, width: "1", control: true }]);
            setNextId(nextId + 1);
          }}>
            Add control signal
          </Button>
        </div>
        <div className="mt-3 space-y-2">
          {rows.filter((row) => row.control && !row.clock).map(renderSignalRow)}
        </div>
      </fieldset>
      <p className="text-sm text-muted">Each clock uses a data pad followed by a clock-buffer pad. Four positions are reserved for the supply rails.</p>
      {rows.filter((row) => !row.control).map(renderSignalRow)}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => {
          setRows((current) => [...current, { id: nextId, name: "", direction: "input", bus: false, width: "1" }]);
          setNextId(nextId + 1);
        }}>
          Add input or output
        </Button>
        <Button type="submit" size="sm">Submit</Button>
      </div>
      {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-sm text-red-300" : "text-sm text-muted"}>{notice.message}</p>}
    </form>
  );
}
