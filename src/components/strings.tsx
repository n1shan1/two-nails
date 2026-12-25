"use client";

import { useEffect, useRef, useState } from "react";
import { fullName, type Thread } from "@/lib/report";
import { cents, money, some } from "@/lib/words";

/** A campaign that stands lower by cost per job than by cost per lead is drawn in red. */
const falls = (t: Thread) => t.right !== null && t.right > t.left;
const story = (t: Thread) => `${fullName(t)}. One lead cost ${cents(t.perLead)}. ${t.perJob === null ? "No lead has become a job yet, so its string has no second nail." : `One job cost ${money(t.perJob)}, and there ${t.jobs === 1 ? "was" : "were"} ${some(t.jobs, "job")}.`}`;

/** The finished picture as lines. It stands in the page without JavaScript, and it is what gets printed. */
export function Lines({ threads }: { threads: Thread[] }) {
  const y = (i: number) => ((i + 0.5) / threads.length) * 100;
  return <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {threads.map((t) => <path key={t.tag} data-falls={falls(t) || undefined} data-loose={t.right === null || undefined} d={t.right === null ? `M0 ${y(t.left)}C9 ${y(t.left)} 13 ${y(t.left) + 3} 14 ${Math.min(99, y(t.left) + 9)}` : `M0 ${y(t.left)}L100 ${y(t.right)}`} />)}
  </svg>;
}

/** Costs on both sides, and whatever connects them in the middle. */
export function Sides({ threads, children, picked, onPick }: { threads: Thread[]; children: React.ReactNode; picked?: string | null; onPick?: (tag: string) => void }) {
  const right = [...threads.filter((t) => t.right !== null).sort((a, b) => a.right! - b.right!), ...threads.filter((t) => t.right === null)];
  const title = (t: Thread) => { const name = fullName(t), cut = name.indexOf(": "); return <span className="side-name">{cut > 0 && <span className="side-where">{name.slice(0, cut + 2)}</span>}{name.slice(cut > 0 ? cut + 2 : 0)}</span>; };
  const label = (t: Thread) => <>{title(t)}<span className="side-cost">{cents(t.perLead)}</span></>;
  return <div className="sides" style={{ "--rows": threads.length } as React.CSSProperties}>
    <p className="sides-title">Cost per lead</p><p className="sides-title right">Cost per job</p>
    <ol className="side">{threads.map((t) => <li key={t.tag} data-off={(picked && picked !== t.tag) || undefined}>{onPick ? <button type="button" aria-pressed={picked === t.tag} onClick={() => onPick(t.tag)}>{label(t)}</button> : label(t)}</li>)}</ol>
    <div className="between">{children}</div>
    <ol className="side right">{right.map((t) => <li key={t.tag} data-off={(picked && picked !== t.tag) || undefined}><span className="side-cost">{t.perJob === null ? "No job yet" : money(t.perJob)}</span>{title(t)}</li>)}</ol>
  </div>;
}

const out = (t: number) => 1 - (1 - t) ** 4, clamp = (t: number) => Math.max(0, Math.min(1, t));
const PULL = 240, LIFT = 170, RING = 620, REEL = 300, GAP = 150;
type Point = { x: number; y: number };
type Dust = Point & { vx: number; vy: number; age: number; life: number; size: number; red: boolean };
type Line = { thread: Thread; a: Point; b: Point; mark: HTMLCanvasElement | null; start: number; marked: number; lift: number };

/** Chalk is thousands of grains: dense along the string, thin beside it. */
function chalk(width: number, height: number, scale: number, a: Point, b: Point, red: boolean, seed: number) {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.width = width * scale; canvas.height = height * scale;
  c.scale(scale, scale);
  let s = seed * 7919 + 13;
  const random = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296), bell = () => random() + random() + random() - 1.5;
  const length = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / length, ny = (b.x - a.x) / length;
  c.fillStyle = red ? "#b3220f" : "#1746ab";
  const grains = (count: number, wide: number, size: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      const along = random(), off = bell() * wide;
      // The string touches the board unevenly, so the mark breaks up in places.
      const touch = 0.72 + 0.28 * Math.sin(along * length * 0.045 + seed) * Math.sin(along * length * 0.017 + seed * 3);
      if (random() > touch) continue;
      c.globalAlpha = alpha * (0.45 + random() * 0.55);
      const r = size * (0.5 + random() * 0.7);
      c.fillRect(a.x + (b.x - a.x) * along + nx * off - r / 2, a.y + (b.y - a.y) * along + ny * off - r / 2, r, r);
    }
  };
  grains(length * 9, 1.7, 1.7, 0.95);
  grains(length * 3, 6, 1.1, 0.34);
  return canvas;
}

