import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGES = ["/", "/files", "/match", "/report", "/monday", "/privacy", "/missing"];
const watch = (page: Page) => {
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/404|about:srcdoc/.test(m.text())) wrong.push(m.text()); }); // The email's frame refuses the script of the accessibility check, as it should.
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("/missing")) wrong.push(`${r.status()} ${r.url()}`); });
  return wrong;
};
const ready = (page: Page) => expect(page.locator("main:not([aria-busy]) h1")).toBeVisible();

for (const width of [360, 768, 1440]) for (const path of PAGES) test(`${path} at ${width} px fits and has no accessibility problems`, async ({ page }) => {
  await page.setViewportSize({ width, height: width < 600 ? 740 : 900 });
  const wrong = watch(page), answer = await page.goto(path);
  expect(answer!.status()).toBe(path === "/missing" ? 404 : 200);
  await ready(page);
  if (path === "/report") await page.getByText("Name, logo and color").click();
  if (path === "/match") await page.getByText("211 leads, 3 jobs").click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  // A finger needs room. Links inside a sentence are exempt.
  const small = await page.locator("button, select, summary, nav a, .button, input:not([hidden])").evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 43 && !(e as HTMLInputElement).labels?.[0]?.contains(e) && (e as HTMLInputElement).type !== "file"; }).map((e) => `${e.tagName} ${e.textContent?.slice(0, 30)} ${Math.round(e.getBoundingClientRect().height)}`));
  expect(small).toEqual([]);
  expect(wrong).toEqual([]);
});

test("the open reader has no accessibility problems and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/files");
  await page.getByRole("button", { name: "Read again other-ads" }).click();
  await expect(page.getByText("187 lines can be used")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
});

test("every link inside the site leads somewhere, and the map lists every page", async ({ request }) => {
  const seen = new Set<string>(), next = ["/"];
  while (next.length) {
    const path = next.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const answer = await request.get(path);
    expect([path, answer.status()]).toEqual([path, 200]);
    for (const [, href] of (await answer.text()).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) next.push(href);
  }
  expect([...seen].sort()).toEqual(["/", "/files", "/match", "/monday", "/privacy", "/report"]);
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of seen) if (path !== "/") expect(map).toContain(path);
});

test("without JavaScript the first page shows the lines and the numbers", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/");
  await expect(page.locator(".strings .lines")).toBeVisible();
  await expect(page.locator(".strings .lines path")).toHaveCount(5);
  await expect(page.locator(".strings")).toContainText("$1,690");
});

test("the strings are snapped once, and one can be pulled", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const inked = () => page.locator(".strings canvas").evaluate((c: HTMLCanvasElement) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; });
  await expect.poll(inked, { timeout: 8000 }).toBeGreaterThan(1500);
  await page.waitForTimeout(2600); // Until the last string is reeled in.
  const still = await inked();
  await page.waitForTimeout(300);
  expect(await inked()).toBe(still);
  // Storm damage runs level through the middle.
  const box = (await page.locator(".strings canvas").boundingBox())!, y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.15, y);
  await expect(page.locator(".strings figcaption")).toContainText("Google: Storm damage. One lead cost $107.06. One job cost $728");
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, y + 50, { steps: 4 });
  await page.waitForTimeout(80);
  expect(await inked()).not.toBe(still);
  await page.mouse.up();
});

test("with less motion everything is in place at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const inked = () => page.locator(".strings canvas").evaluate((c: HTMLCanvasElement) => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; });
  await expect.poll(inked).toBeGreaterThan(300);
  const first = await inked();
  await page.waitForTimeout(400);
  expect(await inked()).toBe(first);
});

test("the messy file on the first page is really read", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Read this file" }).click();
  await expect(page.getByText("187 lines counted. 6 lines left out, each with its reason.")).toBeVisible();
  await expect(page.getByText("“09/31/2026” isn’t a day in the calendar.")).toBeVisible();
  await expect(page.locator(".messy li[data-bad]")).toHaveCount(6);
  await page.getByRole("button", { name: "Read it again" }).click();
  await expect(page.getByText("Nothing was added. All 187 days of spend are already there")).toBeVisible();
});

test("the server sends its safety headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});
