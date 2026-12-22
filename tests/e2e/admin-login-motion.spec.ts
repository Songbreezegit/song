import { expect, test } from '@playwright/test';
import { fixture } from './fixtures/backend';

test('login dial clock ticks live and ambient backdrop animates without overflow or errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/admin/login');
  await expect(page.getByRole('heading', { name: '后台登录' })).toBeVisible();

  // Wait for entrance choreography to settle so screenshots capture crisp resting cards with live backdrop motion.
  await page.waitForTimeout(800);
  const firstSec = await page.locator('.admin-clock-seconds span').textContent();
  const initialTransforms = await page.evaluate(() => ({
    sweepAnim: getComputedStyle(document.querySelector('.admin-dial-sweep')!).animationName,
    sweepDelay: getComputedStyle(document.querySelector('.admin-dial-sweep')!).animationDelay,
    sweepTransform: getComputedStyle(document.querySelector('.admin-dial-sweep')!).transform,
    orbitAnim: getComputedStyle(document.querySelector('.admin-backdrop-orbit.is-middle')!).animationName,
    auroraAnim: getComputedStyle(document.querySelector('.admin-aurora-blob.is-indigo')!).animationName,
    colonAnim: getComputedStyle(document.querySelector('.admin-dot-colon')!).animationName,
    scrollFits: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  await page.screenshot({ path: 'test-results/admin-login-live-light-t0.png' });

  expect(initialTransforms.sweepAnim).toBe('admin-dial-rotate');
  expect(parseFloat(initialTransforms.sweepDelay)).toBeLessThanOrEqual(0);
  expect(initialTransforms.orbitAnim).toBe('admin-dial-rotate');
  expect(initialTransforms.auroraAnim).toBe('admin-bg-drift-1');
  expect(initialTransforms.colonAnim).toBe('admin-colon-pulse');
  expect(initialTransforms.scrollFits).toBe(true);

  await page.waitForTimeout(3100);
  const laterSec = await page.locator('.admin-clock-seconds span').textContent();
  const laterTransform = await page.evaluate(() => getComputedStyle(document.querySelector('.admin-dial-sweep')!).transform);
  await page.screenshot({ path: 'test-results/admin-login-live-light-t1.png' });

  expect(laterSec).not.toBe(firstSec);
  expect(laterTransform).not.toBe(initialTransforms.sweepTransform);

  // Verify interactive mouse parallax, clock 3D tilt, and click ripples.
  const art = page.locator('.admin-login-art');
  const box = (await art.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.2);
  await page.waitForTimeout(160);
  const interactive = await page.evaluate(() => ({
    tracking: document.querySelector('.admin-login-art')?.getAttribute('data-tracking'),
    artRx: (document.querySelector('.admin-login-art') as HTMLElement).style.getPropertyValue('--art-rx'),
    stageX: (document.querySelector('.admin-login') as HTMLElement).style.getPropertyValue('--stage-x'),
  }));
  expect(interactive.tracking).toBe('true');
  expect(parseFloat(interactive.artRx)).toBeGreaterThan(0);
  expect(parseFloat(interactive.stageX)).not.toBe(0);

  await page.mouse.click(box.x + box.width * 0.65, box.y + box.height * 0.45);
  await page.waitForTimeout(120);
  await expect(page.locator('.admin-dial-pulse')).toHaveCount(1);
  await expect(page.locator('.admin-art-ripple')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/admin-login-interactive-light.png' });

  // Clicking empty stage emits an ambient ring ripple.
  await page.mouse.click(120, 460);
  await page.waitForTimeout(90);
  await expect(page.locator('.admin-stage-ripple')).toHaveCount(1);

  // Check dark mode with live motion.
  await page.locator('.admin-theme-toggle').click();
  await expect(page.locator('.theme-transition-origin')).toHaveCount(0);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/admin-login-live-dark.png' });

  expect(errors).toEqual([]);
});

test('reduced motion disables continuous login animations while keeping the orb synced to current second', async ({ page }) => {
  await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 844 });
  await page.goto('/admin/login');
  await expect(page.getByRole('heading', { name: '后台登录' })).toBeVisible();

  const secText = await page.locator('.admin-clock-seconds span').textContent();
  const sec = Number(secText);
  const state = await page.evaluate(() => {
    const sweep = document.querySelector('.admin-dial-sweep') as SVGGElement;
    const aurora = document.querySelector('.admin-aurora-blob.is-indigo')!;
    const orbit = document.querySelector('.admin-backdrop-orbit.is-outer')!;
    const colon = document.querySelector('.admin-dot-colon')!;
    return {
      sweepAnim: getComputedStyle(sweep).animationName,
      sweepAngleVar: sweep.style.getPropertyValue('--admin-sec-angle'),
      sweepTransform: getComputedStyle(sweep).transform,
      auroraAnim: getComputedStyle(aurora).animationName,
      orbitAnim: getComputedStyle(orbit).animationName,
      colonAnim: getComputedStyle(colon).animationName,
    };
  });

  expect(state.sweepAnim).toBe('none');
  expect(state.auroraAnim).toBe('none');
  expect(state.orbitAnim).toBe('none');
  expect(state.colonAnim).toBe('none');
  expect(state.sweepAngleVar).toBe(`${sec * 6}deg`);
  if (sec % 60 !== 0) {
    expect(state.sweepTransform).not.toBe('none');
  }
});
