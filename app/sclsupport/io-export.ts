import { ioInset, padDepth, padWidth, type getDieLayout } from "./die-layout";
import { corners, getPadInstances } from "./pad-instances";
import type { PinPlan } from "./pin-signals";

export function makeIoFile(dieSize: number, layout: ReturnType<typeof getDieLayout>, plan: PinPlan) {
  const sides = getPadInstances(layout, plan);
  const pinCount = sides.reduce((total, side) => total + side.pins, 0);
  const lines = [
    `# SCL180 - ${dieSize} x ${dieSize} um full chip, ${pinCount} pad positions`,
    "# Placement dimensions are in micrometres.",
    `# I/O macros: ${padWidth} um along the edge x ${padDepth} um inward.`,
    `# Innovus floorplan: ${dieSize - 2 * ioInset} x ${dieSize - 2 * ioInset} um, starting at the outer I/O boundary.`,
    "(globals",
    "  version = 3",
    "  io_order = default",
    ")",
    "",
    "(row_margin",
    ...sides.map(({ name }) => `  (${name.toLowerCase()} (io_row ring_number = 1 margin = 0))`),
    ")",
    "",
    "(iopad",
  ];

  for (const { name, pins, gap, span, instances } of sides) {
    if (pins === 0) continue;
    const space = gap.toFixed(6);
    // Close the full span after rounding the repeated gap to six decimals.
    const endspace = (span - pins * padWidth - pins * Number(space)).toFixed(6);
    lines.push(`  (${name.toLowerCase()}`, `    (locals ring_number = 1 space = ${space})`);
    for (const instance of instances) {
      lines.push(`    (inst name = "${instance.name}" space = ${space} place_status = fixed)`);
    }
    lines.push(`    (endspace gap = ${endspace})`, "  )");
  }

  for (const { edge, name, cell, orientation } of corners) {
    lines.push(
      `  (${edge}`,
      `    (inst name = "${name}" cell = ${cell} place_status = fixed orientation = ${orientation})`,
      "  )",
    );
  }
  return [...lines, ")", ""].join("\n");
}
