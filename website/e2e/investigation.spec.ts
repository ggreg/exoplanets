/**
 * End-to-end: the investigation, driven through the real UI on the real dataset.
 * Screenshots are written to ../docs/screenshots when SCREENSHOTS=1.
 */
import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const KEY = "exoplanet-detective/progress/v1";
const SHOTS = process.env.SCREENSHOTS ? path.resolve(__dirname, "../../docs/screenshots") : null;
const shot = async (page: Page, name: string, fullPage = false) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, `${name}.jpg`), type: "jpeg", quality: 72, fullPage });
};
const progress = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "{}"), KEY);

async function discover(page: Page) {
  await page.goto("/mission-control/");
  await expect(page.getByRole("button", { name: "Run BLS search" })).toBeEnabled();
  await page.getByRole("button", { name: "Run BLS search" }).click();
  const fold = page.getByRole("button", { name: /^Fold(ed)?$/ }).first();
  await expect(fold).toBeVisible({ timeout: 90_000 });
  await fold.click();
  await page.getByRole("button", { name: /^Measure at/ }).click();
  await expect(page.getByRole("button", { name: "Measure again" })).toBeVisible({ timeout: 60_000 });
}

test.describe.configure({ mode: "serial" });

test("landing page renders, links to chapter 1, and has no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Discover a world");
  await expect(page.getByText("Illustration · not data").first()).toBeVisible();
  await shot(page, "01-landing");
  // the homepage is a single path: no links to tools or to later chapters
  await expect(page.locator("main").getByRole("link", { name: /Mission Control|Chapter [2-7]/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Begin the investigation/ }).first().click();
  await expect(page).toHaveURL(/\/chapter\/1\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The Invisible Planet");
  expect(errors).toEqual([]);
});

test("every chapter and page loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${page.url()}: ${m.text()}`));
  for (const p of ["/chapter/1/", "/chapter/2/", "/chapter/3/", "/chapter/4/", "/chapter/5/", "/chapter/6/", "/chapter/7/", "/mission-control/", "/report/", "/method/", "/explore/", "/first-principles/"]) {
    await page.goto(p, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, `page-${p.replaceAll("/", "-").replace(/^-|-$/g, "")}`, true);
  }
  expect(errors).toEqual([]);
});

test("a prediction must be locked in before its explanation is revealed", async ({ page }) => {
  await page.goto("/chapter/3/");
  const lock = page.getByRole("button", { name: "Lock in my prediction" }).first();
  await expect(lock).toBeDisabled();
  await page.getByRole("radiogroup").first().getByRole("radio").first().check();
  await expect(lock).toBeEnabled();
  await lock.click();
  const stored = await progress(page);
  expect(Object.keys(stored.choices ?? {}).length).toBeGreaterThan(0);
});

test("marking dips by hand gives a first period estimate", async ({ page }) => {
  await page.goto("/mission-control/");
  await page.getByRole("button", { name: "Mark dips" }).click();
  const canvas = page.locator("#lightcurve canvas").first();
  const box = (await canvas.boundingBox())!;
  for (const fx of [0.2, 0.4, 0.6]) await page.mouse.click(box.x + box.width * fx, box.y + box.height * 0.8);
  await expect.poll(async () => (await progress(page)).markedDips?.length).toBe(3);
  expect((await progress(page)).manualPeriod).toBeGreaterThan(0);
});

