import { Button } from "@/components/ui/button";
import { verilogKeywords } from "./verilog-export";

type ExportFormat = "v" | "io" | "tcl" | "genus" | "sdc";

const ioKeywords = new Set([
  "globals", "version", "io_order", "default", "row_margin", "io_row", "ring_number",
  "margin", "iopad", "top", "bottom", "left", "right", "topleft", "topright",
  "bottomleft", "bottomright", "locals", "inst", "name", "space", "place_status",
  "fixed", "endspace", "gap", "cell", "orientation",
]);

const tclKeywords = new Set(["set", "file", "info", "dirname", "normalize", "join", "script", "expr", "setDesignMode", "init_design", "floorPlan", "loadIoFile", "puts", "dbGet", "foreach", "if", "ne", "list", "concat", "isfile", "mkdir", "error", "llength", "read_libs", "read_hdl", "elaborate", "check_design", "get_db", "set_db", "read_sdc", "syn_generic", "syn_map", "syn_opt", "write_hdl", "write_sdc", "report_timing", "report_area", "report_summary", "set_time_unit", "create_clock", "get_ports", "get_clocks", "set_input_delay", "set_output_delay", "set_load_unit", "set_clock_latency", "set_clock_transition", "set_clock_uncertainty", "set_input_transition", "set_load"]);
const keywords = { v: verilogKeywords, io: ioKeywords, tcl: tclKeywords };
const downloadLabels = { v: "Download Verilog", io: "Download .io", tcl: "Download Tcl", genus: "Download Genus Tcl", sdc: "Download SDC" };

const tokenPatterns = {
  v: /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\r\n])*"|\\\S+|\x60[A-Za-z_]\w*|\d[\d_]*'[sS]?[bBoOdDhH][\da-fA-FxXzZ?_]+|\d[\d_]*(?:\.\d[\d_]*)?|[A-Za-z_][\w$]*|[()[\]{}:;.,=]/g,
  io: /#[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|[+-]?(?:\d+\.\d*|\.\d+|\d+)|[A-Za-z_]\w*|[()=]/g,
  tcl: /#[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|\$[A-Za-z_]\w*|-[A-Za-z]\w*|\/[^\s{}\[\]\\]+|\d+(?:\.\d+)?|[A-Za-z_]\w*|[{}\[\]\\]/g,
};

function tokenColor(token: string, format: Exclude<ExportFormat, "genus" | "sdc">) {
  if (token.startsWith("#") || token.startsWith("//") || token.startsWith("/*")) return "text-slate-400";
  if (token.startsWith('"') || (format === "tcl" && token.startsWith("/"))) return "text-emerald-300";
  if (format === "tcl" && (token.startsWith("$") || /^-[A-Za-z]/.test(token))) return "text-violet-300";
  if (keywords[format].has(token) || token.charCodeAt(0) === 96) {
    return "font-semibold text-cyan-300";
  }
  if (/^[+-]?(?:\d|\.\d)/.test(token) || (format === "io" && /^R\d+$/.test(token))) return "text-amber-300";
  if (/^[()[\]{}:;.,=]$/.test(token)) return "text-slate-300";
  return undefined;
}

export function highlightedCode(source: string, format: ExportFormat) {
  const language = format === "genus" || format === "sdc" ? "tcl" : format;
  const parts = [];
  let cursor = 0;
  for (const match of source.matchAll(tokenPatterns[language])) {
    const token = match[0];
    const start = match.index!;
    const color = tokenColor(token, language);
    if (!color) continue;
    if (start > cursor) parts.push(source.slice(cursor, start));
    parts.push(<span key={start} className={color}>{token}</span>);
    cursor = start + token.length;
  }
  parts.push(source.slice(cursor));
  return parts;
}

export function ExportPreview({
  filename,
  format,
  source,
  onDownload,
  downloadDisabled = false,
}: {
  filename: string;
  format: ExportFormat;
  source: string;
  onDownload: () => void;
  downloadDisabled?: boolean;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="break-all font-mono text-xs text-muted">{filename}</span>
        <Button type="button" size="sm" variant="outline" onClick={onDownload} disabled={downloadDisabled}>
          {downloadLabels[format]}
        </Button>
      </div>
      <pre
        className="mt-3 max-h-[36rem] overflow-auto rounded-lg border border-border bg-slate-950 p-4 text-sm leading-6 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        tabIndex={0}
        aria-label={filename}
      ><code>{highlightedCode(source, format)}</code></pre>
    </>
  );
}
