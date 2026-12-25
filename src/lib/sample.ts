import { addFile, emptyWorkspace, type Workspace } from "./workspace";
import { guessKind, guessMapping, readRows, readTable, type Result } from "./import";

export const FIRST_FILES = ["google-ads.csv", "leads.csv", "other-ads FINAL (2).csv"];
export const NEXT_FILES = ["ads-week-of-december-21.csv", "leads-december-27.csv"];
/** What to call a file's platform when it has no column for it. */
export const platformFrom = (name: string) => (/google/i.test(name) ? "Google" : /facebook|meta/i.test(name) ? "Facebook" : /nextdoor/i.test(name) ? "Nextdoor" : /bing|microsoft/i.test(name) ? "Microsoft" : "Other");

/** Reads a file without asking anything, with the guessed columns. */
export function readFile(name: string, text: string, zone: string): Result {
  const table = readTable(text), kind = guessKind(table.header);
  return readRows(table, kind, guessMapping(table.header, kind), { platform: platformFrom(name), zone });
}
/** The sample begins on a Sunday evening, a few hours before the first report is due. */
export const sampleWorkspace = (): Workspace => ({ ...emptyWorkspace(), sample: true, clock: "2026-12-20T23:00:00.000Z", business: "Harrow & Pike Roofing" });
export const withFiles = (ws: Workspace, files: [name: string, text: string][]) => files.reduce((state, [name, text]) => addFile(state, readFile(name, text, state.zone), name), ws);
