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
  const canvasFrame0 = await page.evaluate(() => {
    const c = document.querySelector('.admin-backdrop-dot-wave') as HTMLCanvasElement;
    return { w: c.width, h: c.height, data: c.toDataURL() };
  });
  expect(canvasFrame0.w).toBeGreaterThan(0);
  expect(canvasFrame0.h).toBeGreaterThan(0);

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

  const canvasFrame1 = await page.evaluate(() => (document.querySelector('.admin-backdrop-dot-wave') as HTMLCanvasElement).toDataURL());
  expect(canvasFrame1).not.toBe(canvasFrame0.data);

  expect(laterSec).not.toBe(firstSec);
  expect(laterTransform).not.toBe(initialTransforms.sweepTransform);

  // Verify crisp zero-lag RAF glass tilt, parallax, glare, and click ripples.
  const art = page.locator('.admin-login-art');
  const box = (await art.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.2);
  await page.waitForTimeout(160);
  const interactive = await page.evaluate(() => ({
    tracking: document.querySelector('.admin-login-art')?.getAttribute('data-tracking'),
    artRx: (document.querySelector('.admin-login-art') as HTMLElement).style.getPropertyValue('--art-rx'),
    artGlare: (document.querySelector('.admin-login-art') as HTMLElement).style.getPropertyValue('--art-glare'),
    glassHx: (document.querySelector('.admin-login-art') as HTMLElement).style.getPropertyValue('--glass-hx'),
    stageX: (document.querySelector('.admin-login') as HTMLElement).style.getPropertyValue('--stage-x'),
  }));
  expect(interactive.tracking).toBe('true');
  expect(parseFloat(interactive.artRx)).toBeGreaterThan(2.5);
  expect(parseFloat(interactive.artGlare)).toBeGreaterThan(0.4);
  expect(parseFloat(interactive.glassHx)).toBeGreaterThan(42);
  expect(parseFloat(interactive.stageX)).not.toBe(0);

  await page.mouse.click(box.x + box.width * 0.65, box.y + box.height * 0.45);
  await page.waitForTimeout(120);
  await expect(page.locator('.admin-dial-pulse')).toHaveCount(1);
  await expect(page.locator('.admin-art-ripple')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/admin-login-interactive-light.png' });

  // Clicking empty stage emits an ambient ring ripple and dot-wave pulse.
  await page.mouse.move(110, 460);
  await page.mouse.click(120, 460);
  await page.waitForTimeout(260);
  await expect(page.locator('.admin-stage-ripple')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/admin-login-dot-wave-ripple-light.png' });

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

  // Read the displayed second and angle atomically, even at a second boundary.
  const state = await page.evaluate(() => {
    const sweep = document.querySelector('.admin-dial-sweep') as SVGGElement;
    const aurora = document.querySelector('.admin-aurora-blob.is-indigo')!;
    const orbit = document.querySelector('.admin-backdrop-orbit.is-outer')!;
    const colon = document.querySelector('.admin-dot-colon')!;
    return {
      second: Number(document.querySelector('.admin-clock-seconds span')!.textContent),
      sweepAnim: getComputedStyle(sweep).animationName,
      sweepAngleVar: sweep.style.getPropertyValue('--admin-sec-angle'),
      sweepTransform: getComputedStyle(sweep).transform,
      auroraAnim: getComputedStyle(aurora).animationName,
      orbitAnim: getComputedStyle(orbit).animationName,
      colonAnim: getComputedStyle(colon).animationName,
    };
  });

  const reducedFrame0 = await page.evaluate(() => (document.querySelector('.admin-backdrop-dot-wave') as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(300);
  const reducedFrame1 = await page.evaluate(() => (document.querySelector('.admin-backdrop-dot-wave') as HTMLCanvasElement).toDataURL());
  expect(reducedFrame1).toBe(reducedFrame0);

  expect(state.sweepAnim).toBe('none');
  expect(state.auroraAnim).toBe('none');
  expect(state.orbitAnim).toBe('none');
  expect(state.colonAnim).toBe('none');
  expect(state.sweepAngleVar).toBe(`${state.second * 6}deg`);
  if (state.second % 60 !== 0) {
    expect(state.sweepTransform).not.toBe('none');
  }
});

test.describe('mobile touch optimization', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('mobile frames the complete dial without overlap, trims layers, and responds to taps', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

    await fixture(page);
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/admin/login');
    await expect(page.getByRole('heading', { name: '后台登录' })).toBeVisible();
    await page.waitForTimeout(750);

    const layout = await page.evaluate(() => {
      const art = document.querySelector('.admin-login-art')!.getBoundingClientRect();
      const dial = document.querySelector('.admin-dial')!.getBoundingClientRect();
      const time = document.querySelector('.admin-clock-time')!.getBoundingClientRect();
      const meta = document.querySelector('.admin-clock-meta')!.getBoundingClientRect();
      const visibleMotes = [...document.querySelectorAll('.admin-mote')].filter(el => getComputedStyle(el).display !== 'none').length;
      return {
        scrollFits: document.documentElement.scrollWidth <= window.innerWidth,
        dialFitsArt: dial.left >= art.left - 1 && dial.right <= art.right + 1 && dial.top >= art.top - 1 && dial.bottom <= art.bottom + 1,
        timeClearOfDial: time.right <= dial.left + 1,
        metaClearOfDial: meta.right <= dial.left + 1,
        skyHidden: getComputedStyle(document.querySelector('.admin-aurora-blob.is-sky')!).display === 'none',
        dotWavePresent: (document.querySelector('.admin-backdrop-dot-wave') as HTMLCanvasElement).width > 0,
        visibleMotes,
        touchAction: getComputedStyle(document.querySelector('.admin-login-art')!).touchAction,
        sweepAnim: getComputedStyle(document.querySelector('.admin-dial-sweep')!).animationName,
      };
    });

    expect(layout.scrollFits).toBe(true);
    expect(layout.dialFitsArt).toBe(true);
    expect(layout.timeClearOfDial).toBe(true);
    expect(layout.metaClearOfDial).toBe(true);
    expect(layout.skyHidden).toBe(true);
    expect(layout.dotWavePresent).toBe(true);
    expect(layout.visibleMotes).toBe(6);
    expect(layout.touchAction).toBe('manipulation');
    expect(layout.sweepAnim).toBe('admin-dial-rotate');

    await page.screenshot({ path: 'test-results/admin-login-mobile-live-light.png' });

    const firstSec = await page.locator('.admin-clock-seconds span').textContent();
    await page.waitForTimeout(2200);
    expect(await page.locator('.admin-clock-seconds span').textContent()).not.toBe(firstSec);

    // Tapping the clock banner emits ripples and never leaves stuck 3D tilt.
    await page.locator('.admin-login-art').tap();
    await page.waitForTimeout(90);
    await expect(page.locator('.admin-dial-pulse')).toHaveCount(1);
    await expect(page.locator('.admin-art-ripple')).toHaveCount(1);
    expect(await page.locator('.admin-login-art').getAttribute('data-tracking')).toBeNull();
    await page.screenshot({ path: 'test-results/admin-login-mobile-tap-light.png' });

    await page.locator('.admin-theme-toggle').tap();
    await expect(page.locator('.theme-transition-origin')).toHaveCount(0);
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/admin-login-mobile-live-dark.png' });

    // Narrow tall phone (320×740) keeps clock banner visible with zero overlap.
    await page.setViewportSize({ width: 320, height: 740 });
    await page.waitForTimeout(160);
    const narrow = await page.evaluate(() => {
      const art = document.querySelector('.admin-login-art')!.getBoundingClientRect();
      const dial = document.querySelector('.admin-dial')!.getBoundingClientRect();
      const time = document.querySelector('.admin-clock-time')!.getBoundingClientRect();
      const meta = document.querySelector('.admin-clock-meta')!.getBoundingClientRect();
      return {
        scrollFits: document.documentElement.scrollWidth <= window.innerWidth,
        dialFitsArt: dial.left >= art.left - 1 && dial.right <= art.right + 1 && dial.top >= art.top - 1 && dial.bottom <= art.bottom + 1,
        timeClearOfDial: time.right <= dial.left + 1,
        metaClearOfDial: meta.right <= dial.left + 1,
      };
    });
    expect(narrow).toEqual({ scrollFits: true, dialFitsArt: true, timeClearOfDial: true, metaClearOfDial: true });
    await page.screenshot({ path: 'test-results/admin-login-320x740-dark.png' });

    // Phone landscape (844×390) keeps clock and entire login card within viewport.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(160);
    const landscape = await page.evaluate(() => {
      const card = document.querySelector('.admin-login-card')!.getBoundingClientRect();
      const art = document.querySelector('.admin-login-art')!.getBoundingClientRect();
      return {
        scrollFits: document.documentElement.scrollWidth <= window.innerWidth,
        cardBottomFits: card.bottom <= window.innerHeight + 1,
        artBottomFits: art.bottom <= window.innerHeight + 1,
      };
    });
    expect(landscape).toEqual({ scrollFits: true, cardBottomFits: true, artBottomFits: true });
    await page.screenshot({ path: 'test-results/admin-login-landscape-dark.png' });

    expect(errors).toEqual([]);
  });
});
