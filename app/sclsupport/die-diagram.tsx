import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { X } from "lucide-react";
import { getPads, padChoices, pinId, reassignPad, type Location, type PinPlan } from "./pin-signals";
import { coreInset, getDieLayout, innerIoInset, ioInset, padDepth, padWidth, powerBand, sealGap, sealWidth } from "./die-layout";

const colors = {
  seal: "#4da996",
  clearance: "#26354b",
  io: "#493c33",
  corner: "#b87b37",
  pad: "#f9c873",
  buffer: "#c2a6fa",
  power: "#78cbc0",
  vdd: "#f283a5",
  vss: "#a398f6",
  core: "#29456b",
};

const layers = [
  { inset: 0, fill: colors.seal },
  { inset: sealWidth, fill: colors.clearance },
  { inset: ioInset, fill: colors.io },
  { inset: innerIoInset, fill: colors.clearance },
  { inset: innerIoInset + powerBand, fill: colors.vdd },
  { inset: innerIoInset + 2 * powerBand, fill: colors.clearance },
  { inset: innerIoInset + 3 * powerBand, fill: colors.vss },
  { inset: innerIoInset + 4 * powerBand, fill: colors.clearance },
  { inset: coreInset, fill: colors.core },
];

const controlPadColors = new Map([
  ["clk", "#f7b9d5"],
  ["rst", "#addcff"],
  ["en", "#b5e8b3"],
]);

const legend = [
  ["Seal ring", colors.seal],
  ["Corner pad", colors.corner],
  ["I/O / clock data pad", colors.pad],
  ...controlPadColors,
  ["Clock buffer", colors.buffer],
  ["Supply pad", colors.power],
  ["VDD ring", colors.vdd],
  ["VSS ring", colors.vss],
  ["Core", colors.core],
];

