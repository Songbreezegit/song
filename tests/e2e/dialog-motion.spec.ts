import { expect, test, type Page } from '@playwright/test';
import { createArticleDraft } from '../../src/admin/features/articles/articleForm';
import { fixture, login } from './fixtures/backend';
import { distributionFixture } from './fixtures/distribution';

const sample = 'http://127.0.0.1:5175/zh/';

async function track(page: Page) {
  const events: string[] = [];
  await page.exposeFunction('observePanel', (value: string) => events.push(value));
  await page.addInitScript(() => {
    const record = (window as Window & { observePanel?: (value: string) => void }).observePanel!;
    document.addEventListener('animationstart', event => {
      const node = event.target;
      if (!(node instanceof HTMLDialogElement)) return;
      record(event.animationName + event.pseudoElement);
      if (event.animationName === 'isle-dismiss' && node.open && document.body.style.overflow === 'hidden') {
        record('closing:' + node.querySelector('h2')?.textContent);
      }
    });
    document.addEventListener('transitionrun', event => {
      const node = event.target;
      if (!(node instanceof HTMLElement) || !node.matches('#main-nav,#admin-sidebar,.admin-sidebar-backdrop')) return;
      record([node.id || 'veil', event.propertyName, node.inert ? 'out' : 'in'].join(':'));
    });
  });
  return events;
}

const bothWays = [
  'isle-detail', 'isle-veil::backdrop', 'isle-soften::backdrop',
  'isle-dismiss', 'isle-unveil::backdrop', 'isle-refocus::backdrop',
];

test('project and note keep the correct content and backdrop until dismissal, including history', async ({ page }) => {
  const events = await track(page);
  await page.goto(sample + 'work');
  const panel = page.getByRole('dialog');
  const project = page.getByRole('button', { name: '查看项目：LizhangApp' });
  await project.click();
  await expect(panel).toContainText('LizhangApp');
  await expect.poll(() => events).toContain('isle-soften::backdrop');
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => events).toEqual(expect.arrayContaining([...bothWays, 'closing:LizhangApp']));
  await expect(project).toBeFocused();
  await page.goForward();
  await expect(panel).toContainText('LizhangApp');
  await page.mouse.click(3, 3);
  await expect(panel).toHaveCount(0);
  await expect(page).not.toHaveURL(/project=/);

  await page.setViewportSize({ width: 390, height: 844 });
  const note = page.getByRole('button', { name: '阅读：做产品之前先想清楚问题' });
  await note.click();
  await panel.getByRole('button', { name: '关闭详情' }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => events).toContain('closing:做产品之前先想清楚问题');
  await expect(note).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});

