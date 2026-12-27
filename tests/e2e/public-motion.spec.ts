import { test, expect, type Page } from '@playwright/test';

const local = 'http://127.0.0.1:5175/zh/';
const errors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const problems: string[] = [];
  errors.set(page, problems);
  page.on('pageerror', error => problems.push(error.message));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(() => sessionStorage.setItem('song-isle-intro', 'seen'));
});

test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

async function animationLog(page: Page) {
  const animations: string[] = [];
  await page.exposeFunction('logMotion', (name: string) => animations.push(name));
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      if (event.animationName.startsWith('isle-')) {
        void (window as Window & { logMotion?: (name: string) => void }).logMotion?.(event.animationName);
      }
    });
  });
  return animations;
}

for (const mobile of [false, true]) {
  test.describe(mobile ? 'touch scroll' : 'desktop scroll', () => {
    test.use({ hasTouch: mobile, isMobile: mobile, viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 840 } });

    test('a chapter softens at either edge and replays only after a full exit', async ({ page }) => {
      await page.goto(local);
      await expect(page.locator('.site-loader')).toHaveCount(0);
      // Center the chapter after the content above it has its final geometry.
      await expect(page.locator('#work .project-link').first()).toBeAttached();
      await page.evaluate(() => document.fonts.ready);
      const chapter = page.locator('.notes-heading');
      await chapter.evaluate(el => {
        el.addEventListener('animationstart', event => {
          if ((event as AnimationEvent).animationName === 'isle-line') {
            el.dataset.draws = String(Number(el.dataset.draws ?? 0) + 1);
          }
        });
      });

      const clear = async (draws: number) => {
        await expect(chapter).toHaveCSS('filter', 'none');
        await expect(chapter).toHaveCSS('mask-image', 'none');
        await expect(chapter).toHaveCSS('opacity', '1');
        await expect(chapter).toHaveCSS('transform', 'none');
        await expect(chapter).toHaveAttribute('data-draws', String(draws));
      };
      const soft = async () => {
        await expect.poll(() => chapter.evaluate(el => {
          const { filter, opacity, maskImage, maskPosition } = getComputedStyle(el);
          return filter.startsWith('blur(') && Number(opacity) > 0 && Number(opacity) < 1
            && maskImage.startsWith('linear-gradient(') && maskPosition !== '50% 50%';
        }), { intervals: [25, 40] }).toBe(true);
      };
      const center = () => chapter.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await center();
      await soft();
      await clear(1);

      let draws = 1;
      for (const edge of ['top', 'bottom']) {
        const position = (fraction: number) => chapter.evaluate(async (el, { edge, fraction }) => {
          const { top, height } = el.getBoundingClientRect();
          const header = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
          const y = edge === 'top' ? header - height * (1 - fraction) : innerHeight - height * fraction;
          window.scrollBy({ top: top - y, behavior: 'instant' });
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        }, { edge, fraction });

        await position(.24);
        await soft();
        await expect(chapter).toHaveAttribute('data-reveal-edge', edge);
        await expect(chapter).toBeInViewport();
        await clear(draws);
        for (const fraction of [.37, .3, .04, .11]) await position(fraction);
        await center();
        await clear(draws);

        await position(-.5);
        await expect(chapter).toHaveCSS('opacity', '0');
        await center();
        await soft();
        await clear(++draws);
      }
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect(chapter).toHaveCSS('opacity', '0');
      await center();
      await soft();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(await page.locator('.reveal').evaluateAll(els => els.every(el => {
        const { filter, opacity, transform, maskImage } = getComputedStyle(el);
        return filter === 'none' && opacity === '1' && transform === 'none' && maskImage === 'none';
      }))).toBe(true);
      await expect(chapter.locator('h2 .sage-text')).toHaveCSS('animation-name', 'none');
    });
  });
}