export function DieDiagram({
  width,
  height,
  layout,
  plan,
  onReassign,
}: {
  width: number;
  height: number;
  layout: ReturnType<typeof getDieLayout>;
  plan?: PinPlan;
  onReassign: (plan: PinPlan) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [magnifier, setMagnifier] = useState(false);
  const [focus, setFocus] = useState({ x: 0.5, y: 0.08 });
  const [selectedPad, setSelectedPad] = useState<{
    location: Location;
    left: number;
    offset: number;
    above: boolean;
  }>();
  const [assignmentStatus, setAssignmentStatus] = useState("");
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const activePadRef = useRef<SVGRectElement>(null);
  const pads = useMemo(() => plan ? getPads(plan) : {}, [plan]);
  const choices = useMemo(() => plan && selectedPad ? padChoices(layout.sides, plan, selectedPad.location) : [],
    [layout.sides, plan, selectedPad]);
  const selectedId = selectedPad ? pinId(selectedPad.location.edge, selectedPad.location.start) : undefined;

  useEffect(() => {
    if (!selectedPad) return;
    const popup = popupRef.current;
    (popup?.querySelector<HTMLSelectElement>("select:not(:disabled)") ??
      popup?.querySelector<HTMLButtonElement>("button"))?.focus();

    function dismiss(event: globalThis.PointerEvent) {
      if (event.target instanceof Node && !popup?.contains(event.target)) setSelectedPad(undefined);
    }

    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [selectedPad]);
  useEffect(() => {
    function onFullscreenChange() {
      if (document.fullscreenElement === frameRef.current) return;
      setExpanded(false);
      setSelectedPad(undefined);
      expandButtonRef.current?.focus();
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, [expanded]);

  const id = useId();
  const drawingId = `${id}-die`;
  const clipId = `${id}-lens`;
  const helpId = `${id}-help`;
  const margin = Math.max(width, height) * 0.12;
  const fontSize = margin / 3;
  const tick = margin * 0.08;
  const line = -margin * 0.3;

  const dimensions = (w: number, h: number) => `${w.toLocaleString("en")} × ${h.toLocaleString("en")} µm`;
  const edgeDimensions = [
    { label: "Seal ring", size: sealWidth, fill: colors.seal },
    { label: "Seal ring to I/O", size: sealGap, fill: colors.clearance },
    { label: "I/O pad depth", size: padDepth, fill: colors.pad },
    { label: "I/O to VDD", size: powerBand, fill: colors.clearance },
    { label: "VDD ring", size: powerBand, fill: colors.vdd },
    { label: "VDD to VSS", size: powerBand, fill: colors.clearance },
    { label: "VSS ring", size: powerBand, fill: colors.vss },
    { label: "VSS to core", size: powerBand, fill: colors.clearance },
  ];

  const right = layout.sides.find(({ name }) => name === "Right");
  const rightPads = right ? Array.from({ length: right.pins }, (_, index) => ({
    y: innerIoInset + right.gap + index * (padWidth + right.gap) + padWidth / 2,
    type: pads[pinId("Right", index)]?.type,
  })) : [];
  const padRowY = height * 0.42;
  const byDistanceToPadRow = (a: { y: number }, b: { y: number }) =>
    Math.abs(a.y - padRowY) - Math.abs(b.y - padRowY);
  const dataPad = rightPads
    .filter(({ type }) => type === "clock data" || type === "input" || type === "output")
    .sort(byDistanceToPadRow)[0];
  const padRow = dataPad ?? [...rightPads].sort(byDistanceToPadRow)[0];
  const padGap = right && right.pins > 1 ? {
    x: width - ioInset - padDepth / 4,
    y: innerIoInset + (Math.floor((right.pins - 1) / 2) + 1) * (padWidth + right.gap) + right.gap / 2,
    size: right.gap,
  } : undefined;
  const callouts = [
    { label: "Corner pads", value: dimensions(padDepth, padDepth), x: width - ioInset - padDepth / 2, y: ioInset + padDepth / 2, row: 0.12, color: colors.corner },
    { label: "Seal ring", value: `${sealWidth} µm`, x: width - sealWidth / 2, y: height * 0.22, row: 0.22, color: colors.seal },
    { label: "Seal-to-I/O gap", value: `${sealGap} µm`, x: width - sealWidth - sealGap / 2, y: height * 0.32, row: 0.32, color: "#7d9fca" },
    ...(padRow ? [{
      label: dataPad ? "Data pad" : "I/O pad",
      value: dimensions(padWidth, padDepth),
      x: width - ioInset - padDepth / 2,
      y: padRow.y,
      row: 0.42,
      color: colors.pad,
    }] : []),
    ...(padGap ? [{
      label: "Pad-to-pad gap",
      value: `${padGap.size.toLocaleString("en", { maximumFractionDigits: 2 })} µm`,
      x: padGap.x,
      y: padGap.y,
      row: 0.47,
      color: colors.pad,
    }] : []),
    ...edgeDimensions.slice(3).map(({ label, size, fill }, index, bands) => {
      const row = 0.52 + index * 0.10;
      const firstAnchorY = height * 0.52;
      // Keep leader endpoints on the straight right-hand bands, above the lower corner.
      const lastAnchorY = Math.min(height * 0.92, height - coreInset - powerBand);
      const anchorY = firstAnchorY + (lastAnchorY - firstAnchorY) * index / (bands.length - 1);
      const gap = fill === colors.clearance;
      return {
        label: gap ? `${label} gap` : label,
        value: `${size} µm`,
        x: width - innerIoInset - (index + 0.5) * powerBand,
        y: anchorY,
        row,
        color: gap ? "#7d9fca" : fill,
      };
    }),
  ];

  const zoom = 3;
  const radius = margin * 0.7;
  const lensX = focus.x * width;
  const lensY = focus.y * height;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));

  function moveLens(event: PointerEvent<SVGSVGElement>) {
    if (!magnifier) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    setFocus({ x: clamp(point.x / width), y: clamp(point.y / height) });
  }

  function moveLensWithKeys(event: KeyboardEvent<SVGSVGElement>) {
    if (!magnifier) return;
    const offset = {
      ArrowLeft: [-0.03, 0],
      ArrowRight: [0.03, 0],
      ArrowUp: [0, -0.03],
      ArrowDown: [0, 0.03],
    }[event.key];
    if (!offset) return;
    event.preventDefault();
    setFocus(({ x, y }) => ({ x: clamp(x + offset[0]), y: clamp(y + offset[1]) }));
  }


  function selectPad(location: Location, element: SVGRectElement) {
    if (!plan || !frameRef.current) return;
    const frame = frameRef.current.getBoundingClientRect();
    const pad = element.getBoundingClientRect();
    const popupWidth = Math.min(240, frame.width);
    const above = (pad.top + pad.bottom) / 2 > (frame.top + frame.bottom) / 2;
    activePadRef.current = element;
    setSelectedPad({
      location,
      left: Math.max(0, Math.min((pad.left + pad.right) / 2 - frame.left - popupWidth / 2, frame.width - popupWidth)),
      offset: above ? frame.bottom - pad.top + 6 : pad.bottom - frame.top + 6,
      above,
    });
  }

  function closePadPicker() {
    setSelectedPad(undefined);
    activePadRef.current?.focus();
  }

  function chooseSignal(index: string) {
    const choice = index === "" ? undefined : choices[Number(index)];
    if (!choice || !plan) return;
    const next = reassignPad(layout.sides, plan, choice);
    if (next !== plan) {
      onReassign(next);
      const destination = choice.type === "signal" ? pinId(choice.destination.edge, choice.destination.start) : choice.destination;
      setAssignmentStatus(`${choice.label} assigned to ${destination}.`);
    }
    closePadPicker();
  }

  function expandChip() {
    const frame = frameRef.current;
    if (expanded || !frame) return;
    setSelectedPad(undefined);
    if (frame.requestFullscreen) {
      try {
        void frame.requestFullscreen().then(() => setExpanded(true), () => setExpanded(true));
        return;
      } catch {
        // Fullscreen can be unavailable in embedded browsers.
      }
    }
    setExpanded(true);
  }

  function closeExpandedChip() {
    setSelectedPad(undefined);
    if (document.fullscreenElement === frameRef.current) void document.exitFullscreen();
    setExpanded(false);
    expandButtonRef.current?.focus();
  }

  function handleExpandedKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!expanded) return;
    if (event.key === "Escape" && !selectedPad) {
      event.preventDefault();
      closeExpandedChip();
    }
    if (event.key !== "Tab") return;
    const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), select:not(:disabled), [tabindex="0"]',
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <figure className="min-w-0">
      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={magnifier}
            onChange={(event) => setMagnifier(event.target.checked)}
            className="accent-gold"
            aria-describedby={magnifier ? helpId : undefined}
          />
          Magnifier ({zoom}×)
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={showLabels}
            onChange={(event) => setShowLabels(event.target.checked)}
            className="accent-gold"
          />
          Structure labels
        </label>
        {showLabels && (
          <button
            ref={expandButtonRef}
            type="button"
            className="rounded border border-border px-2 py-1 text-xs hover:border-gold focus-visible:outline-gold"
            onClick={expandChip}
          >
            Expand chip view
          </button>
        )}
        {magnifier && <p id={helpId} className="text-xs text-muted">Point, tap, or focus the diagram and use the arrow keys.</p>}
      </div>
      {plan && <p className="mt-2 text-xs text-muted">Select a pad to choose its signal. Clock pairs and bus segments move together.</p>}
      <div
        ref={frameRef}
        role={expanded ? "dialog" : undefined}
        aria-modal={expanded || undefined}
        aria-label={expanded ? "Expanded chip view" : undefined}
        onKeyDown={handleExpandedKeys}
        className={expanded ? "fixed inset-0 z-[100] bg-background text-foreground" : "relative"}
      >
        {expanded && (
          <button
            ref={closeButtonRef}
            type="button"
            className="absolute right-4 top-3 z-30 flex items-center gap-2 rounded border border-border bg-card px-3 py-2 text-sm hover:border-gold focus-visible:outline-gold"
            onClick={closeExpandedChip}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Close expanded view
          </button>
        )}
        <div
          className={expanded ? "absolute inset-x-0 bottom-0 top-12 overflow-hidden" : "overflow-x-auto"}
          onScroll={() => setSelectedPad(undefined)}
        >
          <svg
            viewBox={[-margin, -margin, width + (showLabels ? 5.5 : 2) * margin, height + 2 * margin].join(" ")}
            className={expanded
              ? "mx-auto block h-full w-full focus-visible:outline-2 focus-visible:outline-gold"
              : `mx-auto block max-h-[36rem] w-full min-w-[34rem] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-gold${showLabels ? " cursor-zoom-in" : ""}`}
            onClick={(event) => {
              if (showLabels && !expanded && event.target instanceof Element && !event.target.closest('[aria-haspopup="listbox"]')) {
                expandChip();
              }
            }}
            tabIndex={magnifier ? 0 : undefined}
            aria-describedby={magnifier ? helpId : undefined}
            onPointerDown={magnifier ? moveLens : undefined}
            onPointerMove={magnifier ? moveLens : undefined}
            onKeyDown={magnifier ? moveLensWithKeys : undefined}
            role={plan ? "group" : "img"}
            aria-label={`Top view of a ${width} by ${height} micrometre die with seal ring, corner cells, I/O region, VDD and VSS rings, and a ${layout.coreWidth} by ${layout.coreHeight} micrometre core. ${layout.fits ? "" : "I/O placement exceeds capacity."}`}
          >
            <g fill="none" stroke="currentColor" strokeWidth={fontSize * 0.06} className="text-muted">
              <path d={`M 0 ${line} H ${width} M 0 ${line - tick} v ${2 * tick} M ${width} ${line - tick} v ${2 * tick}`} />
              <path d={`M ${line} 0 V ${height} M ${line - tick} 0 h ${2 * tick} M ${line - tick} ${height} h ${2 * tick}`} />
            </g>
            <g fill="currentColor" className="text-foreground" fontSize={fontSize} textAnchor="middle">
              <text x={width / 2} y={line - 2 * tick}>{width.toLocaleString("en")} µm</text>
              <text transform={`translate(${line - 2 * tick}, ${height / 2}) rotate(-90)`}>
                {height.toLocaleString("en")} µm
              </text>
            </g>

            <g id={drawingId}>
              {layers.map(({ inset, fill }) => (
                <rect key={inset} x={inset} y={inset} width={width - 2 * inset} height={height - 2 * inset} fill={fill} />
              ))}

              {[ioInset, width - innerIoInset].flatMap((x) =>
                [ioInset, height - innerIoInset].map((y) => (
                  <rect key={`${x}-${y}`} x={x} y={y} width={padDepth} height={padDepth} fill={colors.corner} />
                ))
              )}

              {layout.sides.flatMap(({ name, pins, gap, horizontal, first }) => {
                const across = first ? ioInset : (horizontal ? height : width) - innerIoInset;
                return Array.from({ length: pins }, (_, index) => {
                  const along = innerIoInset + gap + index * (padWidth + gap);
                  const id = pinId(name, index);
                  const pad = pads[id];
                  const x = horizontal ? along : across;
                  const y = horizontal ? across : along;
                  const hitSlop = Math.min(25, gap * 0.35);
                  const labelX = x + (horizontal ? padWidth : padDepth) / 2;
                  const labelY = y + (horizontal ? padDepth : padWidth) / 2;
                  const labelSize = Math.min(fontSize, 46, 0.54 * (padWidth + gap));
                  return (
                    <g key={id}>
                      <rect
                        x={x}
                        y={y}
                        width={horizontal ? padWidth : padDepth}
                        height={horizontal ? padDepth : padWidth}
                        fill={controlPadColors.get(pad?.label ?? "") ?? (pad?.type === "power" ? colors.power : pad?.type === "clock buffer" ? colors.buffer : colors.pad)}
                      >
                        <title>{pad ? `${id} · ${pad.label} (${pad.type})` : id}</title>
                      </rect>
                      {pad && (
                        <text
                          x={labelX}
                          y={labelY}
                          transform={horizontal ? `rotate(-90 ${labelX} ${labelY})` : undefined}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={labelSize}
                          fontWeight={650}
                          fill="#142c46"
                          stroke="#f4f7ff"
                          strokeWidth={labelSize * 0.13}
                          paintOrder="stroke fill"
                          textLength={pad.label.length * labelSize * 0.65 > padDepth - 12 ? padDepth - 12 : undefined}
                          lengthAdjust="spacingAndGlyphs"
                          pointerEvents="none"
                        >
                          {pad.label}
                        </text>
                      )}
                      {plan && (
                        <rect
                          x={horizontal ? x - hitSlop : x}
                          y={horizontal ? y : y - hitSlop}
                          width={horizontal ? padWidth + 2 * hitSlop : padDepth}
                          height={horizontal ? padDepth : padWidth + 2 * hitSlop}
                          fill="transparent"
                          strokeWidth={Math.max(3, fontSize * 0.07)}
                          className="cursor-pointer stroke-transparent outline-none hover:stroke-gold focus-visible:stroke-gold aria-expanded:stroke-gold"
                          role="button"
                          tabIndex={0}
                          aria-label={`${id}, ${pad?.label ?? "unassigned"}. Choose a signal.`}
                          aria-haspopup="listbox"
                          aria-expanded={selectedId === id}
                          onClick={(event) => selectPad({ edge: name, start: index }, event.currentTarget)}
                          onKeyDown={(event) => {
                            if (event.key !== "Enter" && event.key !== " ") return;
                            event.preventDefault();
                            selectPad({ edge: name, start: index }, event.currentTarget);
                          }}
                        />
                      )}
                    </g>
                  );
                });
              })}

              <text
                x={width / 2}
                y={height / 2}
                fill="white"
                fontSize={Math.min(fontSize, layout.coreWidth / 15, layout.coreHeight / 6)}
                textAnchor="middle"
              >
                <tspan x={width / 2} dy="-0.4em">Core</tspan>
                <tspan x={width / 2} dy="1.4em">{dimensions(layout.coreWidth, layout.coreHeight)}</tspan>
              </text>
            </g>
            {showLabels && (
              <g pointerEvents="none" fontSize={fontSize * 0.83}>
                {padGap && (
                  <g stroke={colors.pad} strokeWidth={fontSize * 0.045}>
                    <line x1={padGap.x} y1={padGap.y - padGap.size / 2} x2={padGap.x} y2={padGap.y + padGap.size / 2} />
                    {[-1, 1].map((side) => {
                      const y = padGap.y + side * padGap.size / 2;
                      return <line key={side} x1={padGap.x - fontSize * 0.12} y1={y} x2={padGap.x + fontSize * 0.12} y2={y} />;
                    })}
                  </g>
                )}
                {callouts.map(({ label, value, x, y, row, color }) => {
                  const labelY = height * row;
                  return (
                    <g key={label}>
                      <path
                        d={`M ${x} ${y} L ${width + margin * 0.3} ${labelY} H ${width + margin * 0.48}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={fontSize * 0.045}
                        opacity={0.85}
                      />
                      <circle cx={x} cy={y} r={fontSize * 0.1} fill={color} stroke="#fff" strokeWidth={fontSize * 0.02} />
                      <text x={width + margin * 0.55} y={labelY} dominantBaseline="middle" fill="currentColor" className="text-foreground">
                        {label} · <tspan fontWeight={650}>{value}</tspan>
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
            {magnifier && (
              <g aria-hidden="true" pointerEvents="none">
                <clipPath id={clipId}>
                  <circle cx={lensX} cy={lensY} r={radius} />
                </clipPath>
                <g clipPath={`url(#${clipId})`}>
                  <circle cx={lensX} cy={lensY} r={radius} fill="var(--card)" />
                  <use
                    href={`#${drawingId}`}
                    transform={`translate(${lensX} ${lensY}) scale(${zoom}) translate(${-lensX} ${-lensY})`}
                  />
                </g>
                <circle cx={lensX} cy={lensY} r={radius} fill="none" stroke="#101b2b" strokeWidth={fontSize * 0.15} />
                <circle cx={lensX} cy={lensY} r={radius} fill="none" stroke="currentColor" strokeWidth={fontSize * 0.05} className="text-gold" />
              </g>
            )}
          </svg>
        </div>
        {selectedPad && selectedId && (
          <div
            ref={popupRef}
            className="absolute z-20 w-[240px] max-w-full rounded-lg border border-gold/50 bg-card p-3 shadow-xl"
            style={selectedPad.above
              ? { left: selectedPad.left, bottom: selectedPad.offset }
              : { left: selectedPad.left, top: selectedPad.offset }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.stopPropagation();
              closePadPicker();
            }}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-sm font-semibold">{selectedId} · {pads[selectedId]?.label}</span>
              <button
                type="button"
                className="shrink-0 rounded p-1 text-muted hover:text-foreground focus-visible:outline-gold"
                aria-label="Close pad dropdown"
                onClick={closePadPicker}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {choices.length > 0 ? (
              <select
                className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-gold"
                aria-label={`Signal for ${selectedId}`}
                value=""
                onChange={(event) => chooseSignal(event.target.value)}
              >
                <option value="">Choose signal</option>
                {choices.map((choice, index) => (
                  <option key={choice.label} value={String(index)}>{choice.label}</option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-muted">No compatible signals for this pad.</p>
            )}
          </div>
        )}
      </div>
      <p role="status" className="sr-only">{assignmentStatus}</p>
      <figcaption>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-muted">
          {legend.map(([label, color]) => (
            <li key={label} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />
              {label}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
