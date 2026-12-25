"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { toCsv } from "@/lib/csv";
import { clock, midDay, period } from "@/lib/days";
import { FIELDS, guessKind, guessMapping, readRows, readTable, type Kind, type Mapping, type Result } from "@/lib/import";
import { FIRST_FILES, NEXT_FILES, platformFrom } from "@/lib/sample";
import type { Order } from "@/lib/values";
import { cents, list, number, some } from "@/lib/words";
import { addFile, difference, type FileNote, type Workspace } from "@/lib/workspace";
import { sampleFile, useWorkspace } from "./use-workspace";

type File1 = { name: string; text: string };
const LIMIT = 10_000_000;

function save(name: string, text: string) {
  const link = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Reader({ file, ws, onAdd, onClose }: { file: File1; ws: Workspace; onAdd: (r: Result) => void; onClose: () => void }) {
  const table = useMemo(() => readTable(file.text), [file.text]);
  const [kind, setKind] = useState<Kind>(() => guessKind(table.header)), [mapping, setMapping] = useState<Mapping>(() => guessMapping(table.header, guessKind(table.header)));
  const [platform, setPlatform] = useState(() => platformFrom(file.name)), [order, setOrder] = useState<Order>();
  const fields = FIELDS[kind], missing = fields.filter((f) => f.needed && mapping[f.id] < 0);
  const result = useMemo(() => (missing.length ? null : readRows(table, kind, mapping, { platform: platform.trim() || "Other", zone: ws.zone, order })), [table, kind, mapping, platform, order, ws.zone, missing.length]);
  const d = result && difference(ws, result), unused = table.header.filter((h, i) => h && !Object.values(mapping).includes(i)), news = d ? d.added + d.changed : 0;
  const what = kind === "spend" ? "day of spend" : "lead", many = kind === "spend" ? "days of spend" : "leads";

  return <section className="paper reader" aria-labelledby="reader-title">
    <h2 id="reader-title">{file.name}</h2>
    <fieldset className="choice"><legend>What is in this file?</legend>
      {(["spend", "leads"] as const).map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => { setKind(k); setMapping(guessMapping(table.header, k)); }} />{k === "spend" ? "Ad spend" : "Leads"}</label>)}
    </fieldset>

    <div><h3>Which column is which?</h3>
      <div className="mapping">{fields.map((f) => { const at = mapping[f.id]; return <div key={f.id} data-missing={(f.needed && at < 0) || undefined}>
        <label htmlFor={`map-${f.id}`}>{f.label}{!f.needed && <small> optional</small>}</label>
        <select id={`map-${f.id}`} value={at} aria-describedby={`hint-${f.id}`} onChange={(e) => setMapping({ ...mapping, [f.id]: Number(e.target.value) })}>
          <option value={-1}>{f.needed ? "Choose a column" : "Not in this file"}</option>
          {table.header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
        </select>
        <p id={`hint-${f.id}`}>{at > -1 ? <>For example <q>{table.rows.find((r) => r.cells[at])?.cells[at] ?? "nothing"}</q></> : f.hint}</p>
      </div>; })}
        {kind === "spend" && mapping.platform < 0 && <div><label htmlFor="platform">Where these ads ran</label><input id="platform" value={platform} maxLength={40} onChange={(e) => setPlatform(e.target.value)} /><p>This file has no column for it</p></div>}
      </div>
      {unused.length > 0 && <p className="quiet">Not used and not kept: {list(unused)}.</p>}
    </div>

    {!result ? <p role="status" className="warn">Choose a column for {list(missing.map((f) => f.label.toLowerCase()))}. {table.rows.length ? "" : "This file has no lines under its header."}</p> : <>
      {result.unsureDates && <div className="ask"><label htmlFor="order">Dates like {result.kind === "spend" ? table.rows[0]?.cells[mapping.day] : table.rows[0]?.cells[mapping.day]} can be read in two ways</label><select id="order" value={order ?? "month"} onChange={(e) => setOrder(e.target.value as Order)}><option value="month">The month comes first</option><option value="day">The day comes first</option></select></div>}
      <div role="status" className="outcome">
        <p><strong>{some(result.good, "line")} can be used</strong>{result.from && result.to ? `, from ${period(result.from, result.to)}` : ""}. {result.problems.length ? `${some(result.problems.length, "line")} can’t.` : "Nothing is wrong with the others, because there are none."}</p>
        <p>{some(d!.added, what, many)} {d!.added === 1 ? "is" : "are"} new, {number(d!.changed)} changed since the last file, and {number(d!.same)} already there.</p>
      </div>
      {result.problems.length > 0 && <div><h3>Left out</h3>
        <ul className="problems">{result.problems.slice(0, 12).map((p) => <li key={p.line}><span>Line {p.line}</span><strong>{p.why}</strong></li>)}</ul>
        <p className="acts">{result.problems.length > 12 && <span className="quiet">And {some(result.problems.length - 12, "more line")}.</span>}<button type="button" className="link" onClick={() => save(`left out of ${file.name}`, toCsv([["Line", "Reason", ...table.header], ...result.problems.map((p) => [String(p.line), p.why, ...p.cells])]))}>Download these lines with their reasons</button></p>
      </div>}
      {result.good > 0 && <div><h3>How the first lines were read</h3><div className="table" role="region" aria-label="First lines" tabIndex={0}><table>
        {kind === "spend" ? <><thead><tr><th scope="col">Campaign</th><th scope="col">Day</th><th scope="col">Tag</th><th scope="col">Cost</th></tr></thead><tbody>{result.spend.slice(0, 4).map((r) => <tr key={r.key}><th scope="row">{r.platform}: {r.campaign}</th><td>{midDay(r.day)}</td><td>{r.tag}</td><td>{cents(r.cents)}</td></tr>)}</tbody></>
          : <><thead><tr><th scope="col">Lead</th><th scope="col">First contact</th><th scope="col">Tag</th><th scope="col">Status</th><th scope="col">Job value</th></tr></thead><tbody>{result.leads.slice(0, 4).map((r) => <tr key={r.key}><th scope="row">{r.key.startsWith("row-") ? "No number" : r.key}</th><td>{midDay(r.day)}</td><td>{r.tag || "None"}</td><td>{r.status}</td><td>{r.cents ? cents(r.cents) : "–"}</td></tr>)}</tbody></>}
      </table></div></div>}
    </>}
    <p className="acts"><button type="button" className="button" disabled={!news} onClick={() => result && onAdd(result)}>{!result ? "Add this file" : !news ? "Nothing new to add" : d!.added && d!.changed ? `Add ${number(d!.added)} and update ${number(d!.changed)}` : d!.added ? `Add ${some(d!.added, what, many)}` : `Update ${some(d!.changed, what, many)}`}</button><button type="button" className="button plain" onClick={onClose}>{news ? "Don’t add it" : "Close the file"}</button></p>
  </section>;
}

