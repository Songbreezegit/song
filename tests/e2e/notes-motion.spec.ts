import { expect, test, type Page } from '@playwright/test';
import { createArticleDraft } from '../../src/admin/features/articles/articleForm';
import { fixture } from './fixtures/backend';

async function openNotes(page: Page, count = 12) {
  const state = await fixture(page);
  for (let i = 0; i < count; i++) {
    state.articles.push({
      ...createArticleDraft(), id: `article-${i}`, slug: `article-${i}`, title: `Note ${i}`,
      category: i < 4 ? 'Preview' : i % 2 ? 'Build' : 'Design', sort_order: i,
      content: { lead: 'Article', sections: [{ body: ['Reading text'] }] }, status: 'published',
    });
  }
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto('/zh/');
  await expect(page.locator('.site.is-ready')).toBeVisible();
  const toggle = page.locator('[aria-controls="notes-archive"]');
  await expect(toggle).toBeVisible();
  await toggle.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  return toggle;
}

test('closed archives do not allocate the archive list, even after a quick reopen', async ({ page }) => {
  const toggle = await openNotes(page, 124);
  const archive = page.locator('#notes-archive');
  const rows = archive.locator('.note-row');
  await expect(page.locator('.notes-grid article')).toHaveCount(4);
  await expect(archive.locator('*')).toHaveCount(0);
  await toggle.click();
  await expect(rows).toHaveCount(120);
  await expect(archive.getByRole('button', { name: 'Preview' })).toHaveCount(0);
  // Let opening settle, interrupt a real collapse, and wait beyond its original end.
  await archive.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  await toggle.press('Enter');
  await expect(archive).toHaveAttribute('inert', '');
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await archive.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  await expect(rows).toHaveCount(120);
  await expect(rows.first()).toBeVisible();
  await toggle.press('Enter');
  await expect(archive.locator('*')).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test('the last category wins without replacing matching rows or moving keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = await openNotes(page);
  await toggle.click();
  const filter = page.getByRole('group', { name: '按笔记分类筛选' });
  const rows = page.locator('#notes-archive .note-row');
  await expect(rows).toHaveCount(8);
  await rows.nth(1).evaluate(el => el.dataset.retained = 'true');
  const build = filter.getByRole('button', { name: 'Build' });
  await build.press('Enter');
  await expect(build).toBeFocused();
  await expect(build).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#note-results')).toHaveAttribute('aria-busy', 'false');
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toHaveAttribute('data-retained', 'true');
  await expect(rows.first()).toContainText('Build');
  // Interrupt the exit within one task, independent of browser/runner latency.
  await filter.evaluate(async group => {
    const [all, design] = Array.from(group.querySelectorAll('button'));
    design.click();
    await Promise.resolve();
    all.click();
  });
  await expect(rows).toHaveCount(8);
  await expect(page.locator('#note-results')).toHaveAttribute('aria-busy', 'false');
  await build.press('Enter');
  await expect(rows).toHaveCount(4);
  await toggle.click();
  await expect(rows).toHaveCount(0);
  await toggle.click();
  await expect(build).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('reduced motion skips note filtering and paging animations, including keyboard navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const toggle = await openNotes(page);
  await toggle.click();
  await page.getByRole('button', { name: 'Design' }).press('Enter');
  const list = page.locator('#note-results');
  await expect(list.locator('.note-row')).toHaveCount(4);
  expect(await list.evaluate(el => el.getAnimations().length)).toBe(0);
  const trigger = list.locator('button').first();
  await trigger.press('Enter');
  await page.locator('.detail-pager-btn.is-next').press('Enter');
  await expect(page.locator('#detail-title')).toHaveText('Note 5');
  await expect(page.locator('#detail-title')).toBeFocused();
  expect(await page.locator('.detail-body').evaluate(el => el.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await toggle.press('Enter');
  await expect(list).toHaveCount(0);
});

test('unavailable details never expose missing metadata as text', async ({ page }) => {
  await fixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto('/zh/?note=missing');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('未找到内容');
  await expect(dialog).not.toContainText('undefined');
});

test('copy feedback stays on the clicked code block, keeps its width and resets', async ({ page }) => {
  const state = await fixture(page);
  const code = { language: 'ts', snippet: 'const count = 42;' };
  state.articles.push({
    ...createArticleDraft(), id: 'example', slug: 'example', title: 'Example', status: 'published',
    content: { lead: 'Sample', sections: [{ body: [], code }, { body: [], code }] },
  });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
  });
  await page.goto('/zh/?note=example');
  const blocks = page.locator('.code-block');
  const copy = blocks.first().getByRole('button', { name: '复制', exact: true });
  const width = await copy.evaluate(el => el.clientWidth);
  await copy.click();
  const copied = blocks.first().getByRole('button', { name: '已复制', exact: true });
  await expect(copied).toBeVisible();
  expect(await copied.evaluate(el => el.clientWidth)).toBe(width);
  await expect(blocks.last().getByRole('button', { name: '复制', exact: true })).toBeVisible();
  await expect(copy).toBeVisible();
});
