import { expect, test } from '@playwright/test';

test('the wave stops drawing behind details and in reduced motion, then resumes', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://127.0.0.1:5175/zh/work');
  await expect(page.locator('.site.is-ready')).toBeVisible();
  const canvas = page.locator('.studio-dot-wave');
  // Observe actual redraws. An unchanged screenshot alone cannot detect a busy loop.
  await canvas.evaluate((el: HTMLCanvasElement) => {
    const ctx = el.getContext('2d')!;
    const clear = ctx.clearRect.bind(ctx);
    let count = 0;
    ctx.clearRect = (...args) => {
      el.dataset.draws = String(++count);
      clear(...args);
    };
  });
  const draws = async () => Number(await canvas.getAttribute('data-draws'));
  const expectPaused = async () => {
    const delta = await canvas.evaluate(async el => {
      const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
      // Let pending media query and viewport changes settle first.
      await nextFrame();
      await nextFrame();
      const start = Number(el.getAttribute('data-draws'));
      for (let i = 0; i < 12; i++) await nextFrame();
      return Number(el.getAttribute('data-draws')) - start;
    });
    expect(delta).toBe(0);
    return draws();
  };

  await expect.poll(draws).toBeGreaterThan(1);
  const wasPaused = await page.evaluate(async () => {
    const site = document.querySelector('.site')!;
    for (let i = 0; i < 8; i++) {
      window.scrollBy({ top: 100, behavior: 'instant' });
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (site.hasAttribute('data-ambient-paused')) return true;
    }
    return false;
  });
  expect(wasPaused).toBe(true);
  await expect(page.locator('.site')).not.toHaveAttribute('data-ambient-paused');
  const afterScroll = await draws();
  await expect.poll(draws).toBeGreaterThan(afterScroll);
  await page.locator('.project-grid .project-link').first().press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  const frozen = await expectPaused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(draws).toBeGreaterThan(frozen);
  const resized = await expectPaused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(draws).toBeGreaterThan(resized + 1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await expectPaused();
  await page.locator('.header-actions > button.icon-button').first().click();
  await expect.poll(draws).toBeGreaterThan(reduced);
  const themed = await expectPaused();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(draws).toBeGreaterThan(themed + 1);
});
