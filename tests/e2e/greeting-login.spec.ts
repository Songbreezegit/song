import { expect, test } from '@playwright/test';
import { fixture } from './fixtures/backend';

test.beforeEach(async ({ page }) => {
  await fixture(page);
  await page.addInitScript(() => sessionStorage.setItem('song-isle-intro', 'seen'));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
});

for (const [lang, greeting, label, activation] of [
  ['zh', '你好', '后台登录', 'click'],
  ['en', "Hi, I'm Songyu.", 'Admin login', 'keyboard'],
  ['ja', 'こんにちは、松屿です。', '管理者ログイン', 'tap'],
] as const) {
  test.describe(lang + ' greeting', () => {
    test.use(activation === 'tap' ? { hasTouch: true, viewport: { width: 375, height: 812 } } : {});

    test('opens login from the greeting and keeps both footers free of admin links', async ({ page }) => {
      await page.goto('/' + lang + '/');
      const entry = page.getByRole('link', { name: greeting + ' · ' + label, exact: true });
      await expect(entry).toHaveText(greeting);
      await expect(entry).toHaveAttribute('href', '/admin/login');
      await expect(page.locator('a[href="/admin/login"]')).toHaveCount(1);
      await expect(page.locator('footer')).not.toContainText(label);
      await expect(page.locator('footer .footer-top-link')).toBeVisible();

      if (activation === 'tap') {
        await entry.tap();
      } else if (activation === 'keyboard') {
        await entry.focus();
        await page.keyboard.press('Enter');
      } else {
        await entry.click();
      }
      await expect(page).toHaveURL(/\/admin\/login$/);
      await expect(page.getByRole('heading', { name: '后台登录', exact: true })).toBeVisible();

      await page.goto('/' + lang + '/missing-page');
      await expect(page.locator('footer .footer-registration')).toBeVisible();
      await expect(page.locator('footer a[href^="/admin"]')).toHaveCount(0);
      await expect(page.locator('footer')).not.toContainText(label);
    });
  });
}

test.describe('mobile greeting', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' });

  test('the footer returns to the greeting and its dot also opens login', async ({ page }) => {
    await page.goto('/zh/contact');
    const top = page.getByRole('link', { name: '回到顶部' });
    await page.locator('.site-loader').waitFor({ state: 'hidden' });
    await top.scrollIntoViewIfNeeded();
    await expect(top).toBeInViewport();
    await top.tap();
    const greeting = page.getByRole('link', { name: '你好 · 后台登录' });
    await expect(greeting).toBeInViewport();
    const rect = await greeting.boundingBox();
    expect(rect?.height).toBeGreaterThanOrEqual(44);
    await greeting.locator('.studio-pulse-dot').tap();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('heading', { name: '后台登录', exact: true })).toBeVisible();
  });
});
