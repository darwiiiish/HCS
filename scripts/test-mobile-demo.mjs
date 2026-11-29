import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.HCS_TEST_URL ?? "http://127.0.0.1:3081";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
});

try {
  for (const lang of ["en", "ar"]) {
    for (const width of [360, 390, 720]) {
      const context = await browser.newContext({
        viewport: { width, height: 844 },
        hasTouch: true,
        reducedMotion: "reduce",
      });
      try {
        const page = await context.newPage();
        await page.goto(`${baseURL}/${lang}`);
        const action = page.locator(".hero-story__action");
        await action.tap({ timeout: 10000 });
        await page.waitForFunction(() => location.hash === "#contact");
        await page.waitForFunction(() => {
          const rect = document.querySelector("#contact").getBoundingClientRect();
          return rect.top < innerHeight && rect.bottom > 0;
        });
        await page.locator(".contact__ask > button.contact__action").tap();
        const dialog = page.locator(".contact-dialog");
        assert.equal(await dialog.isVisible(), true);
        await dialog.locator('input[name="name"]').fill("Mobile demo check");
        assert.equal(await dialog.locator('input[name="name"]').inputValue(), "Mobile demo check");
        await dialog.locator(".contact-dialog__close").tap();
        assert.equal(await dialog.isVisible(), false);
        console.log(`PASS ${lang}: ${width}px touch → contact → usable dialog`);
      } finally {
        await context.close();
      }
    }

    for (const width of [721, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      try {
        const page = await context.newPage();
        await page.goto(`${baseURL}/${lang}`);
        const action = page.locator(".hero-story__action");
        assert.equal(await action.evaluate((element) => getComputedStyle(element).pointerEvents), "none");
        await page.evaluate(() => {
          const hero = document.querySelector(".folio-hero");
          window.scrollTo(0, hero.offsetTop + (hero.offsetHeight - innerHeight) * 0.9);
        });
        await page.waitForFunction(() => document.querySelector(".folio-hero").dataset.story === "open");
        await action.click();
        await page.waitForFunction(() => location.hash === "#contact");
        console.log(`PASS ${lang}: ${width}px desktop reveal → contact`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
