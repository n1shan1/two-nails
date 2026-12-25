import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIRST_FILES, NEXT_FILES, sampleWorkspace, withFiles } from "@/lib/sample";

export const sampleText = (name: string) => readFileSync(join(import.meta.dirname, "../public/samples", name), "utf8");
export const load = (names: string[]): [string, string][] => names.map((n) => [n, sampleText(n)]);
export const loaded = () => withFiles(sampleWorkspace(), load(FIRST_FILES));
export const oneWeekLater = (ws = loaded()) => withFiles(ws, load(NEXT_FILES));
