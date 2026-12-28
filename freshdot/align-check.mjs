// Is each dot at the right height for the first letter or digit after it? Right is 45% of the way up it:
// the exact middle looks high beside the lowercase that follows (Eyal, on his phone, 2026-12-28). Measured from drawn pixels, not from CSS boxes.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node align-check.mjs URL [dot selector] [device pixel ratio]
// The pixel ratio is set with Chrome's own flag. Playwright's deviceScaleFactor (and DevTools' phone mode) only
// simulates it: boxes still snap to whole CSS pixels there, so a small dot lands up to 1px away from where a phone draws it.
// "off" is in CSS pixels, + means the dot is too low. Fails when it is over 0.5px or 4% of the font size.
const [url, selector = 'fresh-dot [part=dot]', dpr = '3'] = process.argv.slice(2);
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: [`--force-device-scale-factor=${dpr}`, '--hide-scrollbars', '--window-size=390,844'] });
const page = await browser.newPage({ viewport: null, reducedMotion: 'reduce', colorScheme: 'light' });
const open = () => page.goto(url, { waitUntil: 'networkidle' });
await open().catch(() => page.waitForTimeout(1000).then(open));      // a fresh Chrome sometimes drops its first https request
await page.evaluate(() => document.fonts.ready);
const rows = [];
for (const dot of await page.locator(selector).all()) {
  if (!await dot.isVisible()) continue;
  await dot.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const old = await dot.getAttribute('style');
  await dot.evaluate((el) => { el.style.setProperty('background', '#f0f', 'important'); el.style.setProperty('opacity', '1', 'important'); });
  const box = await dot.boundingBox(), px = await dot.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const label = await dot.evaluate((el) => { const r = el.getRootNode(); return (r.host ? r.host.textContent.trim() || r.querySelector('.auto')?.textContent : el.parentElement.textContent) || ''; });
  const clip = { x: Math.max(0, box.x - 1), y: box.y + box.height / 2 - px * .75, width: box.width + px * 1.6, height: px * 1.5 };
  const png = (await page.screenshot({ clip })).toString('base64');
  await dot.evaluate((el, s) => (s === null ? el.removeAttribute('style') : el.setAttribute('style', s)), old);
  const r = await page.evaluate(async ({ png, dpr }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data, at = (x, y) => d.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
    const bg = [...at(img.width - 1, 0)], pink = (p) => p[0] - p[1] > 60 && p[2] - p[1] > 60;
    const ink = (p) => Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]) > 120;
    let dt = 1e9, db = -1, right = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (pink(at(x, y))) { dt = Math.min(dt, y); db = Math.max(db, y); right = Math.max(right, x); }
    let gt = 1e9, gb = -1, started = false;
    for (let x = right + 3; x < img.width; x++) {
      let any = false;
      for (let y = 0; y < img.height; y++) if (ink(at(x, y))) { any = true; gt = Math.min(gt, y); gb = Math.max(gb, y); }
      if (any) started = true; else if (started) break;      // first glyph done
    }
    if (db < 0 || gb < 0) return null;                    // something covers it, a sticky bar for example
    return { off: ((dt + db + 1) / 2 - (gb + 1 - .45 * (gb - gt + 1))) / dpr, glyph: (gb - gt + 1) / dpr };
  }, { png, dpr: +dpr });
  if (!r) { console.log(`not measured, covered: ${label}`); continue; }
  rows.push({ label: label.slice(0, 16), font: px, glyph: +r.glyph.toFixed(1), off: +r.off.toFixed(2), ok: Math.abs(r.off) <= Math.max(.5, px * .04) });
}
await browser.close();
console.table(rows);
const bad = rows.filter((r) => !r.ok).length;
console.log(rows.length ? `${rows.length - bad} of ${rows.length} level` : 'no dots found');
process.exit(bad || !rows.length ? 1 : 0);
