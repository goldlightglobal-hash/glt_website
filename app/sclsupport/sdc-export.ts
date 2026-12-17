import { isClock, type SignalRequest } from "./pin-signals";

type SdcSettings = {
  periods: Record<string, number | undefined>;
  inputClock?: string;
  outputClock?: string;
  inputMin?: number;
  inputMax?: number;
  outputMin?: number;
  outputMax?: number;
  outputLoad?: number;
};

export function makeSdc(signals: SignalRequest[], ports: ReadonlyMap<string, string>, settings: SdcSettings) {
  const assignedClocks = signals.filter(isClock);
  const usedNames = new Set(assignedClocks.map(({ name }) => name));
  const clocks = assignedClocks.flatMap(({ name }, index) => {
    const period = settings.periods[name];
    if (period === undefined || !Number.isFinite(period) || period <= 0) return [];
    let virtual = `virtual_${name}`;
    while (usedNames.has(virtual)) virtual += "_";
    usedNames.add(virtual);
    return [{ name, period, virtual, prefix: `CLK${index + 1}`, port: ports.get(name)! }];
  });
  const portNames = (direction: "input" | "output") => signals
    .filter((signal) => signal.direction === direction && !isClock(signal))
    .flatMap(({ name, firstBit, width }) => {
      const port = ports.get(name)!;
      return firstBit === undefined ? [port] : Array.from({ length: width }, (_, bit) => `${port}[${firstBit + bit}]`);
    });
  const inputs = portNames("input");
  const outputs = portNames("output");
  const lines = [
    "# SCL180 SDC constraints",
    "",
    "# Parameters (ns and pF)",
    "set_time_unit -nanoseconds 1.0",
    "set_load_unit -picofarads 1.0",
    "set SKEW_FRACTION 0.025",
    "set MIN_SLEW_FRACTION 0.125",
    "set MAX_SLEW_FRACTION 0.20",
    "set EARLY_LATENCY_MIN 0.75",
    "set EARLY_LATENCY_MAX 1.00",
    "set LATE_LATENCY_MIN 0.75",
    "set LATE_LATENCY_MAX 1.25",
    "set INPUT_SLEW_MIN 1.0",
    "set INPUT_SLEW_MAX 2.5",
  ];
  for (const [key, value] of Object.entries({
    INPUT_DELAY_MIN: settings.inputMin, INPUT_DELAY_MAX: settings.inputMax,
    OUTPUT_DELAY_MIN: settings.outputMin, OUTPUT_DELAY_MAX: settings.outputMax,
    OUTPUT_LOAD: settings.outputLoad,
  })) {
    if (value !== undefined && Number.isFinite(value)) lines.push(`set ${key} ${value}`);
  }
  for (const { name, period, virtual, prefix } of clocks) {
    lines.push("", `set ${prefix}_NAME {${name}}`, `set ${prefix}_PERIOD ${period}`, `set ${prefix}_VIRTUAL {${virtual}}`);
  }
  lines.push("", "# Clock constraints");
  if (!clocks.length) lines.push("# No clock with a valid period is assigned.");
  for (const { prefix, port } of clocks) {
    lines.push(`create_clock -name $${prefix}_NAME -period $${prefix}_PERIOD -waveform [list 0 [expr {$${prefix}_PERIOD / 2.0}]] [get_ports {${port}}]`);
  }

  if (clocks.length) {
    lines.push("", "# Virtual clocks for external I/O timing");
    for (const { prefix } of clocks) lines.push(`create_clock -name $${prefix}_VIRTUAL -period $${prefix}_PERIOD`);

    lines.push("", "# Clock source latency");
    for (const { prefix } of clocks) {
      for (const arrival of ["early", "late"]) {
        for (const bound of ["min", "max"]) {
          lines.push(`set_clock_latency -source -${arrival} -${bound} $${arrival.toUpperCase()}_LATENCY_${bound.toUpperCase()} [get_clocks $${prefix}_NAME]`);
        }
      }
    }

    lines.push("", "# Clock transitions and uncertainty");
    for (const { prefix } of clocks) {
      const clock = `[get_clocks $${prefix}_NAME]`;
      for (const edge of ["rise", "fall"]) {
        for (const bound of ["min", "max"]) {
          lines.push(`set_clock_transition -${edge} -${bound} [expr {$${prefix}_PERIOD * $${bound.toUpperCase()}_SLEW_FRACTION}] ${clock}`);
        }
      }
      for (const mode of ["setup", "hold"]) {
        lines.push(`set_clock_uncertainty -${mode} [expr {$${prefix}_PERIOD * $SKEW_FRACTION}] ${clock}`);
      }
    }
  }

  lines.push("", "# Input and output pad constraints");
  for (const [direction, names, reference, min, max] of [
    ["input", inputs, settings.inputClock, settings.inputMin, settings.inputMax],
    ["output", outputs, settings.outputClock, settings.outputMin, settings.outputMax],
  ] as const) {
    if (!names.length) continue;
    const list = `[get_ports {${names.join(" ")}}]`;
    const group = direction.toUpperCase();
    lines.push(`set ${group}_PADS ${list}`);
    if (direction === "input") {
      lines.push("set_input_transition -min $INPUT_SLEW_MIN $INPUT_PADS", "set_input_transition -max $INPUT_SLEW_MAX $INPUT_PADS");
    }
    const referenceEntry = clocks.find(({ name }) => name === reference);
    if (referenceEntry) {
      const clock = `[get_clocks $${referenceEntry.prefix}_VIRTUAL]`;
      if (min !== undefined && Number.isFinite(min)) lines.push(`set_${direction}_delay -clock ${clock} -min $${group}_DELAY_MIN $${group}_PADS`);
      if (max !== undefined && Number.isFinite(max)) lines.push(`set_${direction}_delay -clock ${clock} -max $${group}_DELAY_MAX $${group}_PADS`);
    }
  }

  lines.push("", "# Output loads");
  if (outputs.length && settings.outputLoad !== undefined && Number.isFinite(settings.outputLoad) && settings.outputLoad >= 0) {
    lines.push("set_load $OUTPUT_LOAD $OUTPUT_PADS");
  }

  lines.push("", "# Timing exceptions: enable only for verified asynchronous paths.");
  if (clocks.length > 1) {
    const [first, second] = clocks;
    lines.push(`# set_clock_groups -asynchronous -group [get_clocks [list $${first.prefix}_NAME $${first.prefix}_VIRTUAL]] -group [get_clocks [list $${second.prefix}_NAME $${second.prefix}_VIRTUAL]]`);
  }
  lines.push(
    "",
    "# Optional path groups",
    "# group_path -name I2R -from [all_inputs] -to [all_registers]",
    "# group_path -name R2O -from [all_registers] -to [all_outputs]",
    "# group_path -name R2R -from [all_registers] -to [all_registers]",
    "# group_path -name I2O -from [all_inputs] -to [all_outputs]",
    "",
  );
  return lines.join("\n");
}
