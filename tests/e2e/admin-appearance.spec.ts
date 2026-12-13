import { expect, test, type Page } from '@playwright/test';
import { fixture, login } from './fixtures/backend';
import { createProjectDraft } from '../../src/admin/features/projects/projectForm';
import { createArticleDraft } from '../../src/admin/features/articles/articleForm';

test('login fits the viewport and preserves the password controls in both themes', async ({ page }) => {
  await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin/login');
  await expect(page.getByRole('heading', { name: '后台登录' })).toBeVisible();
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
    for (const theme of ['light', 'dark']) {
      if (await page.locator('html').evaluate(root => root.classList.contains('dark')) !== (theme === 'dark')) {
        await page.locator('.admin-theme-toggle').click();
      }
      await expect(page.getByRole('button', { name: '显示密码' })).toBeInViewport();
      await expect(page.getByRole('button', { name: '进入后台' })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/admin-login-${width}-${theme}.png`, animations: 'disabled' });
    }
  }
});

test('populated analytics dashboard reference, desktop and mobile appearance evidence', async ({ page }, info) => {
  const runtimeErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  const state = await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  state.projects.push(...['礼账 · LizhangApp', '松屿 · SONG ISLE', 'StillDue'].map((title, index) => ({ ...createProjectDraft(), title, id: `project-${index}`, slug: `project-${index}`, status: index === 2 ? 'draft' : 'published', created_at: '2026-09-01T00:00:00Z', updated_at: `2026-10-0${6 - index}T12:00:00Z` })));
  state.articles.push(...['让内容管理更顺手', '把复杂的问题慢慢拆开', '关于一次界面重构'].map((title, index) => ({ ...createArticleDraft(), title, id: `article-${index}`, slug: `article-${index}`, status: index === 2 ? 'draft' : 'published', created_at: '2026-09-01T00:00:00Z', updated_at: `2026-10-0${6 - index}T11:00:00Z` })));
  state.analytics = { ...state.analytics, todayViews: 286, totalViews: 12648, periodViews: 4238, articleClicks: 812, projectClicks: 546, totalArticleClicks: 2640, totalProjectClicks: 1802,
    daily: Array.from({ length: 30 }, (_, index) => ({ date: new Date(Date.parse('2026-09-08T00:00:00Z') + index * 86400000).toISOString().slice(0, 10), pageViews: 70 + index * 4 + Math.round(Math.sin(index * 1.8) * 40), articleClicks: 10 + index % 11, projectClicks: 7 + index % 8 })),
    articles: state.articles.map((row, index) => ({ id: row.id, title: row.title, slug: row.slug, status: row.status, clicks: [462, 350, 0][index], totalClicks: [1530, 1110, 0][index] })),
    projects: state.projects.map((row, index) => ({ id: row.id, title: row.title, slug: row.slug, status: row.status, clicks: [321, 225, 0][index], totalClicks: [1028, 774, 0][index] })),
  };
  await login(page);
  await expect(page.getByTestId('period-views')).toHaveText('4,238');
  const overflows: { viewport: string; theme: string; width: number; elements: unknown[] }[] = [];
  for (const viewport of [{ name: 'reference', width: 965, height: 723 }, { name: 'laptop', width: 1200, height: 720 }, { name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const theme of ['light', 'dark']) {
      if (await page.evaluate(() => document.documentElement.classList.contains('dark')) !== (theme === 'dark')) {
        await page.locator('.admin-theme-toggle').click();
        await expect(page.locator('.theme-transition-origin')).toHaveCount(0);
      }
      await page.evaluate(() => scrollTo(0, 0));
      if (viewport.width > 800) await expectAlignedDashboard(page);
      const screenshot = await page.screenshot({ path: `test-results/admin-analytics-${viewport.name}-${theme}.png`, fullPage: viewport.name !== 'reference' && viewport.name !== 'laptop', animations: 'disabled' });
      await info.attach(`analytics-${viewport.name}-${theme}`, { body: screenshot, contentType: 'image/png' });
      const overflow = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, elements: [...document.querySelectorAll('body *')].map(element => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, class: element.className, x: rect.x, right: rect.right, width: rect.width };
      }).filter(element => element.width > 0 && element.right > innerWidth + 1) }));
      if (overflow.width > viewport.width) overflows.push({ viewport: viewport.name, theme, ...overflow });
    }
  }
  await info.attach('overflow-diagnostics', { body: JSON.stringify(overflows, null, 2), contentType: 'application/json' });
  await info.attach('browser-errors', { body: JSON.stringify({ runtimeErrors, consoleErrors }, null, 2), contentType: 'application/json' });
  expect(overflows.map(({ viewport, theme, width }) => ({ viewport, theme, width }))).toEqual([]);
  expect(runtimeErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

async function expectAlignedDashboard(page: Page) {
  const panels = await page.locator('.admin-dashboard-content > .admin-card').evaluateAll(cards => cards.map(card => {
    const { top, bottom } = card.getBoundingClientRect();
    const heading = card.querySelector('h2')!.getBoundingClientRect();
    return { top, bottom, heading: heading.top };
  }));
  expect(panels).toHaveLength(2);
  expect(panels[0]).toEqual(panels[1]);
  const list = page.locator('.admin-recent-list');
  await expect(list.locator('.admin-recent-item')).toHaveCount(6);
  expect(await list.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true);
}

test('dashboard keeps both panels aligned with sparse clicks, long titles and an expanded daily table', async ({ page }) => {
  const state = await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  const titles = [
    'Android 原生毛玻璃弹窗实践与性能优化', '从第一行代码到产品上线', '如何为本地应用设计加密备份',
    'Android 提醒引擎的可靠性实践', '搭建轻量开发环境', '把数据留在设备上',
    '重新整理网站导航', '每周回顾', '移动端的阅读体验', '用颜色区分信息', '写作工具', '关于松屿',
  ];
  state.projects.push(...['礼账', 'StillDue'].map((title, i) => ({
    ...createProjectDraft(), title, status: 'published', id: `p-${i}`, slug: `app-${i}`,
    created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-12T00:00:00Z',
  })));
  state.articles.push(...titles.map((title, i) => ({
    ...createArticleDraft(), title: title + ' · 设计笔记与实践记录', status: 'published', id: `a-${i}`, slug: `note-${i}`,
    created_at: '2026-11-01T00:00:00Z', updated_at: new Date(Date.parse('2026-12-06T12:00:00Z') - i * 86400000).toISOString(),
  })));
  const views = [8, 1, 4, 0, 0, 15, 0, 1, 19, 8, 2, 0, 0, 1, 1, 2, 7, 3, 1, 0, 2, 1, 0, 5, 3, 1, 0, 1, 2, 31];
  state.analytics = { ...state.analytics, todayViews: 31, totalViews: 386, periodViews: views.reduce((sum, n) => sum + n, 0),
    articles: state.articles.map((row, i) => ({ ...row, clicks: i ? 0 : 2, totalClicks: i ? 0 : 2 })),
    projects: state.projects.map((row, i) => ({ ...row, clicks: i ? 4 : 20, totalClicks: i ? 20 : 40 })),
    endDate: '2026-12-13', articleClicks: 2, projectClicks: 24, totalArticleClicks: 2, totalProjectClicks: 60,
    daily: views.map((pageViews, i) => ({
      date: new Date(Date.parse('2026-11-14T00:00:00Z') + i * 86400000).toISOString().slice(0, 10), pageViews,
      articleClicks: i === 22 ? 2 : 0, projectClicks: [5, 4, 0, 3, 3, 0, 5, 2, 0, 0, 2][i - 19] ?? 0,
    })),
  };
  await page.setViewportSize({ width: 1920, height: 1080 });
  await login(page);
  await expect(page.getByTestId('project-clicks')).toHaveText('24');
  await expect(page.locator('.admin-analytics-distribution-values')).toContainText('7.7%');
  await expectAlignedDashboard(page);
  await page.screenshot({ path: 'test-results/admin-dashboard-wide.png', animations: 'disabled' });
  await page.locator('.admin-dashboard-content').screenshot({ path: 'test-results/admin-dashboard-panels.png', animations: 'disabled' });
  await page.getByText('查看每日数据', { exact: true }).click();
  await expectAlignedDashboard(page);
  await page.getByLabel('统计时段', { exact: true }).selectOption('90');
  await expect(page.locator('.admin-click-metric.is-article .admin-click-bars span')).toHaveCount(90);
  for (const width of [1280, 901, 810, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    if (width > 800) await expectAlignedDashboard(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `viewport ${width}`).toBe(width);
  }
});
