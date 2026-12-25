const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex: string) => { const [r, g, b] = channels(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const isColor = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

/** An agency's yellow is a fine logo and unreadable text. This keeps its hue and darkens it until white and the color can be read on each other. */
export function readable(hex: string): string {
  let color = hex.toLowerCase();
  for (let i = 0; i < 60 && contrast(color, "#ffffff") < 4.5; i++) color = `#${channels(color).map((v) => Math.floor(v * 0.96).toString(16).padStart(2, "0")).join("")}`;
  return color;
}
