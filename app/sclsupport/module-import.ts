import { controlSignals, validateSignal, type SignalRequest } from "./pin-signals";

export function parseModuleDeclaration(source: string): { name: string; signals: SignalRequest[] } | { error: string } {
  const clean = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, " ");
  const header = /^\s*module\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*;/.exec(clean);
  if (!header) return { error: "Paste an ANSI-style declaration such as module test(input wire clk_pad);" };

  const signals: SignalRequest[] = [];
  let direction: SignalRequest["direction"] | undefined;
  let width = 1;
  let bus = false;

  for (const port of header[2].split(",")) {
    const declaration = /^\s*(input|output)\s+(?:(?:wire|reg|logic|signed|unsigned)\s+)*(\[[^\]]+\]\s*)?([A-Za-z_]\w*)\s*$/.exec(port);
    const continued = /^\s*([A-Za-z_]\w*)\s*$/.exec(port);
    let name: string;
    if (declaration) {
      direction = declaration[1] === "input" ? "input" : "output";
      bus = Boolean(declaration[2]);
      const range = declaration[2]?.match(/^\[\s*(\d+)\s*:\s*0\s*\]\s*$/);
      if (bus && !range) return { error: "Use numeric bus ranges ending at zero, such as [7:0]." };
      width = range ? Number(range[1]) + 1 : 1;
      name = declaration[3];
    } else if (continued && direction) {
      name = continued[1];
    } else {
      return { error: "Each port must be a named input or output. Bidirectional ports are unsupported." };
    }

    name = name.replace(/_pad$/, "");
    const preset = controlSignals.some((control) => control === name.toLowerCase());
    const clock = direction === "input" && !bus && /^(?:clk|clock)(?:_\w+)?$/i.test(name);
    const control = direction === "input" && !bus && (preset || clock || /^(?:rst|reset|en|enable)(?:_\w+)?$/i.test(name));
    if (preset && (direction !== "input" || bus)) return { error: name + " must be a scalar input." };
    if (signals.some((signal) => signal.name === name)) return { error: "Duplicate signal name after removing _pad: " + name };
    const signal = { name, direction, width, firstBit: bus ? 0 : undefined, control, clock };
    const error = preset ? undefined : validateSignal(signal, signals);
    if (error) return { error };
    signals.push(signal);
  }
  return { name: header[1], signals };
}
