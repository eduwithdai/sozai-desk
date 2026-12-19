// 各サイトのトップ画面を撮って thumbs/<番号>.jpg に保存する
import { chromium } from "playwright";
import fs from "fs";
const sites = JSON.parse(fs.readFileSync(".github/sites.json", "utf8"));
fs.mkdirSync("thumbs", { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: 0.5, locale: "ja-JP",
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" });
const report = [];
const run = async ({ id, url }) => {
  const page = await ctx.newPage();
  try {
    const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `thumbs/${id}.jpg`, type: "jpeg", quality: 70 });
    report.push({ id, url, ok: true, status: res ? res.status() : null });
  } catch (e) {
    report.push({ id, url, ok: false, error: String(e.message).split("\n")[0] });
  } finally { await page.close(); }
};
const queue = [...sites];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await run(queue.shift()); }));
await browser.close();
report.sort((a, b) => a.id - b.id);
fs.writeFileSync("thumbs/report.json", JSON.stringify(report, null, 1));
console.log(report.filter(r => !r.ok));