test('rapid Forward reverses an unfinished exit and reduced motion releases the top layer', async ({ page }) => {
  await page.goto(sample + 'work');
  const trigger = page.getByRole('button', { name: '查看项目：LizhangApp' });
  const dialog = page.getByRole('dialog');
  await trigger.click();
  await expect(dialog).toHaveCSS('transform', 'none');
  // Freeze the exit instead of relying on a race with the browser's history task.
  await page.addStyleTag({ content: '.motion-dialog[data-closing],.motion-dialog[data-closing]::backdrop { animation-play-state: paused !important }' });
  await page.goBack();
  await expect(dialog).toHaveAttribute('data-closing', 'true');
  await dialog.evaluate(el => el.getAnimations().forEach(animation => { animation.currentTime = 100; }));
  await page.goForward();
  await expect(dialog).not.toHaveAttribute('data-closing');
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveCSS('transform', 'none');
  await expect(dialog).toContainText('LizhangApp');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveAttribute('data-closing', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`admin confirms once and exits safely on Escape, backdrop or cancel (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 390, height: 844 });
    const events = await track(page);
    const state = await fixture(page);
    state.articles.push({ ...createArticleDraft(), id: 'check', slug: 'check', title: '测试草稿',
      created_at: '', updated_at: '' });
    await login(page);
    await expect(page).toHaveURL(/dashboard$/);
    await page.goto('/admin/articles');
    const trigger = page.getByRole('button', { name: '删除文章：测试草稿' });
    const panel = page.getByRole('dialog', { name: '删除文章？' });
    const deletes = () => state.requests.filter(r => r.method === 'DELETE' && r.pathname.endsWith('/articles'));
    for (const method of ['escape', 'outside', 'cancel']) {
      await trigger.click();
      await expect(panel).toContainText('测试草稿');
      const cancel = panel.getByRole('button', { name: '取消' });
      await expect(cancel).toBeFocused();
      if (method === 'escape') await page.keyboard.press('Escape');
      else if (method === 'outside') await page.mouse.click(4, 4);
      else await cancel.click();
      await expect(panel).toHaveCount(0);
      await expect(trigger).toBeFocused();
      expect(deletes()).toHaveLength(0);
    }
    await trigger.click();
    await panel.getByRole('button', { name: '确认删除' }).evaluate(button => {
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    });
    await expect(panel).toHaveCount(0);
    await expect(page.getByText('暂无文章记录。')).toBeVisible();
    expect(deletes()).toHaveLength(1);
    if (reducedMotion === 'reduce') expect(events).toEqual([]);
    else await expect.poll(() => events).toEqual(expect.arrayContaining([...bothWays, 'closing:删除文章？']));
  });
}

test('leaving an editor runs the same two transitions and never loses the draft on cancel', async ({ page }) => {
  const events = await track(page);
  const { state } = await distributionFixture(page);
  await login(page);
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto('/admin/distribution/posts/new');
  const title = page.getByLabel('标题 *');
  await title.fill('保留这份草稿');
  const back = page.getByRole('link', { name: '返回列表' });
  const modal = page.getByRole('dialog', { name: '离开编辑器？' });
  await back.click();
  await expect(modal).toBeVisible();
  await expect.poll(() => events).toContain('isle-soften::backdrop');
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(title).toHaveValue('保留这份草稿');
  await expect.poll(() => events).toEqual(expect.arrayContaining([...bothWays, 'closing:离开编辑器？']));
  await back.click();
  await modal.getByRole('button', { name: '确认离开' }).click();
  await expect(page).toHaveURL(/distribution\/posts$/);
  expect(state.writes).toHaveLength(0);
});

test('mobile menus retract with their own motion and immediately leave the tab order', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const events = await track(page);
  await fixture(page);
  await page.goto('/zh/');
  await page.locator('.menu-toggle').click();
  const nav = page.locator('#main-nav');
  await expect(nav).toHaveCSS('transform', 'none');
  await page.keyboard.press('Escape');
  await expect(nav).toHaveAttribute('inert', '');
  await expect(nav).toBeHidden();
  await expect.poll(() => events).toEqual(expect.arrayContaining(['main-nav:transform:in', 'main-nav:transform:out']));
  await login(page);
  await expect(page).toHaveURL(/dashboard$/);
  const toggle = page.locator('[aria-controls="admin-sidebar"]');
  await toggle.click();
  const sidebar = page.locator('#admin-sidebar');
  await expect(sidebar).toHaveCSS('transform', 'none');
  await page.mouse.click(372, 400);
  await expect(sidebar).toHaveAttribute('inert', '');
  await expect(sidebar).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect.poll(() => events).toEqual(expect.arrayContaining([
    'admin-sidebar:transform:in', 'admin-sidebar:transform:out', 'veil:background-color:in', 'veil:background-color:out',
    'veil:backdrop-filter:in', 'veil:backdrop-filter:out',
  ]));
});

test('the backdrop interpolates actual blur in both directions without fading a sharp duplicate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sample + 'work');
  await page.addStyleTag({ content: '.motion-dialog,.motion-dialog::backdrop { animation-play-state: paused !important }' });
  await page.getByRole('button', { name: '查看项目：LizhangApp' }).click();
  const panel = page.getByRole('dialog');
  const frame = (time: number) => panel.evaluate((element, ms) => {
    for (const animation of document.getAnimations()) {
      if (animation instanceof CSSAnimation && /^isle-(soften|veil|refocus|unveil|detail|dismiss)$/.test(animation.animationName)) {
        animation.currentTime = ms;
      }
    }
    const backdrop = getComputedStyle(element, '::backdrop');
    return {
      blur: Number.parseFloat(backdrop.backdropFilter.slice(5)),
      opacity: backdrop.opacity,
      tint: backdrop.backgroundColor,
      content: Number(getComputedStyle(element).opacity),
    };
  }, time);
  const start = await frame(0);
  const rising = await frame(75);
  const full = await frame(350);
  expect(start.blur).toBe(0);
  expect(rising.blur).toBeGreaterThan(start.blur);
  expect(rising.blur).toBeLessThan(full.blur);
  expect(rising.tint).not.toBe(start.tint);
  expect(rising.tint).not.toBe(full.tint);
  expect(rising.opacity).toBe('1');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-closing', 'true');
  const held = await frame(0);
  const falling = await frame(140);
  const clear = await frame(255);
  expect(held.blur).toBeCloseTo(full.blur);
  expect(falling.blur).toBeLessThan(held.blur);
  expect(falling.blur).toBeGreaterThan(held.blur * .5);
  expect(falling.content).toBeLessThan(.5);
  expect(falling.opacity).toBe('1');
  expect(clear.blur).toBeLessThan(.1);
  expect(clear.content).toBe(0);
  await expect(page.locator('.site')).toHaveAttribute('data-ambient-paused', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(panel).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.site')).not.toHaveAttribute('data-ambient-paused');
});
