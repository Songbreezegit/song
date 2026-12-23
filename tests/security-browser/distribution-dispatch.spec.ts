import { expect, test } from '@playwright/test';
import { login } from '../e2e/fixtures/backend';
import { postId } from '../e2e/fixtures/distribution';
import { distributionVariantsFixture } from '../e2e/fixtures/distributionVariants';

test('dispatch review obeys the build flag, renders untrusted fields as text and keeps credentials on origin', async ({ page, baseURL }) => {
  const { state, variantState } = await distributionVariantsFixture(page);
  state.accounts[0].platform = 'x';
  const variant = variantState.variants[0];
  Object.assign(variant, { platform: 'x', content_type: 'moment', status: 'ready', media: [], body: '<em>原文</em>' });
  const calls: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.route('**/api/distribution/**', route => {
    const req = route.request();
    const path = new URL(req.url());
    expect(path.origin).toBe(baseURL);
    expect(req.method()).toBe('POST');
    expect(req.headers()['x-distribution']).toBe('1');
    expect(req.headers().authorization).toMatch(/^Bearer /);
    calls.push(path.pathname);
    if (path.pathname.endsWith('/history')) return route.fulfill({ json: [] });
    if (path.pathname.endsWith('/connection')) return route.fulfill({ json: {
      configured: true, account: variant.account_id, identity: '<b>演示账号</b>', binding: 'binding',
    } });
    expect(req.postData()).not.toMatch(/原文|access_token|refresh_token/);
    return route.fulfill({ json: {
      at: Date.now(), variant: variant.id, version: 1, platform: 'x', identity: '演示账号',
      message: '<strong>回执</strong>', status: 'accepted', external_id: 'invalid:example',
    } });
  });
  await login(page);
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto('/admin/distribution/posts/' + postId + '/dispatch');
  const pick = page.locator('.dispatch-target input').first();
  await expect(pick).toBeVisible();
  if (process.env.VITE_DISTRIBUTION_API === 'true') {
    await expect(page.getByText('<b>演示账号</b>')).toBeVisible();
    await pick.check();
    await expect(page.locator('.dispatch-preview')).toContainText(variant.body);
    await expect(page.locator('.dispatch-preview em')).toHaveCount(0);
    await page.getByLabel(/我已核对/).check();
    await page.getByRole('button', { name: /确认提交/ }).click();
    await expect(page.locator('.dispatch-result')).toContainText('<strong>回执</strong>');
    await expect(page.locator('.dispatch-result a')).toHaveCount(0);
    expect(calls.filter(path => path.endsWith('/submit'))).toHaveLength(1);
  } else {
    await expect(pick).toBeDisabled();
    await expect(page.getByText('此账号尚未开通发布服务。')).toBeVisible();
    expect(calls).toEqual([]);
  }
  expect(errors).toEqual([]);
});
