import { expect, test, type Page } from '@playwright/test';
import { fixture, login } from './fixtures/backend';

async function prepare(page: Page, articleClicks = 2, projectClicks = 37) {
  const state = await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  Object.assign(state.analytics, { articleClicks, projectClicks, totalArticleClicks: 2, totalProjectClicks: 37 });
  await login(page);
  await expect(page.locator('.admin-share-track')).toBeVisible();
}

test('workspace wave stays in the viewport, responds to pointer and respects reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 830 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await prepare(page);
  const canvas = page.locator('.admin-console > canvas');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveCSS('pointer-events', 'none');
  const frame = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const first = await frame();
  await page.mouse.move(165, 80);
  // Observe the short-lived gold ring itself. Ambient motion alone also changes the frame.
  await canvas.evaluate((el: HTMLCanvasElement) => {
    el.parentElement!.addEventListener('click', () => {
      const ctx = el.getContext('2d')!;
      const end = performance.now() + 800;
      function sample() {
        const pixels = ctx.getImageData(75, 0, 170, 160).data;
        let gold = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i] > 169 && pixels[i + 1] > 153 && pixels[i + 2] < 130 && pixels[i + 3] > 130) gold++;
        }
        if (gold > 20) el.dataset.rippleDetected = 'yes';
        else if (performance.now() < end) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }, { once: true });
  });
  await page.mouse.click(165, 80);
  await expect(canvas).toHaveAttribute('data-ripple-detected', 'yes');
  await expect.poll(async () => await frame() !== first).toBe(true);
  await page.evaluate(() => scrollTo(0, 350));
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 830 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(150);
  const still = await frame();
  await page.mouse.click(200, 12);
  await page.waitForTimeout(180);
  expect(await frame() === still).toBe(true);
  await page.locator('.admin-theme-toggle').first().click();
  await expect.poll(async () => await frame() !== still).toBe(true);
  await page.getByRole('link', { name: '打开发布日历' }).click();
  await expect(page).toHaveURL(/distribution\/calendar/);
  await expect(canvas).toHaveCount(1);
});

test('click share matches the other metrics on desktop and stays readable on narrow screens', async ({ page }) => {
  await prepare(page);
  const card = page.locator('.admin-analytics-distribution');
  await expect(card.getByRole('img')).toHaveAccessibleName('共 39 次，文章 2 次，项目 37 次');
  await expect(card).toContainText('5.1%');
  await expect(card).toContainText('94.9%');
  for (const width of [1440, 901, 390, 320]) {
    await page.setViewportSize({ width, height: 880 });
    const bar = card.locator('.admin-share-track');
    const sizes = await bar.locator('span').evaluateAll(els => els.map(el => el.getBoundingClientRect().width));
    expect(sizes[0] / sizes[1]).toBeCloseTo(2 / 37, 2);
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (width > 800) {
      const tops = await page.locator('.admin-click-count > strong').evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
      expect(new Set(tops).size).toBe(1);
    }
    await card.screenshot({ path: `test-results/share-${width}.png` });
  }
});

for (const [articles, projects] of [[0, 0], [0, 1], [32560, 0]]) {
  test(`share track with ${articles} articles and ${projects} projects`, async ({ page }) => {
    await prepare(page, articles, projects);
    await expect(page.locator('.admin-share-track span')).toHaveCount(articles || projects ? 1 : 0);
    await expect(page.locator('.admin-analytics-distribution-values')).toContainText(articles || projects ? '100%' : '—');
  });
}
