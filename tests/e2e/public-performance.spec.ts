import { expect, test } from '@playwright/test';
import { fixture } from './fixtures/backend';
import { createProjectDraft } from '../../src/admin/features/projects/projectForm';

const base = 'http://127.0.0.1:5175/zh/';

test('a slow settings request does not hold a deep link on the home section or undo manual scrolling', async ({ page }) => {
  await fixture(page);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/site_settings?*', async route => {
    await held;
    await route.fallback();
  });
  try {
    await page.goto('/zh/notes', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#notes h2')).toBeInViewport();
    await expect(page.locator('#work .data-state')).toBeVisible();
    await page.mouse.wheel(0, -10000);
    await expect(page.locator('#home h1')).toBeInViewport();
  } finally {
    release();
  }
  await expect(page.locator('.hero-description')).toHaveText('Database introduction');
  await expect(page.locator('#home h1')).toBeInViewport();
});

test('a slow illustration never blocks navigation or pulls the other theme and distant covers into the first screen', async ({ page }) => {
  const state = await fixture(page);
  const src = '/assets/work/work-project-cover-fuji.webp';
  state.projects.push({
    ...createProjectDraft(), id: 'cover', slug: 'cover', title: 'Cover project',
    cover_image: src, status: 'published', created_at: '', updated_at: '',
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const images: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'image') images.push(new URL(request.url()).pathname);
  });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/hero-studio-light.webp', async route => {
    await held;
    await route.continue();
  });

  try {
    await page.goto('/zh/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#home h1')).toBeVisible();
    await expect(page.locator('#work .project-grid h3')).toHaveText('Cover project');
    await expect(page.locator('#home .sketch-img-light')).toHaveJSProperty('naturalWidth', 0);
    await expect(page.locator('.site-loader')).toHaveCount(0);
    await expect(page.locator('#work .project-cover-main')).toHaveCount(0);
    expect(images.some(path => path.endsWith('hero-studio-dark.webp'))).toBe(false);
    expect(images.filter(path => path.startsWith('/assets/work/'))).toEqual([]);
    await page.locator('#main-nav [href="/zh/work"]').click();
    await expect(page.locator('#work .project-cover').first()).toHaveAttribute('data-state', 'loaded');
    expect(images).toContain(src);
    await expect(page.locator('#work .project-cover').first()).toBeInViewport();
  } finally {
    release();
  }
  await expect(page.locator('#home .sketch-img-light')).toHaveAttribute('data-loaded', 'true');
});

test('the navigation wordmark, its CSS mask and the preload share one transfer', async ({ page }) => {
  await page.goto(base);
  const logo = page.locator('.brand img');
  const downloads = await logo.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(resolve));
    return performance.getEntriesByName(image.currentSrc, 'resource')
      .filter(entry => (entry as PerformanceResourceTiming).transferSize > 0).length;
  });
  expect(downloads).toBe(1);
});

test('a cold theme switch keeps the loaded drawing until the other ink is ready', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/hero-studio-dark.webp', async route => {
    await held;
    await route.continue();
  });
  const drawing = page.locator('#home .sketch-figure');
  const previous = () => drawing.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await expect(drawing.locator('.sketch-img-light')).toHaveAttribute('data-loaded', 'true');
    const size = await drawing.boundingBox();
    await page.locator('.header-actions > .icon-button').first().click();
    await expect(drawing.locator('.sketch-img-dark')).toBeVisible();
    await expect.poll(previous).toContain('hero-studio-light.webp');
    expect(await drawing.boundingBox()).toEqual(size);
  } finally {
    release();
  }
  await expect(drawing.locator('.sketch-img-dark')).toHaveAttribute('data-loaded', 'true');
  await expect.poll(previous).toBe('none');
});

test('narrow layouts put section titles before content and let the menu leave without stealing focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  const toggle = page.locator('.menu-toggle');
  const menu = page.locator('#main-nav');
  await toggle.press('Enter');
  await expect(menu.locator('[aria-current]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.click();
  await expect(menu).toBeVisible();
  await page.locator('#home .hero-meta').click();
  await expect(menu).toBeHidden();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const section of ['work', 'notes', 'contact']) {
      const layout = await page.locator('#' + section).evaluate(root => {
        const title = root.querySelector('h2')!.getBoundingClientRect();
        const art = root.querySelector('.sketch-figure')!.getBoundingClientRect();
        return { parallel: title.left < art.left && title.top <= art.bottom, overflows: root.scrollWidth > root.clientWidth };
      });
      expect(layout, section + ' at ' + width).toEqual({ parallel: true, overflows: false });
    }
  }
});

test('copy confirmation keeps the contact list in place and resets', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
  });
  await page.goto(base + 'contact');
  const button = page.locator('.email-copy-btn');
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const metrics = () => page.locator('#contact').evaluate(root => [
    root.querySelector('.email-copy-btn')!.getBoundingClientRect().width,
    root.querySelector('.socials')!.getBoundingClientRect().top - root.getBoundingClientRect().top,
  ]);
  const initial = await metrics();
  await button.click();
  await expect(button).toHaveAttribute('data-copied', 'true');
  await expect(page.locator('.email-card [role=status]')).not.toBeEmpty();
  expect(await metrics()).toEqual(initial);
  await expect(button).toHaveAttribute('data-copied', 'false');
  expect(await metrics()).toEqual(initial);
});
