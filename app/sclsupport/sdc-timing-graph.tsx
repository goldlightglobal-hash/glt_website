import { useRef, useState } from "react";

type ClockView = { name: string; port: string; period?: number };
type TimingRow = { label: string; detail: string; values: number[]; color: string };

type TimingGraphProps = {
  clocks: ClockView[];
  inputClock?: string;
  outputClock?: string;
  inputPorts: string[];
  outputPorts: string[];
  inputMin?: number;
  inputMax?: number;
  outputMin?: number;
  outputMax?: number;
};

const ns = new Intl.NumberFormat("en", { maximumSignificantDigits: 8 });

function time(value: number) {
  return `${ns.format(value)} ns`;
}

function timingRows(
  { inputClock, outputClock, inputPorts, outputPorts, inputMin, inputMax, outputMin, outputMax }: TimingGraphProps,
  clockName: string,
  period: number,
) {
  const rows: TimingRow[] = [];
  if (clockName === inputClock && inputPorts.length && (inputMin !== undefined || inputMax !== undefined)) {
    const detail = [
      inputMin === undefined ? "" : `${time(inputMin)} earliest`,
      inputMax === undefined ? "" : `${time(inputMax)} latest`,
    ].filter(Boolean).join(" · ");
    rows.push({
      label: "Input arrival",
      detail,
      values: [inputMin, inputMax].filter((value): value is number => value !== undefined),
      color: "#5eead4",
    });
  }
  if (clockName === outputClock && outputPorts.length) {
    if (outputMax !== undefined && Number.isFinite(period - outputMax)) {
      rows.push({
        label: "Output setup",
        detail: `${time(outputMax)} max · deadline ${time(period - outputMax)}`,
        values: [period - outputMax, period],
        color: "#fdba74",
      });
    }
    if (outputMin !== undefined) {
      rows.push({
        label: "Output hold",
        detail: `${time(outputMin)} min · limit ${time(-outputMin)}`,
        values: [-outputMin, 0],
        color: "#f9a8d4",
      });
    }
  }
  return rows;
}

function TimingPlot({ port, period, rows }: { port: string; period: number; rows: TimingRow[] }) {
  const width = 900;
  const left = 286;
  const right = 868;
  const height = 164 + rows.length * 78;
  const times = [0, period, ...rows.flatMap(({ values }) => values)];
  const scale = Math.max(...times.map(Math.abs));
  const scaled = times.map((value) => value / scale);
  const min = Math.min(...scaled);
  const max = Math.max(...scaled);
  const span = max - min;
  const x = (value: number) => left + 24 + ((value / scale - min) / span) * (right - left - 48);
  const zero = x(0);
  const falling = x(period / 2);
  const rising = x(period);

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-slate-950">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full min-w-[36rem] font-sans"
        role="img"
        aria-label={`Timing for ${port}, period ${time(period)}. ${rows.map(({ label, detail }) => `${label}: ${detail}.`).join(" ")}`}
      >
        <line x1={left} y1={48} x2={right} y2={48} stroke="#475569" />
        {[0, period].map((value) => (
          <g key={value}>
            <line x1={x(value)} y1={48} x2={x(value)} y2={height - 20} stroke="#64748b" strokeDasharray="4 5" />
            <text
              x={x(value) - 5}
              y={value === 0 ? 36 : 20}
              textAnchor="end"
              fill="#e2e8f0"
              fontSize={14}
            >
              {value === 0 ? "Hold capture" : "Setup capture"} · {time(value)}
            </text>
          </g>
        ))}
        <text x={24} y={90} fill="#f8fafc" fontSize={19} fontWeight={600}>Clock</text>
        <text x={24} y={116} fill="#cbd5e1" fontSize={14}>{time(period)} period</text>
        <path
          d={`M ${left} 115 H ${zero} V 75 H ${falling} V 115 H ${rising} V 75 H ${right}`}
          fill="none" stroke="#93c5fd" strokeWidth={2.5}
        />

        {rows.map(({ label, detail, values, color }, index) => {
          const y = 169 + index * 78;
          const start = x(Math.min(...values));
          const end = x(Math.max(...values));
          return (
            <g key={label}>
              <line x1={24} y1={y - 28} x2={right} y2={y - 28} stroke="#1e293b" />
              <text x={24} y={y} fill="#f8fafc" fontSize={17} fontWeight={600}>{label}</text>
              <text x={24} y={y + 22} fill={color} fontSize={13}>{detail}</text>
              {start !== end && <rect x={start} y={y - 10} width={end - start} height={20} rx={3} fill={color} fillOpacity={0.36} />}
              {values.map((value, tick) => (
                <line key={tick} x1={x(value)} y1={y - 15} x2={x(value)} y2={y + 15} stroke={color} strokeWidth={2} />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function SdcTimingGraph(props: TimingGraphProps) {
  const [selected, setSelected] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const current = props.clocks.find(({ name }) => name === selected)
    ?? props.clocks.find(({ name }) => name === (props.inputClock ?? props.outputClock))
    ?? props.clocks[0];
  if (!current) return null;

  const period = current.period;
  const valid = period !== undefined && Number.isFinite(period) && period > 0;
  const rows = valid ? timingRows(props, current.name, period) : [];
  const activePorts = [
    { label: "Input pads", ports: current.name === props.inputClock ? props.inputPorts : [] },
    { label: "Output pads", ports: current.name === props.outputClock ? props.outputPorts : [] },
  ].filter(({ ports }) => ports.length > 0);

  const clockPicker = props.clocks.length > 1 && (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      Graph clock
      <select
        className="max-w-full rounded-md border border-border bg-background px-2 py-1"
        value={current.name}
        onChange={(event) => setSelected(event.target.value)}
      >
        {props.clocks.map(({ name, port }) => <option key={name} value={name}>{port}</option>)}
      </select>
    </label>
  );
  const plot = valid ? (
    <>
      <TimingPlot port={current.port} period={period} rows={rows} />
      <p className="mt-3 text-xs text-muted">
        Ideal rising-edge reference for {current.port}. The deadline markers use the entered delays before clock latency and uncertainty adjustments.
      </p>
      {activePorts.map(({ label, ports }) => (
        <p key={label} className="mt-1 break-words text-xs text-muted">
          {label} <span className="font-mono text-foreground">{ports.join(", ")}</span>
        </p>
      ))}
    </>
  ) : <p className="text-sm text-muted">Enter a positive period to draw the timing graph.</p>;

  return (
    <section className="rounded-lg border border-border p-3" aria-label="SDC timing graph">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Timing graph</h4>
        <div className="flex flex-wrap items-center gap-3">
          {clockPicker}
          <button
            ref={expandButton}
            type="button"
            className="rounded border border-border px-2 py-1 text-sm hover:border-gold focus-visible:outline-gold"
            onClick={() => dialog.current?.showModal()}
          >
            Expand timing graph
          </button>
        </div>
      </div>
      {plot}
      <dialog
        ref={dialog}
        aria-label="Expanded SDC timing graph"
        onClose={() => expandButton.current?.focus()}
        className="m-auto max-h-[94dvh] w-[96vw] max-w-[100rem] overflow-auto rounded-xl border border-border bg-background p-4 text-foreground backdrop:bg-slate-950/85 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-lg font-semibold">Timing graph</h4>
          <div className="flex flex-wrap items-center gap-3">
            {clockPicker}
            <button type="button" className="rounded border border-border px-3 py-2 text-sm hover:border-gold" onClick={() => dialog.current?.close()}>
              Close expanded view
            </button>
          </div>
        </div>
        {plot}
      </dialog>
    </section>
  );
}
