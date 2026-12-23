import { expect, test, type Page } from '@playwright/test';
import { login } from './fixtures/backend';
import { accountId, postId } from './fixtures/distribution';
import { distributionVariantsFixture, firstVariant, secondAccount, variantsPath } from './fixtures/distributionVariants';

const review = '/admin/distribution/posts/' + postId + '/dispatch';
async function setup(page: Page) {
  const state = await distributionVariantsFixture(page);
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  const [x, weibo] = state.state.accounts;
  Object.assign(x, { name: '松屿开发手记', platform: 'x' });
  Object.assign(weibo, { name: '松屿动态', platform: 'weibo' });
  const [first, second] = state.variantState.variants;
  Object.assign(first, { platform: 'x', content_type: 'moment', status: 'ready', media: [] });
  Object.assign(second, { platform: 'weibo', content_type: 'moment', status: 'ready', tags: [], body: 'https://songisle.xyz/', media: [] });
  const submissions: Record<string, unknown>[] = [];
  await page.route('**/api/distribution/**', route => {
    const req = route.request();
    expect(req.headers().authorization).toMatch(/^Bearer /);
    const input = req.headers()['x-upload-metadata'] ? JSON.parse(req.headers()['x-upload-metadata']) : req.postDataJSON();
    if (req.url().endsWith('/history')) return route.fulfill({ json: [] });
    if (req.url().endsWith('/connection')) return route.fulfill({ json: {
      configured: true, identity: input.account === accountId ? '@songisle · 1134' : 'UID 106890',
      account: input.account, binding: 'binding-' + input.account, domain: 'songisle.xyz',
    } });
    submissions.push(input);
    return route.fulfill({ json: { at: Date.now(), version: 1, variant: input.variant, identity: '松屿',
      external_id: input.account === accountId ? '16651' : null, platform: input.account === accountId ? first.platform : 'weibo',
      status: input.account === accountId ? 'accepted' : 'unknown', message: input.account === accountId ? '已接收' : '请先核对，切勿重发。' } });
  });
  return { state, submissions, first, second };
}

test('selecting accounts shows exact saved copy, asks for confirmation, separates uncertain receipts', async ({ page }) => {
  const { submissions } = await setup(page);
  await login(page);
  await page.goto(variantsPath + '/' + firstVariant);
  await page.getByRole('link', { name: '核对与发布' }).click();
  await page.getByLabel(/松屿开发手记/).check();
  await page.getByLabel(/松屿动态/).check();
  await expect(page.locator('.dispatch-preview').first()).toContainText('#独立开发');
  const submit = page.getByRole('button', { name: /确认提交/ });
  await expect(submit).toBeDisabled();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: 'test-results/dispatch-' + width + '.png', fullPage: true });
  }
  await page.getByLabel(/我已核对/).check();
  await page.getByLabel(/松屿动态/).uncheck();
  await expect(submit).toBeDisabled();
  await page.getByLabel(/松屿动态/).check();
  await page.getByLabel(/我已核对/).check();
  await submit.click();
  await expect(page.locator('.dispatch-history')).toContainText('结果待核对');
  await expect(page.getByRole('link', { name: /查看作品/ })).toHaveAttribute('href', 'https://x.com/i/status/16651');
  expect(submissions.map(row => row.account).sort()).toEqual([accountId, secondAccount].sort());
  expect(JSON.stringify(submissions)).not.toContain('独立开发');
  await expect(submit).toHaveCount(0);
});

test('draft, stale and unsupported targets never enable submission', async ({ page }) => {
  const { state, first, second, submissions } = await setup(page);
  first.status = 'draft';
  state.state.accounts[1].platform = second.platform = 'xiaohongshu';
  await login(page);
  await page.goto(review);
  await expect(page.getByLabel(/松屿开发手记/)).toBeDisabled();
  await expect(page.getByLabel(/松屿动态/)).toBeDisabled();
  await expect(page.getByText(/代发笔记权限/)).toBeVisible();
  first.status = 'ready';
  state.source.version++;
  await page.getByRole('button', { name: '刷新回执' }).click();
  await expect(page.getByText('请先核对新版内容源。')).toBeVisible();
  await expect(page.getByLabel(/松屿开发手记/)).toBeDisabled();
  expect(submissions).toHaveLength(0);
});

test('YouTube requires a separate local upload, privacy and audience details', async ({ page }) => {
  const { state, first, submissions } = await setup(page);
  state.state.accounts[0].platform = first.platform = 'youtube';
  Object.assign(first, { content_type: 'video', status: 'draft' });
  await login(page);
  await page.goto(review);
  await page.getByLabel(/松屿开发手记/).check();
  await expect(page.getByLabel('可见性')).toHaveValue('private');
  const check = page.getByLabel(/我已核对/);
  await expect(check).toBeDisabled();
  await page.getByLabel('选择视频').setInputFiles({ name: 'example.mp4', mimeType: 'video/mp4', buffer: Buffer.from('test') });
  for (const label of ['是否专为儿童制作', '是否含需披露的改动或合成内容', '是否含付费植入']) await page.getByLabel(label).selectOption('false');
  await check.check();
  await page.getByLabel('可见性').selectOption('unlisted');
  await expect(check).not.toBeChecked();
  await check.check();
  await page.getByRole('button', { name: /确认提交/ }).click();
  await expect(page.locator('.dispatch-history')).toContainText('平台已接收');
  expect(submissions[0].video).toEqual({ privacy: 'unlisted', kids: false, synthetic: false, paid: false });
});

test('binding is visible in the account editor and cannot be changed while unsaved', async ({ page }) => {
  await setup(page);
  let disconnected = false;
  await page.route('**/api/distribution/disconnect', route => {
    disconnected = true;
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/distribution/connection', route => disconnected
    ? route.fulfill({ json: { account: accountId, configured: true } }) : route.fallback());
  await login(page);
  await page.goto('/admin/distribution/accounts/' + accountId);
  const panel = page.locator('.dispatch-connect');
  await expect(panel).toContainText('@songisle');
  const name = page.locator('#distribution-account-name');
  await name.fill('已修改');
  await expect(panel.getByRole('button')).toHaveCount(0);
  await name.fill('松屿开发手记');
  await panel.getByRole('button', { name: '断开连接' }).click();
  await expect(panel.getByRole('button', { name: '授权连接' })).toBeVisible();
  expect(disconnected).toBe(true);
});
