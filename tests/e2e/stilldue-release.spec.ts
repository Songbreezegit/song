import { test, expect } from '@playwright/test';
import { fixture } from './fixtures/backend';

for (const [language, label] of [
  ['zh', '从 Google Play 下载'],
  ['en', 'Get it on Google Play'],
  ['ja', 'Google Play で入手'],
] as const) {
  test(`StillDue ${language}：Google Play 正式版和官网可分别访问`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const state = await fixture(page);
    state.projects.push({
      id: '44aa24c7-46b3-47d2-915b-970ed67d7997', slug: 'stilldue', title: 'StillDue',
      status: 'published', featured: true, category: 'android', category_label: 'Android',
      year: '2026', subtitle: 'Persistent Reminders', tagline: '提醒', description: '持续提醒',
      overview: 'StillDue 安卓版', features: ['提醒'], tech_stack: ['Kotlin'], development_notes: '',
      github_url: '', live_url: 'https://stilldue.songisle.xyz', sort_order: 1,
    });
    await page.goto(`/${language}/?project=stilldue`);
    const dialog = page.getByRole('dialog');
    const links = dialog.locator('.detail-actions a');
    await expect(links).toHaveCount(2);
    await expect(links.first()).toHaveAccessibleName(label);
    await expect(links.first()).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=com.stilldue.android');
    await expect(links.last()).toHaveAttribute('href', 'https://stilldue.songisle.xyz/');
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}
