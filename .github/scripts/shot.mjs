// 各サイトのトップ画面を撮って thumbs/<番号>.jpg に保存する
import { chromium } from "playwright";
import fs from "fs";
const sites = JSON.parse(fs.readFileSync(".github/sites.json", "utf8"));
fs.mkdirSync("thumbs", { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 960 }, deviceScaleFactor: 0.5, locale: "ja-JP",
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" });
const report = [];
// 403や「人間か確認」の画面は保存しない（前に撮れた画像があれば、それを残す）
const BAD = /Just a moment|Attention Required|Access denied|Forbidden|セキュリティ|確認しています|Too Many Requests|メンテナンス/i;
const run = async ({ id, url }, retry = 1) => {
  const page = await ctx.newPage();
  try {
    const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const status = res ? res.status() : null, title = await page.title().catch(() => "");
    const text = (await page.evaluate(() => document.body ? document.body.innerText.slice(0, 400) : "").catch(() => ""));
    if ((status && status >= 400) || BAD.test(title) || BAD.test(text)) {
      report.push({ id, url, ok: false, status, error: "blocked: " + title.slice(0, 60) });
    } else {
      await page.screenshot({ path: `thumbs/${id}.jpg`, type: "jpeg", quality: 70, timeout: 60000 });
      report.push({ id, url, ok: true, status });
    }
  } catch (e) {
    await page.close().catch(() => {});
    if (retry) return run({ id, url }, 0);
    report.push({ id, url, ok: false, error: String(e.message).split("\n")[0] });
    return;
  }
  await page.close().catch(() => {});
};
const queue = [...sites];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await run(queue.shift()); }));
await browser.close();
report.sort((a, b) => a.id - b.id);
fs.writeFileSync("thumbs/report.json", JSON.stringify(report, null, 1));
console.log(report.filter(r => !r.ok));
