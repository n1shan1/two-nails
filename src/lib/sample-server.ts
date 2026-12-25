import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildReport, span } from "./report";
import { FIRST_FILES, sampleWorkspace, withFiles } from "./sample";

/** The sample's numbers for the first page. They are worked out when the site is built, by the same code that runs in the browser. */
export const sampleText = (name: string) => readFileSync(join(process.cwd(), "public/samples", name), "utf8");
export function sampleReport() {
  const ws = withFiles(sampleWorkspace(), FIRST_FILES.map((n) => [n, sampleText(n)])), today = "2026-12-20";
  return { ws, report: buildReport(ws, { ...span(ws, today), today }) };
}
