import { expect, test } from '@playwright/test';
import { fixture, login } from './fixtures/backend';

const links = {
  youtube: 'https://www.youtube.com/@example',
  x: 'https://x.com/example',
  instagram: 'https://www.instagram.com/example/',
  tiktok: 'https://www.tiktok.com/@example',
};

test('public defaults link directly to the four verified profiles', async ({ page }) => {
  await page.goto('http://127.0.0.1:5175/zh/contact');
  const rows = page.locator('#contact .social-link');
  await expect(rows).toHaveCount(8);
  const actual = await rows.evaluateAll(items => items.slice(4).map(item => [
    item.querySelector('strong')?.textContent, item.querySelector('small')?.textContent, item.getAttribute('href'),
  ]));
  expect(actual).toEqual([
    ['YouTube', '@dogfishgcordialf', 'https://www.youtube.com/@dogfishgcordialf'],
    ['X', '@song_breezed', 'https://x.com/song_breezed'],
    ['Instagram', '@song_breezee', 'https://www.instagram.com/song_breezee/'],
    ['TikTok', '@song_breeze', 'https://www.tiktok.com/@song_breeze'],
  ]);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [390, 375, 360, 350, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await rows.evaluateAll(items => ({
      columns: new Set(items.map(item => item.getBoundingClientRect().left)).size,
      truncated: items.flatMap(item => {
        const name = item.querySelector('small');
        return name && name.scrollWidth > name.clientWidth ? [name.textContent] : [];
      }),
    }));
    expect(layout, `social links at ${width}px`).toEqual({ columns: width < 350 ? 1 : 2, truncated: [] });
  }
});

test('the contact list honors the configured X profile without showing the old availability note', async ({ page }) => {
  const state = await fixture(page);
  const contact = state.site_settings[0].contact;
  contact.x = links.x;
  contact.xUser = '@example';
  await page.goto('/zh/contact');
  const section = page.locator('#contact');
  const x = section.locator('a.social-link').filter({ has: page.locator('.social-icon-x') });
  await expect(x).toHaveAttribute('href', contact.x);
  await expect(x).toContainText(contact.xUser);
  await expect(section).not.toContainText(contact.status);
  await expect(section).not.toContainText('网上见。');
  await expect(section).not.toContainText('欢迎开源协作与技术交流。');
  await expect(section.locator('.email-inline a')).toHaveAttribute('href', 'mailto:' + contact.email);
  await expect(section.locator('.social-link')).toHaveCount(8);
});

test('a cleared profile or invalid URL leaves no inactive row', async ({ page }) => {
  const state = await fixture(page);
  Object.assign(state.site_settings[0].contact, {
    youtube: '', instagram: 'javascript:void(0)', tiktok: 'https://www.tiktok.com/@example',
  });
  await page.goto('/zh/contact');
  await expect(page.locator('#contact .social-link strong')).toHaveText([
    'GitHub', 'Bilibili', '小红书', '抖音', 'TikTok',
  ]);
});

test('social profiles saved in site settings appear in order on desktop and mobile', async ({ page }) => {
  const state = await fixture(page);
  await login(page);
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto('/admin/site');
  for (const [platform, href] of Object.entries(links)) {
    await page.locator('#contact-' + platform).fill(href);
    await page.locator('#contact-' + platform + '-user').fill('@example');
  }
  await page.getByRole('button', { name: '保存全站设置', exact: true }).click();
  await expect(page.getByText('站点设置已成功保存！')).toBeVisible();
  expect(state.site_settings[0].contact.status).toBe('Database contact');

  for (const [language, width] of [['zh', 1440], ['en', 390], ['ja', 360]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/' + language + '/contact');
    const rows = page.locator('#contact .social-link');
    await expect(rows.locator('strong')).toHaveText([
      'GitHub', 'Bilibili', '小红书', '抖音', 'YouTube', 'X', 'Instagram', 'TikTok',
    ]);
    await expect(rows.locator('.social-icon-tile svg')).toHaveCount(8);
    await expect(page.locator('#contact')).not.toContainText('See you on the internet.');
    const profiles = await rows.evaluateAll(items => items.slice(4).map(item => ({
      href: item.getAttribute('href'), user: item.querySelector('small')?.textContent,
      target: item.getAttribute('target'), rel: item.getAttribute('rel'),
      fits: item.getBoundingClientRect().right <= window.innerWidth && item.scrollWidth <= item.clientWidth,
    })));
    expect(profiles).toEqual(Object.values(links).map(href => ({
      href, user: '@example', target: '_blank', rel: 'noopener noreferrer', fits: true,
    })));
  }
});
