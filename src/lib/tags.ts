/** "Roof_Replacement", "roof%20replacement" and "?utm_campaign=roof-replacement" are one tag. */
export function normalTag(raw: string): string {
  let tag = raw.trim();
  const link = /[?&]utm_campaign=([^&#]*)/i.exec(tag);
  if (link) tag = link[1];
  else if (/^https?:\/\//i.test(tag)) return ""; // An address without a tag says nothing about the campaign.
  try { tag = decodeURIComponent(tag.replaceAll("+", " ")); } catch { /* A lone % sign isn't an encoding. */ }
  tag = tag.toLowerCase().replace(/^utm_campaign[=:]/, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return ["none", "n-a", "na", "not-set", "unknown", "direct"].includes(tag) ? "" : tag;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** How alike two tags are, from 0 to 1: shared words, or nearly the same letters. */
export function likeness(a: string, b: string): number {
  const wordsA = new Set(a.split("-")), wordsB = new Set(b.split("-"));
  const shared = [...wordsA].filter((w) => w.length > 2 && wordsB.has(w)).length;
  const flatA = a.replaceAll("-", ""), flatB = b.replaceAll("-", "");
  const letters = 1 - distance(flatA, flatB) / Math.max(flatA.length, flatB.length, 1);
  const inside = Math.min(flatA.length, flatB.length) > 5 && (flatA.includes(flatB) || flatB.includes(flatA)) ? 0.8 : 0;
  return Math.max(letters, inside, shared / Math.min(wordsA.size, wordsB.size) * 0.9);
}

/** The best guess for a tag that matches nothing. It is only ever offered, never used without a person's yes. */
export function suggest(tag: string, known: string[]): string | null {
  const best = known.map((k) => ({ k, score: likeness(tag, k) })).sort((a, b) => b.score - a.score)[0];
  return best && best.score >= 0.6 ? best.k : null;
}
