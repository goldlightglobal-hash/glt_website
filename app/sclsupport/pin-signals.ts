export const controlSignals = ["clk", "rst", "en"] as const;
export const powerRails = ["VDD", "VSS", "VDDO", "VSSO"] as const;

type Direction = "input" | "output";
export type SignalRequest = {
  name: string;
  direction: Direction;
  width: number;
  firstBit?: number;
  splitBus?: boolean;
  control?: boolean;
  clock?: boolean;
};

export type Side = { name: string; pins: number };
export type Location = { edge: string; start: number };
type PadSegment = Location & { offset: number; count: number };
export type PlacedSignal = SignalRequest & { segments: PadSegment[] };
type PowerRail = (typeof powerRails)[number];
export type PowerAssignments = Partial<Record<string, PowerRail>>;
export type PinPlan = { signals: PlacedSignal[]; power: PowerAssignments };
export type Pad = { label: string; type: "input" | "output" | "clock data" | "clock buffer" | "power" };
export type Pads = Partial<Record<string, Pad>>;

export function pinId(edge: string, index: number) {
  return `${edge} ${index + 1}`;
}

export function isClock({ name, clock }: SignalRequest) {
  return clock ?? (name === "clk" || name === "clk_1");
}

export function signalWidth(signal: SignalRequest) {
  return isClock(signal) ? 2 : signal.width;
}

export function padLocations(sides: Side[]) {
  return sides.flatMap(({ name, pins }) => Array.from({ length: pins }, (_, start) => ({ edge: name, start })));
}

export function getPads({ signals, power }: PinPlan): Pads {
  const pads: Pads = {};
  for (const [id, rail] of Object.entries(power)) {
    if (rail) pads[id] = { label: rail, type: "power" };
  }
  for (const signal of signals) {
    const { name, firstBit, direction } = signal;
    for (const segment of signal.segments) {
      for (let index = 0; index < segment.count; index += 1) {
        const id = pinId(segment.edge, segment.start + index);
        if (isClock(signal)) {
          pads[id] = index === 0
            ? { label: name, type: "clock data" }
            : { label: `${name}_buf`, type: "clock buffer" };
        } else {
          pads[id] = { label: firstBit === undefined ? name : `${name}[${firstBit + segment.offset + index}]`, type: direction };
        }
      }
    }
  }
  return pads;
}

function fillPower(sides: Side[], signals: PlacedSignal[], previous: PowerAssignments = {}): PinPlan {
  const occupied = getPads({ signals, power: {} });
  const empty = padLocations(sides).map(({ edge, start }) => pinId(edge, start)).filter((id) => !occupied[id]);
  const power: PowerAssignments = {};
  const counts = new Map(powerRails.map((rail) => [rail, 0]));
  for (const id of empty) {
    const rail = previous[id];
    if (rail) {
      power[id] = rail;
      counts.set(rail, counts.get(rail)! + 1);
    }
  }
  for (const id of empty) {
    if (power[id]) continue;
    const rail = powerRails.reduce((least, candidate) => counts.get(candidate)! < counts.get(least)! ? candidate : least);
    power[id] = rail;
    counts.set(rail, counts.get(rail)! + 1);
  }
  return { signals, power };
}

export function validateSignal(signal: SignalRequest, existing: SignalRequest[]) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(signal.name)) {
    return "Use letters, numbers, or underscores, starting with a letter or underscore.";
  }
  const reserved = [...controlSignals, "clk_buf", "clk_1_buf", ...powerRails];
  if (reserved.some((name) => name.toLowerCase() === signal.name.toLowerCase())) {
    return `${signal.name} is reserved for a control, clock buffer, or supply pad.`;
  }
  if (existing.some(({ name }) => name === signal.name)) return `${signal.name} is already in the signal list.`;
  if (!Number.isSafeInteger(signal.width) || signal.width < 1) return "Enter a positive whole-number bus width.";
  if (signal.firstBit !== undefined && (signal.firstBit < 0 || !Number.isSafeInteger(signal.firstBit) ||
    !Number.isSafeInteger(signal.firstBit + signal.width - 1))) {
    return "Enter a valid first bit index.";
  }
}

