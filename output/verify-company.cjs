const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const sections = ['readiness', 'validation', 'setup', 'team', 'partnership', 'questions', 'contact'];
  try {
    for (const [name, width, lang] of [['desktop', 1440, 'en'], ['mobile', 390, 'en'], ['arabic', 390, 'ar']]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://localhost:3000/${lang}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('html[data-intro="done"]', { state: 'attached' });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => document.activeElement?.blur());

      for (const id of sections) {
        const section = page.locator(`#${id}`);
        await section.scrollIntoViewIfNeeded();
        await section.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
        await section.screenshot({ path: `output/company-${name}-${id}.png` });
      }

      const brokenAnchors = await page.locator('a[href^="#"]').evaluateAll(links => links.map(a => a.getAttribute('href')).filter(href => href !== '#' && !document.getElementById(href.slice(1))));
      assert.deepEqual(brokenAnchors, []);
      const fakeContacts = await page.locator('a[href*="example.com"], a[href^="tel:+00"]').count();
      assert.equal(fakeContacts, 0);
      assert.equal(await page.locator('#plans').count(), 0);
      const email = await page.locator('#contact .company-contact__email').textContent();
      assert.equal(email, 'hello@horsecaresolutions.com');
      for (const details of await page.locator('#questions details').all()) {
        await details.locator('summary').click();
        assert.equal(await details.getAttribute('open'), '');
        await details.locator('summary').click();
      }
      const guide = await page.request.get(`http://localhost:3000/hcs-discussion-guide-${lang}.txt`);
      assert.equal(guide.status(), 200);
      assert.ok((await guide.text()).includes('hello@horsecaresolutions.com'));
      await page.locator('#demo-tab-rolling').click();
      await page.locator('#demo video').evaluate(video => new Promise(resolve => {
        if (video.readyState >= 1) resolve(); else video.addEventListener('loadedmetadata', resolve, { once: true });
      }));
      await page.locator('.demo__timeline button').nth(2).click();
      await page.waitForFunction(() => Math.abs(document.querySelector('#demo video').currentTime - 6) < 0.25);
      assert.equal(await page.locator('#demo video').evaluate(video => video.paused), true);
      assert.equal(await page.locator('.demo__timeline button[aria-current="true"]').count(), 1);
      await page.locator('#demo-tab-rising').click();
      await page.locator('#demo video').evaluate(video => new Promise(resolve => {
        if (video.readyState >= 1) resolve(); else video.addEventListener('loadedmetadata', resolve, { once: true });
      }));
      await page.locator('.demo__timeline button').nth(3).click();
      assert.equal(await page.locator('.demo__status').getAttribute('data-state'), 'uncertain');
      await page.locator('#demo').screenshot({ path: `output/company-${name}-demo.png` });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(overflow, false);
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ name, sections: sections.length, faq: 8, guide: guide.status(), timeline: 'seek and uncertainty passed', brokenAnchors, overflow, errors }));
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
