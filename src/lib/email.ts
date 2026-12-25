import { readable } from "./brand";
import { period } from "./days";
import { writeNote } from "./note";
import { fullName, type Report } from "./report";
import { cents, DASH, money, number, some } from "./words";
import type { Workspace } from "./workspace";

const safe = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** Mail programs understand tables and inline styles, and little else. */
export function buildEmail(ws: Pick<Workspace, "business" | "brand" | "note">, report: Report): { subject: string; html: string; text: string } {
  const color = readable(ws.brand.color), week = report.week, note = ws.note ?? writeNote(report);
  const subject = `${ws.business}: ${some(week.leads, "lead")} and ${some(week.jobs, "job")} from the week of ${period(week.from, week.to)}`;
  const intro = `Last week you spent ${money(week.spend)} on ads. ${week.leads ? `It brought ${some(week.leads, "lead")}, and ${week.jobs ? `${some(week.jobs, "job")} so far` : "no job yet"}.` : "No lead could be matched to it."}`;
  const rows = report.campaigns.map((c) => [fullName(c), money(c.spend), number(c.leads), number(c.jobs), cents(c.perLead), money(c.perJob)]);
  const head = ["Campaign", "Spent", "Leads", "Jobs", "For a lead", "For a job"];
  const td = (v: string, i: number, tag = "td") => `<${tag} style="padding:9px ${i ? "0 9px 12px" : "0"};border-bottom:1px solid #d9d9d4;font-size:14px;line-height:1.35;text-align:${i ? "right" : "left"};vertical-align:top;${tag === "th" ? "font-weight:700;color:#4a4a46" : i === 5 ? "font-weight:700" : ""}">${v === DASH ? `<span aria-label="none">${DASH}</span>` : safe(v)}</${tag}>`;
  const left = `${money(report.unmatched.spend)} of the spend and ${some(report.unmatched.leads, "lead")} could not be matched, and they are not in the table.`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${safe(subject)}</title></head>
<body style="margin:0;background:#ecece6;font-family:Arial,Helvetica,sans-serif;color:#1d1d1b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff"><tr><td style="height:6px;background:${color}"></td></tr>
<tr><td style="padding:26px 24px 30px">
<p style="margin:0 0 4px;font-size:14px;color:#4a4a46">${safe(ws.business)}, ${safe(period(week.from, week.to))}</p>
<h1 style="margin:0 0 14px;font-size:23px;line-height:1.3;color:${color}">${safe(intro)}</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:1.55">${safe(note)}</p>
<h2 style="margin:0 0 4px;font-size:16px">All campaigns, ${safe(period(report.from, report.to))}</h2>
<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><thead><tr>${head.map((h, i) => td(h, i, "th")).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => td(v, i)).join("")}</tr>`).join("")}</tbody></table>
<p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#4a4a46">${safe(left)}</p>
${ws.brand.by ? `<p style="margin:22px 0 0;font-size:14px;color:#4a4a46">Prepared by ${safe(ws.brand.by)}</p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  const text = [intro, "", note, "", ...report.campaigns.map((c) => `${fullName(c)}: spent ${money(c.spend)}, ${some(c.leads, "lead")}, ${some(c.jobs, "job")}, ${cents(c.perLead)} for a lead, ${money(c.perJob)} for a job`), "", left].join("\n");
  return { subject, html, text };
}