export function planPins(sides: Side[], signals: SignalRequest[]): PinPlan | { error: string } {
  const total = sides.reduce((sum, side) => sum + side.pins, 0);
  const needed = signals.reduce((sum, signal) => sum + signalWidth(signal), 0);
  if (needed + powerRails.length > total) {
    return { error: `Signals require ${needed} positions. This package has ${total}; four positions are reserved for supplies.` };
  }

  const ordered = [...signals].sort((a, b) => signalWidth(b) - signalWidth(a) || Number(isClock(b)) - Number(isClock(a)));
  const bins = sides.map(({ name, pins }) => ({
    name, free: pins, blocks: [] as { signal: SignalRequest; offset: number; count: number }[],
  }));
  type Bin = (typeof bins)[number];
  const deadEnds = new Set<string>();

  function pack(index: number): boolean {
    if (index === ordered.length) return true;
    const key = `${index}:${bins.map(({ free }) => free).sort((a, b) => a - b).join(",")}`;
    if (deadEnds.has(key)) return false;
    const signal = ordered[index];
    const count = signalWidth(signal);
    const candidates = [...bins].sort((a, b) => {
      const clockDifference = isClock(signal)
        ? Number(a.blocks.some((block) => isClock(block.signal))) - Number(b.blocks.some((block) => isClock(block.signal)))
        : 0;
      return clockDifference || b.free - a.free;
    });

    function place(parts: { bin: Bin; offset: number; count: number }[]) {
      for (const part of parts) {
        part.bin.free -= part.count;
        part.bin.blocks.push({ signal, offset: part.offset, count: part.count });
      }
      if (pack(index + 1)) return true;
      for (const part of parts) {
        part.bin.blocks.pop();
        part.bin.free += part.count;
      }
      return false;
    }

    const tried = new Set<number>();
    for (const bin of candidates) {
      if (bin.free < count || tried.has(bin.free)) continue;
      tried.add(bin.free);
      if (place([{ bin, offset: 0, count }])) return true;
    }

    if (signal.splitBus && signal.firstBit !== undefined && !isClock(signal) && count > 1) {
      const cuts = Array.from({ length: count - 1 }, (_, i) => i + 1)
        .sort((a, b) => Math.abs(a - count / 2) - Math.abs(b - count / 2));
      const triedPairs = new Set<string>();
      for (const [index, first] of candidates.entries()) {
        for (const second of candidates.slice(index + 1)) {
          if (first.free + second.free < count) continue;
          const pair = `${first.free}:${second.free}`;
          if (triedPairs.has(pair)) continue;
          triedPairs.add(pair);
          for (const cut of cuts) {
            if (cut <= first.free && count - cut <= second.free &&
              place([{ bin: first, offset: 0, count: cut }, { bin: second, offset: cut, count: count - cut }])) {
              return true;
            }
          }
        }
      }
    }

    deadEnds.add(key);
    return false;
  }

  if (!pack(0)) {
    return { error: "The signal groups do not fit on these edges. Allow a bus to split across two edges, shorten it, or select a larger package." };
  }

  const placed = new Map<string, PlacedSignal>();
  for (const { name, free, blocks } of bins) {
    const edgeOrder = [...blocks].sort((a, b) => Number(isClock(b.signal)) - Number(isClock(a.signal)));
    let used = 0;
    edgeOrder.forEach(({ signal, offset, count }, index) => {
      const start = used + Math.floor(((index + 1) * free) / (edgeOrder.length + 1));
      used += count;
      let entry = placed.get(signal.name);
      if (!entry) {
        entry = { ...signal, segments: [] };
        placed.set(signal.name, entry);
      }
      entry.segments.push({ edge: name, start, offset, count });
    });
  }
  return fillPower(sides, [...placed.values()]);
}

