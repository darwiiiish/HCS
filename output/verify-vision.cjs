const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [name, width, lang] of [['desktop', 1440, 'en'], ['mobile', 390, 'en'], ['mobile-ar', 390, 'ar']]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://localhost:3000/${lang}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('html[data-intro="done"]', { state: 'attached', timeout: 30000 });
      const section = page.locator('#features');
      await section.scrollIntoViewIfNeeded();
      await section.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
      await page.evaluate(() => document.fonts.ready);
      await section.screenshot({ path: `output/vision-${name}-v3.png` });
      console.log(JSON.stringify({ name, images: await section.locator('img').count(), overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), errors }));
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
