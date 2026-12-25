import type { Kind, Lead, Result, Spend } from "./import";

export type Try = { at: string; sent: boolean; why?: string };
/** One weekly report. `week` is the Monday of the week it is about. */
export type Run = { week: string; due: string; tries: Try[]; email?: { subject: string; html: string; text: string } };
export type FileNote = { name: string; kind: Kind; at: string; added: number; changed: number; same: number; left: number };
export type Brand = { by: string; color: string; logo: string | null };

/** Everything the app knows. It is kept in the visitor's own browser. */
export type Workspace = {
  version: 1;
  sample: boolean;
  /** The sample has a clock of its own, so it can skip ahead. For your own files it is null: the real time counts. */
  clock: string | null;
  business: string;
  zone: string;
  recipient: string;
  brand: Brand;
  spend: Record<string, Spend>;
  leads: Record<string, Lead>;
  /** Tags that a person has matched by hand: the lead's tag, then the campaign's. */
  matches: Record<string, string>;
  files: FileNote[];
  /** The note on page one. Null means: write it from the numbers. */
  note: string | null;
  runs: Run[];
  mailDown: boolean;
};

export const emptyWorkspace = (): Workspace => ({
  version: 1, sample: false, clock: null, business: "Your business", zone: "America/New_York", recipient: "owner@example.com",
  brand: { by: "", color: "#1b4fb8", logo: null }, spend: {}, leads: {}, matches: {}, files: [], note: null, runs: [], mailDown: false,
});
export const now = (ws: Workspace) => new Date(ws.clock ?? Date.now());

export type Difference = { added: number; changed: number; same: number };
type Rows = Record<string, Spend | Lead>;
const equal = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/** What a file would do, before it does it. */
export function difference(ws: Workspace, result: Result): Difference {
  const known = ws[result.kind] as Rows, d = { added: 0, changed: 0, same: 0 };
  for (const row of result[result.kind]) d[!known[row.key] ? "added" : equal(known[row.key], row) ? "same" : "changed"]++;
  return d;
}

/** Adds a file. A row that is already there is replaced, never counted twice, so the same file can come again. */
export function addFile(ws: Workspace, result: Result, name: string): Workspace {
  const d = difference(ws, result), rows = Object.fromEntries((result[result.kind] as (Spend | Lead)[]).map((r) => [r.key, r]));
  const note: FileNote = { name, kind: result.kind, at: now(ws).toISOString(), ...d, left: result.problems.length };
  return { ...ws, [result.kind]: { ...ws[result.kind], ...rows }, files: [note, ...ws.files] };
}
