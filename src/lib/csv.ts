/** One line of a file, with the line number that a spreadsheet shows. */
export type Line = { line: number; cells: string[] };
export type Table = { header: string[]; rows: Line[]; separator: string; skipped: number };

const SEPARATORS = [",", ";", "\t", "|"];

function split(text: string, separator: string): Line[] {
  const lines: Line[] = [];
  let cells: string[] = [], cell = "", quoted = false, line = 1, start = 1;
  const endCell = () => { cells.push(cell.trim()); cell = ""; };
  const endLine = () => {
    endCell();
    if (cells.some(Boolean)) lines.push({ line: start, cells });
    cells = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === separator) endCell();
    else if (c === "\n") { endLine(); start = line; }
    else if (c !== "\r") cell += c;
  }
  if (cell || cells.length) endLine();
  return lines;
}

/**
 * Reads CSV as programs really write it: with commas, semicolons or tabs, with quotes, with a title above the header.
 * `score` says how many of a line's cells look like column names, so the header is found even when it isn't the first line.
 */
export function parseCsv(text: string, score: (cells: string[]) => number): Table {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const separator = SEPARATORS.map((s) => ({ s, width: Math.max(0, ...split(clean.slice(0, 4000), s).slice(0, 12).map((l) => l.cells.length)) }))
    .sort((a, b) => b.width - a.width)[0].s;
  const lines = split(clean, separator);
  let head = 0;
  lines.slice(0, 10).forEach((l, i) => { if (score(l.cells) > score(lines[head].cells)) head = i; });
  return { header: lines[head]?.cells ?? [], rows: lines.slice(head + 1), separator, skipped: head };
}

/** For the file of rows that were left out. A cell that starts like a formula gets a quote mark, or a spreadsheet would run it. */
export function toCsv(rows: string[][]): string {
  const safe = (v: string) => (/^[=+@\t]|^-[^\d.]/.test(v) ? `'${v}` : v);
  return rows.map((r) => r.map((v) => (/[",\n]/.test(safe(v)) ? `"${safe(v).replaceAll('"', '""')}"` : safe(v))).join(",")).join("\r\n") + "\r\n";
}