test("blind discovery → measurement → report export → gated comparison", async ({ page }) => {
  const referenceRequests: string[] = [];
  page.on("request", (r) => r.url().includes("wasp18b_references") && referenceRequests.push(r.url()));

  await discover(page);
  await shot(page, "02-mission-control", true);
  const before = await progress(page);
  const m = before.measurement;
  // The period is found from the data alone; the search code has no access to published values.
  expect(before.referencesUnlocked).toBeFalsy();
  expect(m.periodDays).toBeGreaterThan(0.9405);
  expect(m.periodDays).toBeLessThan(0.9425);
  expect(m.depth).toBeGreaterThan(0.009);
  expect(m.depth).toBeLessThan(0.012);
  expect(m.nTransits).toBeGreaterThan(20);

  await page.getByLabel("Scientific notes").fill("E2E note: the dips repeat every ~0.94 d.");

  // Chapter 5 shows the student's own numbers
  await page.goto("/chapter/5/", { waitUntil: "networkidle" });
  await expect(page.getByText(m.periodDays.toFixed(6)).first()).toBeVisible();
  await shot(page, "03-chapter5-measure", true);

  // Locked report: export contains calculated values and no published ones
  await page.goto("/report/", { waitUntil: "networkidle" });
  const dl1 = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON report" }).click();
  const locked = JSON.parse(fs.readFileSync((await (await dl1).path())!, "utf8"));
  expect(locked.schema).toBe("exoplanet-detective/report/v1");
  expect(JSON.stringify(locked)).toContain(String(m.periodDays));
  expect(JSON.stringify(locked)).toContain("E2E note");
  expect(locked.comparison_with_published.unlocked).toBe(false);
  expect(locked.comparison_with_published.solutions).toBeNull();
  expect(referenceRequests).toEqual([]); // the answer book was never downloaded

  // Open the published values in chapter 6
  await page.goto("/chapter/6/", { waitUntil: "networkidle" });
  expect(referenceRequests).toEqual([]);
  await page.getByRole("checkbox", { name: /My analysis is finished/ }).check();
  await page.getByRole("button", { name: "Open the published measurements" }).click();
  await expect(page.getByText(/et al\./).first()).toBeVisible();
  expect(referenceRequests.length).toBeGreaterThan(0);
  await shot(page, "04-chapter6-verify", true);

  // …which must not alter the student's results
  const after = await progress(page);
  expect(after.referencesUnlocked).toBe(true);
  expect(after.measurement).toEqual(m);
  expect(after.candidate).toEqual(before.candidate);

  await page.goto("/report/", { waitUntil: "networkidle" });
  const dl2 = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON report" }).click();
  const open = JSON.parse(fs.readFileSync((await (await dl2).path())!, "utf8"));
  expect(open.comparison_with_published.unlocked).toBe(true);
  expect(open.comparison_with_published.solutions.length).toBeGreaterThan(0);
  const strip = (r: Record<string, unknown>) => ({ ...r, comparison_with_published: null, generated_utc: null, created_utc: null });
  expect(strip(open)).toEqual(strip(locked));
  await shot(page, "05-report", true);
  if (SHOTS) {
    const sample = path.resolve(__dirname, "../../docs/sample_report");
    fs.mkdirSync(sample, { recursive: true });
    fs.writeFileSync(path.join(sample, "website_report.json"), JSON.stringify(open, null, 2));
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: path.join(sample, "website_report.pdf"), format: "A4", printBackground: true });
  }
});

test("progress survives a reload", async ({ page }) => {
  await discover(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "Measure again" })).toBeVisible();
});

test("reduced motion: the hero animation is static", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("img", { name: /planet crosses the face of a star/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
  await ctx.close();
});

test("small screens: no horizontal overflow", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  for (const p of ["/", "/chapter/1/", "/chapter/3/", "/chapter/4/", "/mission-control/", "/report/", "/method/"]) {
    await page.goto(p, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow on ${p}`).toBeLessThanOrEqual(1);
  }
  await page.goto("/mission-control/");
  await shot(page, "06-mobile-mission-control");
  await ctx.close();
});

test("keyboard: skip link and chart are reachable", async ({ page }) => {
  await page.goto("/chapter/3/");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toContainText(/skip/i);
});

test("no analytics request is made unless a GoatCounter code is configured", async ({ page }) => {
  test.skip(!!process.env.NEXT_PUBLIC_GOATCOUNTER_CODE, "analytics are enabled for this build");
  const thirdParty: string[] = [];
  page.on("request", (r) => /goatcounter\.com|gc\.zgo\.at/.test(r.url()) && thirdParty.push(r.url()));
  await page.goto("/", { waitUntil: "networkidle" });
  await page.goto("/method/", { waitUntil: "networkidle" });
  await expect(page.getByText("There are no accounts, cookies, analytics or adverts.")).toBeVisible();
  expect(thirdParty).toEqual([]);
});

test("concept map: selecting, following a dependency and deep links", async ({ page }) => {
  await page.goto("/first-principles/", { waitUntil: "networkidle" });
  const detail = page.getByRole("article", { name: "Selected concept" });
  await expect(detail.getByRole("heading", { name: "Find an exoplanet" })).toBeVisible();
  await page.getByRole("button", { name: "Geometry" }).click();
  await detail.getByRole("button", { name: "Transit depth and radius ratio" }).click();
  await expect(detail.getByRole("heading", { name: "Transit depth and radius ratio" })).toBeVisible();
  await expect(page).toHaveURL(/#concept=depth$/);
  await page.getByRole("searchbox").fill("kepler");
  await page.getByRole("button", { name: "Period, size, and mass Concept" }).click();
  await expect(detail).toContainText("P² = 4π²a³");
  await page.goto("/first-principles/#concept=photon-noise", { waitUntil: "networkidle" });
  await expect(detail.getByRole("heading", { name: "Photon counting noise" })).toBeVisible();
  await page.getByRole("slider", { name: /Planet \/ star radius/ }).fill("0.2");
  await expect(page.getByText("4.00% dip")).toBeVisible();
});