export function Strings({ threads, caption }: { threads: Thread[]; caption: string }) {
  const frame = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), snap = useRef<(tag: string) => void>(() => {}), light = useRef<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null), [drawn, setDrawn] = useState(false);
  const shown = threads.find((t) => t.tag === picked);

  useEffect(() => {
    const box = frame.current!, view = canvas.current!, c = view.getContext("2d");
    if (!c) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const count = threads.length, scale = Math.min(2, devicePixelRatio || 1);
    let width = 0, height = 0, id = 0, last = 0, seen = false, lines: Line[] = [], dust: Dust[] = [], hold: { line: Line; at: Point } | null = null;
    const nail = (p: Point) => {
      const g = c.createRadialGradient(p.x - 1.6, p.y - 1.8, 0.4, p.x, p.y, 5.4);
      g.addColorStop(0, "#fbfcfd"); g.addColorStop(0.45, "#aab1b8"); g.addColorStop(1, "#5c636b");
      c.fillStyle = "rgb(60 34 12 / .38)"; c.beginPath(); c.arc(p.x + 1.6, p.y + 2.4, 5.6, 0, 7); c.fill();
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 5.2, 0, 7); c.fill();
    };
    const cord = (path: () => void) => {
      c.lineCap = "round";
      c.strokeStyle = "rgb(60 34 12 / .3)"; c.lineWidth = 2.6; c.save(); c.translate(1.5, 3); c.beginPath(); path(); c.stroke(); c.restore();
      c.strokeStyle = "#f7f4ec"; c.lineWidth = 2.2; c.beginPath(); path(); c.stroke();
      c.strokeStyle = "rgb(27 79 184 / .5)"; c.lineWidth = 2.2; c.setLineDash([1.5, 4]); c.beginPath(); path(); c.stroke(); c.setLineDash([]);
    };
    const puff = (l: Line, strength: number) => {
      const n = Math.round(Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) * 0.22 * strength);
      for (let i = 0; i < n; i++) { const t = Math.random(); dust.push({ x: l.a.x + (l.b.x - l.a.x) * t, y: l.a.y + (l.b.y - l.a.y) * t, vx: (Math.random() - 0.5) * 0.05, vy: (Math.random() - 0.6) * 0.075, age: 0, life: 380 + Math.random() * 520, size: 0.8 + Math.random() * 1.6, red: falls(l.thread) }); }
    };

    function draw(now: number) {
      const step = Math.min(34, now - last); last = now;
      let busy = Boolean(hold);
      c!.setTransform(scale, 0, 0, scale, 0, 0); c!.clearRect(0, 0, width, height);
      for (const l of lines) if (l.mark && l.marked) {
        const off = light.current && light.current !== l.thread.tag;
        c!.globalAlpha = off ? 0.24 : 1; c!.drawImage(l.mark, 0, 0, width, height); c!.globalAlpha = 1;
      }
      for (const l of lines) {
        const t = now - l.start, { a, b } = l;
        if (l.thread.right === null) {
          // No job: the string hangs from its only nail, and swings a little after it is hung up.
          const sway = calm.matches ? 0 : Math.sin(clamp(t / 1800) * 14) * (1 - clamp(t / 1800)) ** 2 * 16, long = Math.min(64, height - a.y - 8) * (t < 0 ? 0 : out(clamp(t / 420)));
          if (t < 1800) busy = true;
          if (long > 2) cord(() => { c!.moveTo(a.x, a.y); c!.bezierCurveTo(a.x + 9, a.y - 5, a.x + 17 + sway * 0.4, a.y + long * 0.25, a.x + 14 + sway, a.y + long); });
        } else if (hold?.line === l) cord(() => { c!.moveTo(a.x, a.y); c!.lineTo(hold!.at.x, hold!.at.y); c!.lineTo(b.x, b.y); });
        else if (t >= 0 && t < PULL + LIFT + RING + REEL) {
          busy = true;
          const reach = out(clamp(t / PULL)), up = out(clamp((t - PULL) / LIFT)), free = t - PULL - LIFT, back = clamp((free - RING) / REEL);
          if (free >= 0 && !l.marked) { l.marked = now; puff(l, 1); }
          const bow = (free < 0 ? up : Math.cos(free * 0.085) * Math.exp(-free / 120)) * l.lift;
          const from = 0, to = back ? 1 - back * back : reach, nx = -(b.y - a.y), ny = b.x - a.x, n = Math.hypot(nx, ny);
          cord(() => { for (let i = 0; i <= 24; i++) { const s = from + (to - from) * (i / 24), o = -Math.sin(Math.PI * s) * bow; const x = a.x + (b.x - a.x) * s + (nx / n) * o, y = a.y + (b.y - a.y) * s + (ny / n) * o; if (i) c!.lineTo(x, y); else c!.moveTo(x, y); } });
        }
      }
      dust = dust.filter((d) => (d.age += step) < d.life);
      for (const d of dust) { d.x += d.vx * step; d.y += d.vy * step; d.vy += 0.00006 * step; c!.globalAlpha = 0.5 * (1 - d.age / d.life); c!.fillStyle = d.red ? "#b3220f" : "#1746ab"; c!.fillRect(d.x, d.y, d.size, d.size); }
      c!.globalAlpha = 1;
      for (const l of lines) { nail(l.a); if (l.thread.right !== null) nail(l.b); }
      id = busy || dust.length ? requestAnimationFrame(draw) : 0;
    }
    const wake = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(draw); } };
    const play = (l: Line, delay = 0, lift = l.lift) => { l.start = performance.now() + delay; l.lift = lift; wake(); };

    const lay = () => {
      const r = box.getBoundingClientRect();
      if (!r.width || (Math.round(r.width) === width && Math.round(r.height) === height)) return;
      width = Math.round(r.width); height = Math.round(r.height);
      view.width = width * scale; view.height = height * scale;
      const y = (i: number) => ((i + 0.5) / count) * height, before = lines;
      lines = threads.map((thread, i): Line => {
        const a = { x: 9, y: y(thread.left) }, b = { x: width - 9, y: y(thread.right ?? thread.left) }, old = before[i];
        return { thread, a, b, mark: thread.right === null ? null : chalk(width, height, scale, a, b, falls(thread), i + 1), start: old?.start ?? Infinity, marked: old?.marked ?? 0, lift: Math.min(30, 10 + width * 0.035) };
      });
      if (seen) for (const l of lines) l.marked ||= 1;
      wake();
    };
    const begin = () => {
      if (seen) return;
      seen = true;
      if (calm.matches) for (const l of lines) { l.marked = 1; l.start = -1e6; }
      else lines.forEach((l, i) => play(l, 200 + i * GAP));
      wake();
    };
    lay(); setDrawn(true);
    const size = new ResizeObserver(lay), eye = new IntersectionObserver((changes) => { if (changes.at(-1)!.isIntersecting) begin(); }, { threshold: 0.35 });
    size.observe(box); eye.observe(box);

    // Take a string with the mouse or a finger, pull it, and let go.
    const place = (e: PointerEvent): Point => { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const near = (p: Point) => lines.filter((l) => l.thread.right !== null).map((l) => { const t = clamp((p.x - l.a.x) / (l.b.x - l.a.x)); return { l, d: Math.abs(p.y - (l.a.y + (l.b.y - l.a.y) * t)) }; }).filter((n) => n.d < 16).sort((m, n) => m.d - n.d)[0]?.l;
    const show = (tag: string | null) => { if (light.current !== tag) { light.current = tag; setPicked(tag); wake(); } };
    const down = (e: PointerEvent) => { const at = place(e), line = near(at); if (!line) return; show(line.thread.tag); if (calm.matches) return; hold = { line, at }; line.start = -1e6; view.setPointerCapture(e.pointerId); wake(); };
    const move = (e: PointerEvent) => { const at = place(e); if (hold) hold.at = at; else if (e.pointerType === "mouse") { const l = near(at); view.style.cursor = l ? "grab" : ""; if (l) show(l.thread.tag); } };
    const release = () => {
      if (!hold) return;
      const { line, at } = hold, t = clamp((at.x - line.a.x) / (line.b.x - line.a.x)), pulled = Math.min(70, Math.abs(at.y - (line.a.y + (line.b.y - line.a.y) * t)));
      hold = null; line.marked = 0; play(line, -(PULL + LIFT), Math.max(8, pulled));
    };
    view.addEventListener("pointerdown", down); view.addEventListener("pointermove", move);
    view.addEventListener("pointerup", release); view.addEventListener("pointercancel", release);
    snap.current = (tag) => { const next = light.current === tag ? null : tag; show(next); const l = lines.find((x) => x.thread.tag === tag); if (l && next && !calm.matches) { if (l.thread.right !== null) l.marked = 0; play(l); } };
    return () => { cancelAnimationFrame(id); size.disconnect(); eye.disconnect(); view.removeEventListener("pointerdown", down); view.removeEventListener("pointermove", move); view.removeEventListener("pointerup", release); view.removeEventListener("pointercancel", release); };
  }, [threads]);

  return <figure className="strings">
    <Sides threads={threads} picked={picked} onPick={(tag) => snap.current(tag)}>
      <div className="strings-view" ref={frame} data-drawn={drawn || undefined}><Lines threads={threads} /><canvas ref={canvas} aria-hidden="true" /></div>
    </Sides>
    <figcaption aria-live="polite">{shown ? story(shown) : caption}</figcaption>
  </figure>;
}
