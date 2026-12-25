"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { contrast } from "@/lib/brand";
import { unknownNumbers, writeNote } from "@/lib/note";
import { list } from "@/lib/words";
import type { Brand } from "@/lib/workspace";
import { Sheets } from "./sheets";
import { useReport } from "./use-report";
import { useWorkspace } from "./use-workspace";

export function ReportPage() {
  const { ws, change } = useWorkspace(), [weeks, setWeeks] = useState(13), report = useReport(weeks), [logoProblem, setLogoProblem] = useState("");
  const wrong = useMemo(() => (ws.note === null ? [] : unknownNumbers(ws.note, report)), [ws.note, report]), left = ws.files.reduce((n, f) => n + f.left, 0);
  const brand = (part: Partial<Brand>) => change((w) => ({ ...w, brand: { ...w.brand, ...part } }));
  const logo = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) return setLogoProblem("Choose a PNG, JPEG, WebP or SVG picture.");
    if (file.size > 500_000) return setLogoProblem("This picture is larger than 500 KB.");
    setLogoProblem("");
    const reader = new FileReader();
    reader.onload = () => brand({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return <main className="tool report-tool">
    <div className="tool-head no-print"><h1>Report</h1><p>Your logo, your color and your own words. Then print it, or save it as a PDF from the same window.</p></div>
    <div className="report-side no-print">
      <p className="acts"><button type="button" className="button" disabled={wrong.length > 0} onClick={() => print()}>Print or save as PDF</button></p>
      <div className="field"><label htmlFor="weeks">Period</label><select id="weeks" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}><option value={4}>Last 4 weeks</option><option value={8}>Last 8 weeks</option><option value={13}>Last 13 weeks</option><option value={26}>Last 26 weeks</option></select></div>
      <div className="field"><label htmlFor="note">Note on page 1</label>
        <textarea id="note" rows={8} maxLength={1200} value={ws.note ?? writeNote(report)} aria-describedby="note-check" aria-invalid={wrong.length > 0} onChange={(e) => change((w) => ({ ...w, note: e.target.value }))} />
        <p id="note-check" role="status" className={wrong.length ? "warn" : "quiet"}>{wrong.length ? `${list([...new Set(wrong.map((w) => w.text))])} ${wrong.length === 1 ? "isn’t" : "aren’t"} in the report. Correct it before you print or send.` : ws.note === null ? "Written from the numbers. Change it as you like." : "Every figure in your note is in the report."}</p>
        {ws.note !== null && <button type="button" className="link" onClick={() => change((w) => ({ ...w, note: null }))}>Write it from the numbers again</button>}</div>
      <details className="field-more"><summary>Name, logo and color</summary>
        <div className="field"><label htmlFor="business">Business</label><input id="business" value={ws.business} maxLength={60} onChange={(e) => change((w) => ({ ...w, business: e.target.value }))} /></div>
        <div className="field"><label htmlFor="by">Prepared by</label><input id="by" value={ws.brand.by} maxLength={60} placeholder="Your agency" onChange={(e) => brand({ by: e.target.value })} /></div>
        <div className="field"><label htmlFor="color">Color</label><input id="color" type="color" value={ws.brand.color} onChange={(e) => brand({ color: e.target.value })} />{contrast(ws.brand.color, "#ffffff") < 4.5 && <p className="quiet">Text uses a darker shade of it, so everyone can read it.</p>}</div>
        <div className="field"><label htmlFor="logo">Logo</label><input id="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => void logo(e.target.files?.[0])} />{logoProblem && <p role="alert" className="warn">{logoProblem}</p>}{ws.brand.logo && <button type="button" className="link" onClick={() => brand({ logo: null })}>Remove the logo</button>}</div>
      </details>
      <p><Link href="/monday">Send it every Monday</Link></p>
    </div>
    <div className="pages"><Sheets head={ws} report={report} left={left} /></div>
  </main>;
}
