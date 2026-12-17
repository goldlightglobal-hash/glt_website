import type { getDieLayout } from "./die-layout";
import { corners, getPadInstances } from "./pad-instances";
import { isClock, type PinPlan, type SignalRequest } from "./pin-signals";

// The planner permits names that are also Verilog keywords.
export const verilogKeywords = new Set(`
  always and assign automatic begin buf bufif0 bufif1 case casex casez cell
  cmos config deassign default defparam design disable edge else end endcase
  endconfig endfunction endgenerate endmodule endprimitive endspecify endtable
  endtask event for force forever fork function generate genvar highz0 highz1
  if ifnone incdir include initial inout input instance integer join large
  liblist library localparam macromodule medium module nand negedge nmos nor
  noshowcancelled not notif0 notif1 or output parameter pmos posedge primitive
  pull0 pull1 pulldown pullup pulsestyle_onevent pulsestyle_ondetect rcmos real
  realtime reg release repeat rnmos rpmos rtran rtranif0 rtranif1 scalared
  showcancelled signed small specify specparam strong0 strong1 supply0 supply1
  table task time tran tranif0 tranif1 tri tri0 tri1 triand trior trireg
  unsigned use uwire vectored wait wand weak0 weak1 while wire wor xnor xor
`.trim().split(/\s+/));

function identifier(name: string) {
  return verilogKeywords.has(name) ? "\\" + name + " " : name;
}

function busRange({ firstBit, width }: SignalRequest) {
  return firstBit === undefined ? "" : `[${firstBit + width - 1}:${firstBit}] `;
}

export function getVerilogInterface(layout: ReturnType<typeof getDieLayout>, plan: PinPlan) {
  const instances = getPadInstances(layout, plan).flatMap((side) => side.instances);
  const signals = [...plan.signals].sort((a, b) => a.direction === b.direction ? 0 : a.direction === "input" ? -1 : 1);
  const used = new Set([...corners, ...instances].map(({ name }) => name));

  function uniqueName(preferred: string) {
    let name = preferred;
    while (used.has(name)) name += "_";
    used.add(name);
    return name;
  }

  const coreNets = new Map(signals.map(({ name }) => [name, uniqueName(name)]));
  const ports = new Map(signals.map(({ name }) => [name, uniqueName(`${name}_pad`)]));
  const rawClocks = new Map(signals.filter(isClock).map(({ name }) => [name, uniqueName(`raw_${name}`)]));
  return { instances, signals, ports, coreNets, rawClocks, uniqueName };
}

export function makeVerilogNetlist(dieSize: number, layout: ReturnType<typeof getDieLayout>, plan: PinPlan, topModule = "scl180_chip", coreModule = topModule.replace(/_chip$/, "")) {
  const { instances, signals, ports, coreNets, rawClocks, uniqueName } = getVerilogInterface(layout, plan);
  const lines = [
    `// SCL180 - ${dieSize} x ${dieSize} um die, ${instances.length} pad positions.`,
    "// Pad instance names match the .io export for this assignment.",
    `// Provide a ${coreModule} module with the same named signal ports.`,
    "// Connect supply pads using your SCL library's power connectivity flow.",
    "",
    ...(signals.length ? [
      `module ${topModule} (`,
      signals.map((signal) =>
        `    ${signal.direction} wire ${busRange(signal)}${identifier(ports.get(signal.name)!)}`).join(",\n"),
      ");",
    ] : [`module ${topModule};`]),
    "",
  ];

  for (const signal of signals) {
    const port = ports.get(signal.name)!;
    if (port !== `${signal.name}_pad`) lines.push(`    // Port ${port} corresponds to signal ${signal.name} at the core.`);
    lines.push(`    wire ${busRange(signal)}${identifier(coreNets.get(signal.name)!)};`);
  }
  for (const wire of rawClocks.values()) lines.push(`    wire ${wire};`);
  if (signals.length) lines.push("");

  for (const instance of instances) {
    const { cell, name, type } = instance;
    let connections = "";
    if (type !== "power") {
      const { signal, bit } = instance;
      const bitSelect = bit === undefined ? "" : `[${bit}]`;
      const port = identifier(ports.get(signal)!) + bitSelect;
      const coreNet = identifier(coreNets.get(signal)!) + bitSelect;
      if (type === "clock buffer") connections = `.CCLK(${rawClocks.get(signal)}), .CP(${coreNet})`;
      else if (type === "output") connections = `.I(${coreNet}), .PAD(${port})`;
      else {
        const destination = type === "clock data" ? rawClocks.get(signal) : coreNet;
        connections = `.PAD(${port}), .CIN(${destination})`;
      }
    }
    lines.push(`    ${cell} ${name} (${connections});`);
  }

  lines.push("", "    // Physical corner cells.", ...corners.map(({ cell, name }) => `    ${cell} ${name} ();`));
  if (signals.length) {
    lines.push(
      "",
      `    ${coreModule} ${uniqueName("u_core")} (`,
      signals.map(({ name }) => `        .${identifier(name)}(${identifier(coreNets.get(name)!)})`).join(",\n"),
      "    );",
    );
  }
  return [...lines, "", "endmodule", ""].join("\n");
}
