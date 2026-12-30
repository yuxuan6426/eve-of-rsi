// Optional local QA. No browser installation and no server.
process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1';
process.env.PLAYWRIGHT_BROWSERS_PATH = 'C:/ProgramData/ms-playwright';
const { chromium } = require('C:/ProgramData/PlaywrightRuntime/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
async function main() {
  const [file, expected] = process.argv.slice(2);
  assert(file, 'Pass a generated HTML file');
  const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1200, height: 760 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('network request');
    });
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#stage[data-ready="true"]', { timeout: 20000 });
    const count = await p.locator('.part').count();
    assert.ok(count > 0);
    if (expected) assert.equal(count, Number(expected));
    assert.equal(await p.isVisible('#explode'), count > 1);
    const anim = await p.isVisible('#rate');
    await p.click('#toggle');
    await p.waitForTimeout(430);
    await p.click('#toggle');
    if (anim) assert.notEqual(await p.inputValue('#slider'), '0');
    if (count > 1) {
      await p.click('#explode');
      await p.selectOption('#spreadSelect', 'z');
      await p.locator('#slider').press('End');
      await p.click('#assembled');
      await p.locator('.name').first().click();
      await p.click('#isolate');
      assert.equal(await p.locator('.part.off').count(), count - 1);
      await p.click('#all');
    }
    const capture = async () => {
      await p.waitForTimeout(280);
      return p.locator('canvas').screenshot();
    };
    const before = await capture();
    await p.click('#wire');
    assert(!before.equals(await capture()));
    await p.click('#download');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#saveGLB')]);
    const data = fs.readFileSync(await dl.path());
    assert.equal(data.readUInt32LE(8), data.length);
    const original = file.replace(/\.html$/i, '.glb');
    if (fs.existsSync(original)) assert(data.equals(fs.readFileSync(original)));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ offline: true, count, anim, bytes: data.length, ok: true }));
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
