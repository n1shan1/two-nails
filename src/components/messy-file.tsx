"use client";

import { useState } from "react";
import { readFile } from "@/lib/sample";
import { some } from "@/lib/words";

const NAME = "other-ads FINAL (2).csv";
const SHOWN = [1, 2, 3, 0, 10, 11, 12, 0, 32, 33, 0, 60, 61, 0, 99, 0, 122, 0];

/** The real reader at work on the real sample file, not a recording. */
export function MessyFile({ text, children }: { text: string; children: React.ReactNode }) {
  const [reads, setReads] = useState(0);
  const lines = text.trim().split("\r\n"), result = reads ? readFile(NAME, text, "America/New_York") : null, why = new Map(result?.problems.map((p) => [p.line, p.why]));
  return <div className="messy" data-read={reads > 0 || undefined}>
    <div className="lead">{children}
    <div className="messy-act">
      <button type="button" className="button" onClick={() => setReads(reads + 1)}>{reads ? "Read it again" : "Read this file"}</button>
      <p role="status">{!result ? "Semicolons, columns with other names, a date that doesn’t exist, and a total at the end." : reads === 1
        ? <>{some(result.good, "line")} counted. {some(result.problems.length, "line")} left out, each with its reason.</>
        : <>Nothing was added. All {some(result.spend.length, "day")} of spend are already there, so the same file can’t count twice.</>}</p>
    </div></div>
    <div className="messy-file">
      <p className="messy-name">{NAME}</p>
      <ol>{[...SHOWN, lines.length].map((n, i) => n ? <li key={n} data-bad={why.has(n) || undefined} style={{ "--i": i } as React.CSSProperties}><span className="line">{n}</span><code>{lines[n - 1]}</code>{why.has(n) && <span className="why">{why.get(n)}</span>}</li> : <li key={`gap-${i}`} className="gap" aria-hidden="true" />)}</ol>
    </div>
  </div>;
}