test('hero draws once, CTA stays in the same document and project details return focus', async ({ page }) => {
  const animations = await animationLog(page);
  await page.goto(local);
  await expect(page.locator('.site-loader')).toHaveCount(0);
  await expect.poll(() => animations).toEqual(expect.arrayContaining(['isle-ray', 'isle-underline', 'isle-orbit', 'isle-nap']));
  const origin = await page.evaluate(() => performance.timeOrigin);
  await page.locator('.hero-copy .cta').first().click();
  await expect(page).toHaveURL(local + 'notes');
  await expect.poll(() => page.locator('#notes').evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(86);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  await expect(page.locator('#main-nav [href="/zh/notes"]')).toHaveAttribute('aria-current', 'location');
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goForward();
  await expect.poll(() => page.locator('#notes').evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(86);
  await page.locator('#main-nav [href="/zh/work"]').click();
  await expect(page).toHaveURL(local + 'work');
  await expect.poll(() => page.locator('#work').evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(86);
  const project = page.locator('.project-grid .project-link').first();
  // Enter by keyboard to exercise :focus-visible after the pointer navigation.
  await page.locator('.hero-cat').press('Tab');
  const tablet = page.locator('.scene-hotspot-work');
  await expect(tablet).toBeFocused();
  await tablet.press('Tab');
  await expect(project).toBeFocused();
  await expect(project.locator('h3 span')).toHaveCSS('background-size', '100% 2px');
  await project.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => animations).toContain('isle-detail');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => animations).toContain('isle-dismiss');
  await expect(project).toBeFocused();
  expect(animations.filter(name => name === 'isle-underline')).toHaveLength(1);
});

test('mobile locale changes keep the notes section aligned and add one history entry', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(local + 'notes?source=preview');
  await expect(page.locator('.site-loader')).toHaveCount(0);
  const notesTop = () => page.locator('#notes').evaluate(el => Math.round(el.getBoundingClientRect().top));
  await expect.poll(notesTop).toBe(86);
  await page.getByRole('button', { name: '切换为 English', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/notes\?source=preview$/);
  await expect.poll(notesTop).toBe(86);
  await expect(page.locator('#main-nav [aria-current]')).toHaveText('Notes');
  await page.goBack();
  await expect(page).toHaveURL(local + 'notes?source=preview');
  await expect.poll(notesTop).toBe(86);
  await expect(page.locator('#main-nav [aria-current]')).toHaveText('笔记');
});

test('mobile menu, archive filtering and reading progress work together', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const animations = await animationLog(page);
  await page.goto(local);
  await expect(page.locator('.site-loader')).toHaveCount(0);
  const initialWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const headerActionsStyle = await page.locator('.header-actions').evaluate(el => {
    const r = el.getBoundingClientRect();
    return { display: getComputedStyle(el).display, left: r.left, right: r.right };
  });
  expect(headerActionsStyle.display).toBe('flex');
  expect(headerActionsStyle.left).toBeGreaterThanOrEqual(0);
  expect(headerActionsStyle.right).toBeLessThanOrEqual(390);
  await expect(page.locator('#main-nav')).toBeHidden();
  await page.locator('.menu-toggle').click();
  await expect.poll(() => animations).toContain('isle-menu');
  await page.keyboard.press('Escape');
  await expect(page.locator('#main-nav')).toBeHidden();
  await page.locator('.menu-toggle').click();
  await page.locator('#main-nav a[href="/zh/notes"]').click();
  await expect(page.locator('#main-nav')).toBeHidden();
  await expect.poll(() => page.locator('#notes').evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(86);
  await page.locator('.notes-bottom button').click();
  const filter = page.locator('.note-filters button').filter({ hasText: '设计' });
  const firstRow = page.locator('.note-archive-list .note-row').first();
  await expect(firstRow).toHaveCSS('animation-name', 'isle-rise');
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => animations).toContain('isle-filter');
  await expect(page.locator('.note-archive-list .note-meta').first()).toContainText('设计');
  await expect(firstRow).toHaveCSS('animation-name', 'isle-rise');
  await page.locator('.note-stack button').first().click();
  const dialog = page.getByRole('dialog');
  const body = page.locator('.detail-body');
  await expect(body).toBeVisible();
  await expect(dialog.locator('.detail-mobile-intro')).not.toHaveAttribute('aria-hidden', 'true');
  await expect(dialog.locator('.detail-mobile-title')).toHaveAttribute('aria-hidden', 'true');
  expect(await body.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
  // Chromium can report clipped descendant content in scrollHeight. Try to move
  // the outer dialog and verify the close button stays fully in view.
  const close = dialog.getByRole('button', { name: '关闭详情' });
  await expect(dialog).toHaveCSS('overflow-y', 'clip');
  expect(await dialog.evaluate(el => {
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  })).toBe(0);
  await expect(close).toBeInViewport({ ratio: 1 });
  if (await page.evaluate(() => CSS.supports('timeline-scope: --reading') && CSS.supports('animation-timeline: scroll()'))) {
    await body.evaluate(el => el.scrollTop = (el.scrollHeight - el.clientHeight) / 2);
    await expect.poll(() => page.locator('.detail-header').evaluate(el => {
      const transform = getComputedStyle(el, '::after').transform;
      return Math.round(new DOMMatrixReadOnly(transform).a * 10);
    })).toBe(5);
  }
  const wrapBtn = dialog.getByRole('button', { name: '自动换行' }).first();
  await expect(wrapBtn).toBeVisible();
  await wrapBtn.scrollIntoViewIfNeeded();
  await wrapBtn.click();
  await expect(dialog.getByRole('button', { name: '横向滚动' }).first()).toHaveAttribute('aria-pressed', 'true');
  expect(await dialog.evaluate(el => el.scrollTop)).toBe(0);
  await expect(close).toBeInViewport({ ratio: 1 });
  const nextBtn = dialog.locator('.detail-pager-btn.is-next');
  await expect(nextBtn).toBeVisible();
  const firstUrl = page.url();
  const historyLength = await page.evaluate(() => history.length);
  await nextBtn.scrollIntoViewIfNeeded();
  await nextBtn.click();
  await expect.poll(() => page.url()).not.toBe(firstUrl);
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  expect(await dialog.evaluate(el => el.scrollTop)).toBe(0);
  expect(await body.evaluate(el => el.scrollTop)).toBe(0);
  await expect(dialog.locator('#detail-title')).toBeFocused();
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  // A reserved scrollbar gutter can make the content area narrower than the viewport.
  expect(await page.evaluate(() => innerWidth)).toBe(390);
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBe(initialWidth);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test('reduced motion skips entrance, interaction effects and smooth scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const animations = await animationLog(page);
  await page.goto(local);
  await expect(page.locator('.site-loader')).toHaveCount(0);
  await expect(page.locator('.hero-copy')).toHaveCSS('opacity', '1');
  await expect(page.locator('.hero-ink')).toBeHidden();
  await page.locator('.hero-cat').click();
  await expect(page.locator('.hero-ink')).toBeHidden();
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await page.locator('.hero-copy .cta').first().click();
  await expect(page.locator('#notes')).toBeInViewport();
  await page.locator('.project-stage').first().hover({ position: { x: 40, y: 30 } });
  await expect(page.locator('.project-tilt').first()).toHaveCSS('transform', 'none');
  await page.locator('.project-grid .project-link').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(animations).toEqual([]);
});

test('the cat reacts repeatedly and covers return to rest after the pointer leaves', async ({ page }) => {
  const animations = await animationLog(page);
  await page.goto(local);
  await expect(page.locator('.site-loader')).toHaveCount(0);
  const cat = page.getByRole('button', { name: '摸摸小猫' });
  await cat.hover();
  const hintOpacity = () => cat.evaluate(el => getComputedStyle(el, '::after').opacity);
  await expect.poll(hintOpacity).toBe('1');
  await cat.click();
  await expect.poll(() => animations.filter(name => name === 'isle-heart').length).toBe(3);
  await expect.poll(hintOpacity).toBe('0');
  await cat.press('Enter');
  await expect.poll(() => animations.filter(name => name === 'isle-heart').length).toBe(6);

  const stage = page.locator('.project-stage').first();
  const cover = stage.locator('.project-tilt');
  await stage.hover({ position: { x: 32, y: 30 } });
  await expect(cover).toHaveCSS('transform', /matrix3d/);
  await page.mouse.move(0, 0);
  await expect(cover).toHaveCSS('transform', 'none');
  const more = page.locator('[aria-controls="more-projects"]');
  await more.click();
  await expect(page.locator('#more-projects')).toBeVisible();
  await more.click();
  await expect(page.locator('#more-projects')).toBeHidden();
});

test.describe('touch gestures', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('tap the cat or a project without triggering mouse tilt', async ({ page }) => {
    await page.goto(local);
    await expect(page.locator('.site-loader')).toHaveCount(0);
    await expect(page.locator('.studio-clock-card, .studio-clock-dial-svg')).toHaveCount(0);
    await page.locator('.hero-cat').tap();
    await expect(page.locator('.cat-hearts path')).toHaveCount(3);
    expect(await page.locator('.hero-art').evaluate(el => el.scrollTop)).toBe(0);
    const stage = page.locator('.project-stage').first();
    await stage.tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(stage.locator('.project-tilt')).toHaveCSS('transform', 'none');
    await page.locator('.detail-header button').tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
