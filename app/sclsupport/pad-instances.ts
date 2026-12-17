import type { getDieLayout } from "./die-layout";
import { getPads, pinId, type Pad, type PinPlan } from "./pin-signals";

const edges = ["Bottom", "Right", "Top", "Left"];
export const corners = [
  { edge: "topright", name: "corner_3", cell: "pfrelr", orientation: "R90" },
  { edge: "topleft", name: "corner_4", cell: "pfrelr", orientation: "R180" },
  { edge: "bottomright", name: "corner_2", cell: "pfrelr", orientation: "R0" },
  { edge: "bottomleft", name: "corner_1", cell: "pfrelr", orientation: "R270" },
];

const supplyCells: Record<string, { cell: string; prefix: string }> = {
  VDD: { cell: "pvdi", prefix: "pvdi_VDD_CORE" },
  VSS: { cell: "pv0i", prefix: "pv0i_VSS_CORE" },
  VDDO: { cell: "pvda", prefix: "pvda_VDDO_CORE" },
  VSSO: { cell: "pv0a", prefix: "pv0a_VSSO_CORE" },
};

type PadInstance =
  | { type: "power"; cell: string; name: string }
  | { type: Exclude<Pad["type"], "power">; cell: string; name: string; signal: string; bit?: string };

function getInstance(pad: Pad, supplyCounts: Map<string, number>): PadInstance {
  const { type, label } = pad;
  if (type === "power") {
    const count = (supplyCounts.get(label) ?? 0) + 1;
    supplyCounts.set(label, count);
    const { cell, prefix } = supplyCells[label];
    return { type, cell, name: `${prefix}_${count}` };
  }
  if (type === "clock buffer") {
    return { type, cell: "pc3c01", name: `u_${label}`, signal: label.slice(0, -4) };
  }
  const [, signal = label, bit] = /^(.*)\[(\d+)\]$/.exec(label) ?? [];
  return {
    type,
    cell: type === "output" ? "pc3o05" : "pc3d01",
    name: `u_${signal}_pad${bit ?? ""}`,
    signal,
    bit,
  };
}

export function getPadInstances(layout: ReturnType<typeof getDieLayout>, plan: PinPlan) {
  const pads = getPads(plan);
  const supplyCounts = new Map<string, number>();
  return edges.map((edge) => {
    const side = layout.sides.find(({ name }) => name === edge)!;
    const instances = Array.from({ length: side.pins }, (_, index) => {
      // Innovus default order is left-to-right and bottom-to-top.
      const diagramIndex = side.horizontal ? index : side.pins - 1 - index;
      const id = pinId(edge, diagramIndex);
      const pad = pads[id];
      if (!pad) throw new Error(`No pad assigned to ${id}.`);
      return getInstance(pad, supplyCounts);
    });
    return { ...side, instances };
  });
}