type SegmentPlacement = { signal: PlacedSignal; segment: PadSegment };

function allSegments(plan: PinPlan) {
  return plan.signals.flatMap((signal) => signal.segments.map((segment) => ({ signal, segment })));
}

function segmentContains({ edge, start }: Location, segment: PadSegment) {
  return segment.edge === edge && start >= segment.start && start < segment.start + segment.count;
}

function canUseEdge({ signal, segment }: SegmentPlacement, edge: string) {
  return !signal.segments.some((other) => other !== segment && other.edge === edge);
}

function canMoveSegment(sides: Side[], segments: SegmentPlacement[], source: SegmentPlacement, destination: Location) {
  const { edge, start } = destination;
  const { segment } = source;
  const side = sides.find(({ name }) => name === edge);
  if (!side || start < 0 || start + segment.count > side.pins || !canUseEdge(source, edge)) return false;
  if (edge === segment.edge && start === segment.start) return false;

  const overlaps = segments.filter(({ segment: other }) => other !== segment &&
    other.edge === edge && start < other.start + other.count && start + segment.count > other.start);
  if (overlaps.length === 0) return true;
  const [other] = overlaps;
  return overlaps.length === 1 && other.segment.start === start && other.segment.count === segment.count &&
    canUseEdge(other, segment.edge);
}

function segmentLabel({ signal, segment }: SegmentPlacement) {
  if (signal.segments.length < 2) return signal.name;
  const first = signal.firstBit! + segment.offset;
  const range = segment.count === 1 ? first : `${first + segment.count - 1}:${first}`;
  return `${signal.name}[${range}]`;
}

export type PadChoice =
  | { type: "signal"; label: string; signalName: string; offset: number; destination: Location }
  | { type: "power"; label: PowerRail; source: string; destination: string };

export function padChoices(sides: Side[], plan: PinPlan, target: Location): PadChoice[] {
  const segments = allSegments(plan);
  const current = segments.find(({ segment }) => segmentContains(target, segment));
  const destination = current?.segment ?? target;
  const choices: PadChoice[] = segments
    .filter((source) => canMoveSegment(sides, segments, source, destination))
    .map((source) => ({
      type: "signal",
      label: segmentLabel(source),
      signalName: source.signal.name,
      offset: source.segment.offset,
      destination: { edge: destination.edge, start: destination.start },
    }));

  const id = pinId(target.edge, target.start);
  if (plan.power[id]) {
    for (const rail of powerRails) {
      if (rail === plan.power[id]) continue;
      const source = Object.keys(plan.power).find((pin) => plan.power[pin] === rail);
      if (source) choices.push({ type: "power", label: rail, source, destination: id });
    }
  }
  return choices;
}

export function reassignPad(sides: Side[], plan: PinPlan, choice: PadChoice): PinPlan {
  if (choice.type === "power") {
    const first = plan.power[choice.destination];
    const second = plan.power[choice.source];
    if (!first || second !== choice.label) return plan;
    return { ...plan, power: { ...plan.power, [choice.destination]: second, [choice.source]: first } };
  }

  const segments = allSegments(plan);
  const source = segments.find(({ signal, segment }) => signal.name === choice.signalName && segment.offset === choice.offset);
  const { destination } = choice;
  if (!source || !canMoveSegment(sides, segments, source, destination)) return plan;
  const moved = plan.signals.map((signal) => ({
    ...signal,
    segments: signal.segments.map((segment) => {
      if (segment === source.segment) return { ...segment, ...destination };
      if (segment.edge === destination.edge && segment.start === destination.start) {
        return { ...segment, edge: source.segment.edge, start: source.segment.start };
      }
      return segment;
    }),
  }));
  return fillPower(sides, moved, plan.power);
}
