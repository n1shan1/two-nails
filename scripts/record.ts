// Makes the screenshots, the link preview and a recording of up to 60 seconds from the running site.
// Run: npm run assets, or with another address: npm run assets -- https://example.com
import { copyFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3021", docs = fileURLToPath(new URL("../docs/", import.meta.url)), app = fileURLToPath(new URL("../src/app/", import.meta.url));

async function pictures() {
  const browser = await chromium.launch();
  await Promise.all(([["desktop", 1440, 900], ["mobile", 390, 844]] as const).map(async ([name, width, height]) => {
    const page = await (await browser.newContext({ locale: "en-US", viewport: { width, height }, deviceScaleFactor: name === "mobile" ? 2 : 1 })).newPage();
    const shot = async (what: string) => { await page.waitForTimeout(600); await page.screenshot({ path: `${docs}images/${name}-${what}.png` }); };
    await page.goto(site, { waitUntil: "networkidle" });
    await page.waitForTimeout(2600);
    await shot("landing");
    await page.goto(`${site}/files`);
    await page.getByRole("button", { name: "Read again other-ads" }).click();
    await page.getByText("Left out").evaluate((e) => e.scrollIntoView({ block: name === "mobile" ? "start" : "center", behavior: "instant" }));
    await shot("bad-lines");
    await page.goto(`${site}/match`);
    await page.getByRole("button", { name: "Match", exact: true }).click();
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(2800);
    await shot("matching");
    await page.goto(`${site}/report`);
    await page.locator(".sheet").nth(name === "mobile" ? 1 : 0).evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await shot("report");
    if (name === "desktop") await page.pdf({ path: `${docs}sample-report.pdf`, preferCSSPageSize: true, printBackground: true });
    await page.goto(`${site}/monday`);
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
    await page.getByRole("button", { name: "Skip ahead to Monday" }).evaluate((e) => { (e as HTMLElement).blur(); });
    if (name === "mobile") await page.locator(".schedule").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await shot("monday");
  }));
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await card.goto(site, { waitUntil: "networkidle" });
  await card.addStyleTag({ content: "nextjs-portal,.top nav,.hero-text,.hero-note,.strings figcaption{display:none!important}.top{padding:24px 48px 0}.hero{padding:14px 48px;grid-template-columns:1fr!important;gap:18px}.hero h1{font-size:88px;max-width:none}.hero .strings{grid-row:auto;grid-column:auto}.side{grid-template-rows:repeat(var(--rows),62px)!important}" });
  await card.waitForTimeout(3000);
  await card.screenshot({ path: `${app}opengraph-image.jpg`, type: "jpeg", quality: 82 });
  await browser.close();
}

async function film() {
  const browser = await chromium.launch(), size = { width: 1280, height: 720 };
  const context = await browser.newContext({ locale: "en-US", viewport: size, recordVideo: { dir: `${docs}recording`, size } }), page = await context.newPage();
  /** A caption at the bottom of the recording. It is not part of the site. */
  const say = async (text: string, seconds: number, of: Page = page) => {
    await of.evaluate((words) => {
      const bar = document.querySelector<HTMLElement>("#caption") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "caption" }));
      bar.textContent = words;
      bar.style.cssText = "position:fixed;inset:auto 0 0;z-index:9;padding:16px 32px;background:#22170e;color:#fff;font-size:24px;font-weight:600;text-align:center";
    }, text);
    await of.waitForTimeout(seconds * 1000);
  };
  const glide = (target: string) => page.locator(target).first().evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "start" }));
  await page.goto(site, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 150);
  await say("What a lead costs is on the left. What a won job costs is on the right.", 5);
  await page.locator(".strings .side button").first().click();
  await say("The cheapest leads fall to the most expensive jobs.", 5);
  await glide("#files");
  await say("This is a file as people really keep it.", 3.5);
  await page.getByRole("button", { name: "Read this file" }).click();
  await say("Every line that can't be used is shown with its reason.", 6);
  await page.goto(`${site}/match`);
  await glide(".lost");
  await say("One tag fits no campaign. The tool suggests a partner, and a person decides.", 5);
  await page.getByRole("button", { name: "Match", exact: true }).click();
  await page.evaluate(() => scrollTo({ top: 60, behavior: "smooth" }));
  await say("53 leads find their campaign, and a new string is tied.", 5.5);
  await page.goto(`${site}/report`);
  await glide("#page-2");
  await say("The report has five pages, and prints on five.", 5);
  await glide("#page-5");
  await say("The last page says what the numbers can't tell you.", 5);
  await page.goto(`${site}/monday`);
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await say("Monday, seven o'clock: the email goes out.", 4);
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await say("A week without the spend file: nothing is sent, and it says why.", 5.5);
  const video = page.video()!;
  await context.close();
  copyFileSync(await video.path(), `${docs}demo.webm`);
  rmSync(`${docs}recording`, { recursive: true });
  await browser.close();
}

await pictures();
await film();
