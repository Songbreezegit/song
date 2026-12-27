import { expect, test, type Locator } from '@playwright/test';
import { createArticleDraft } from '../../src/admin/features/articles/articleForm';
import { fixture, login } from './fixtures/backend';

// Inspect the first paint, so this also catches inputs that would otherwise
// remain interactive or enter a save payload until an animation finishes.
async function clickAndInspect(button: Locator) {
  await button.scrollIntoViewIfNeeded();
  return button.evaluate(async node => {
    if (!(node instanceof HTMLButtonElement)) throw new Error('Expected a button');
    node.focus({ preventScroll: true });
    node.click();
    await new Promise<number>(resolve => requestAnimationFrame(resolve));
    const outlines = [...document.querySelectorAll<HTMLElement>('.admin-motion-exit')];
    return {
      animations: document.getAnimations().map(animation => animation.id).filter(id => id.startsWith('admin-')),
      exitsAreInert: outlines.every(outline => outline.inert && !outline.childNodes.length && !outline.closest('form')),
    };
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`article additions and removals update immediately with motion preference ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const state = await fixture(page);
    state.articles.push({ ...createArticleDraft(), id: 'motion', slug: 'motion', title: 'Draft',
      tags: ['one', 'two'], created_at: '', updated_at: '' });
    await login(page);
    await expect(page).toHaveURL(/dashboard$/);
    await page.goto('/admin/articles/motion');
    const tag = page.locator('#article-tags');
    await tag.fill('three');
    await tag.press('Enter');
    await expect(tag).toBeFocused();
    const removed = await clickAndInspect(page.getByRole('button', { name: '移除标签 one' }));
    expect(removed.exitsAreInert).toBe(true);
    expect(removed.animations).toEqual(reducedMotion === 'reduce' ? [] : expect.arrayContaining(['admin-move', 'admin-exit']));
    await expect(page.getByRole('button', { name: '移除标签 one' })).toHaveCount(0);

    const addSection = page.getByRole('button', { name: '添加小节' });
    await addSection.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const added = await clickAndInspect(addSection);
    expect(added.animations).toEqual(reducedMotion === 'reduce' ? [] : expect.arrayContaining(['admin-enter']));
    await page.locator('#article-section-0-heading').fill('Body');
    await page.getByRole('button', { name: '添加表格' }).click();
    await page.getByRole('button', { name: '新增行' }).click();
    const cell = page.getByLabel('单元格 2, 2');
    await cell.fill('keep');
    const kept = await cell.elementHandle();
    await page.getByRole('button', { name: '删除列 1' }).click();
    await page.getByRole('button', { name: '删除行 1' }).click();
    await expect(page.getByLabel('单元格 1, 1')).toHaveValue('keep');
    expect(await kept.evaluate(node => node.isConnected)).toBe(true);
    await kept.dispose();
    await page.getByRole('button', { name: '保存当前状态' }).click();
    await expect(page.getByRole('status')).toContainText('文章保存更新成功');
    expect(state.articles[0].tags).toEqual(['two', 'three']);
    expect(state.articles[0].content.sections[0].table.rows).toEqual([['keep']]);
    await expect(page.locator('.admin-motion-exit')).toHaveCount(0);
  });
}
