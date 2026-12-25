"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { FIRST_FILES, sampleWorkspace, withFiles } from "@/lib/sample";
import { emptyWorkspace, type Workspace } from "@/lib/workspace";

/** One record in the browser's own database. The connection stays open, so a change is written at once, even if the page is closed a moment later. localStorage would be full after a few thousand leads. */
let connection: Promise<IDBDatabase> | null = null;
const open = () => (connection ??= new Promise<IDBDatabase>((done, fail) => {
  const ask = indexedDB.open("two-nails", 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore("kept");
  ask.onsuccess = () => done(ask.result);
  ask.onerror = () => { connection = null; fail(ask.error); };
}));
async function keep(ws: Workspace) {
  const db = await open();
  await new Promise<void>((done, fail) => { const t = db.transaction("kept", "readwrite"); t.objectStore("kept").put(ws, "workspace"); t.commit(); t.oncomplete = () => done(); t.onerror = () => fail(t.error); });
}
async function kept(): Promise<Workspace | null> {
  const db = await open();
  const ws = await new Promise<unknown>((done, fail) => { const r = db.transaction("kept").objectStore("kept").get("workspace"); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  // An older or damaged record would break every page. Starting again is better.
  return ws && typeof ws === "object" && (ws as Workspace).version === 1 ? { ...emptyWorkspace(), ...(ws as Workspace) } : null;
}
export async function sampleFile(name: string): Promise<string> {
  const answer = await fetch(`/samples/${encodeURIComponent(name)}`);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  return answer.text();
}

// The state lives outside React: a change starts from the newest state, and it is written in the same moment, before the screen shows it.
let current: Workspace | null = null, unsaved = false;
const listeners = new Set<() => void>();
const listen = (on: () => void) => { listeners.add(on); return () => { listeners.delete(on); }; };
const tell = () => { for (const on of listeners) on(); };
function put(next: Workspace) {
  current = next;
  tell();
  const settle = (failed: boolean) => { if (failed !== unsaved) { unsaved = failed; tell(); } };
  keep(next).then(() => settle(false), () => settle(true));
}
const change = (next: (ws: Workspace) => Workspace) => { if (current) put(next(current)); };
const startEmpty = () => put(emptyWorkspace());
const loadSample = async () => put(withFiles(sampleWorkspace(), await Promise.all(FIRST_FILES.map(async (n): Promise<[string, string]> => [n, await sampleFile(n)]))));

type Tool = { ws: Workspace; change: typeof change; startSample: () => Promise<void>; startEmpty: () => void; unsaved: boolean };
const Context = createContext<Tool | null>(null);
export const useWorkspace = () => use(Context)!;

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const ws = useSyncExternalStore(listen, () => current, () => null), lost = useSyncExternalStore(listen, () => unsaved, () => false), [failed, setFailed] = useState(false);
  const startSample = useCallback(() => loadSample().then(() => setFailed(false), () => setFailed(true)), []);
  useEffect(() => {
    // Private windows may refuse the database. The tool still works there, until the window is closed.
    if (!current) kept().catch(() => null).then((found) => { if (found) { current = found; tell(); } else void startSample(); });
  }, [startSample]);
  const tool = useMemo(() => ws && { ws, change, startSample, startEmpty, unsaved: lost }, [ws, startSample, lost]);

  if (failed) return <main className="tool"><h1>The sample didn’t load</h1><p>Check your connection, then try once more.</p><p className="acts"><button type="button" className="button" onClick={startSample}>Try again</button><button type="button" className="button plain" onClick={() => { setFailed(false); startEmpty(); }}>Start with my own files</button></p></main>;
  if (!tool) return <main className="tool" aria-busy="true"><p role="status" className="loading">Adding up the numbers</p></main>;
  return <Context value={tool}>{children}</Context>;
}