export function FilesPage() {
  const { ws, change, startSample, startEmpty, unsaved } = useWorkspace(), input = useRef<HTMLInputElement>(null), status = useRef<HTMLParagraphElement>(null);
  const [queue, setQueue] = useState<File1[]>([]), [over, setOver] = useState(false), [problem, setProblem] = useState(""), [sure, setSure] = useState(false);
  const [last, setLast] = useState<{ before: Workspace; note: FileNote } | null>(null);
  const own = !ws.sample && (Object.keys(ws.spend).length > 0 || Object.keys(ws.leads).length > 0), added = new Set(ws.files.map((f) => f.name));

  const take = async (files: Iterable<File>) => {
    const good: File1[] = [], bad: string[] = [];
    for (const f of files) {
      const text = f.size > LIMIT ? "" : await f.text();
      if (f.size > LIMIT) bad.push(`${f.name} is larger than 10 MB.`);
      else if (text.startsWith("PK") || /\.(xlsx?|numbers|ods)$/i.test(f.name)) bad.push(`${f.name} is a spreadsheet. Save it as CSV first.`);
      else if (!text.trim() || text.includes("\u0000")) bad.push(`${f.name} has no text that can be read as a table.`);
      else good.push({ name: f.name, text });
    }
    setProblem(bad.join(" ")); setQueue((q) => [...q, ...good]); setLast(null);
  };
  const openSample = async (name: string) => { try { const text = await sampleFile(name); setProblem(""); setLast(null); setQueue([{ name, text }]); } catch { setProblem(`${name} didn’t load. Try once more.`); } };
  const fresh = () => { startEmpty(); setSure(false); setLast(null); setQueue([]); setProblem(""); };

  return <main className="tool">
    <div className="tool-head"><h1>Files</h1><p>{ws.sample ? "These are invented files from Harrow & Pike Roofing, so you can look around. Add their next week, or start with files of your own." : own ? "Add the newest files whenever you like. What is already there is never counted twice." : "Start with one file of ad spend and one list of leads. They stay in this browser."}</p></div>

    {queue[0] ? <Reader key={`${queue[0].name}-${queue.length}`} file={queue[0]} ws={ws} onClose={() => setQueue(queue.slice(1))} onAdd={(result) => { const next = addFile(ws, result, queue[0].name); change(() => next); setLast({ before: ws, note: next.files[0] }); setQueue(queue.slice(1)); requestAnimationFrame(() => status.current?.focus()); }} />
      : <div className="drop" data-over={over || undefined} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files); }}>
        <p>Drop CSV files here</p><button type="button" className="button" onClick={() => input.current?.click()}>Choose files</button>
        <input ref={input} type="file" accept=".csv,.tsv,.txt,text/csv" multiple hidden onChange={(e) => { void take([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>}
    <p role="alert" className="warn">{problem}</p>
    <p role="status" className="done" tabIndex={-1} ref={status} hidden={!last}>{last && <>{last.note.name}: {number(last.note.added)} added, {number(last.note.changed)} updated, {number(last.note.left)} left out. <button type="button" className="link" onClick={() => { change(() => last.before); setLast(null); }}>Undo</button> <Link href="/match">Go to matching</Link></>}</p>
    {unsaved && <p className="warn" role="status">This browser doesn’t let the page keep data. Everything works until you close it.</p>}

    {ws.sample && !queue[0] && <section className="shelf" aria-labelledby="shelf-title"><h2 id="shelf-title">Sample files</h2>
      <ul>{[...FIRST_FILES, ...NEXT_FILES].map((n) => <li key={n}><div><strong>{n}</strong><span>{n.startsWith("other") ? "Kept by hand, with six bad lines" : n === "leads.csv" ? "The office’s lead list" : n.startsWith("google") ? "A clean export" : n.startsWith("ads") ? "One week later" : "One week later, with what has changed"}</span></div><button type="button" className="button plain small" onClick={() => openSample(n)}>{added.has(n) ? "Read again" : "Read it"}<span className="unseen"> {n}</span></button></li>)}</ul></section>}

    {ws.files.length > 0 && !queue[0] && <section className="paper" aria-labelledby="log-title"><h2 id="log-title">What was added</h2>
      <div className="table" role="region" aria-label="Added files" tabIndex={0}><table><thead><tr><th scope="col">File</th><th scope="col">When</th><th scope="col">New</th><th scope="col">Updated</th><th scope="col">Already there</th><th scope="col">Left out</th></tr></thead>
        <tbody>{ws.files.map((f, i) => <tr key={i}><th scope="row">{f.name}</th><td>{clock(f.at, ws.zone).replace(/^\w+, /, "")}</td><td>{number(f.added)}</td><td>{number(f.changed)}</td><td>{number(f.same)}</td><td>{number(f.left)}</td></tr>)}</tbody></table></div></section>}

    {!queue[0] && <p className="acts again">{sure ? <><span role="alert">This deletes your files from this browser.</span><button type="button" className="button" onClick={fresh}>Delete them</button><button type="button" className="button plain" onClick={() => setSure(false)}>Keep them</button></>
      : <>{(ws.sample || own) && <button type="button" className="button plain" onClick={() => (own ? setSure(true) : fresh())}>{ws.sample ? "Start with my own files" : "Delete my files"}</button>}{!own && !ws.sample && <button type="button" className="button plain" onClick={() => void startSample()}>Show the sample instead</button>}</>}</p>}
  </main>;
}
