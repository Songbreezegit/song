import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  ['legacy-guest-key', 'Bearer legacy-guest-key'],
  ['sb_publishable_example', null],
])('serves published data with the public %s key and no admin session', async (key, authorization) => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.invalid/');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', key);
  const requests: Request[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push(new Request(input, init));
    return Response.json([]);
  });
  const { fetchPublishedArticles, fetchPublishedProjects, fetchSiteSettings } = await import('../src/services/publicContent');
  await Promise.all([fetchPublishedArticles(), fetchPublishedProjects(), fetchSiteSettings()]);
  expect(requests).toHaveLength(3);
  for (const req of requests) {
    const url = new URL(req.url);
    expect(url.origin).toBe('https://example.invalid');
    expect(url.pathname).toMatch(/^\/rest\/v1\/(projects|articles|site_settings)$/);
    expect(req.method).toBe('GET');
    expect(req.headers.get('apikey')).toBe(key);
    expect(req.headers.get('authorization')).toBe(authorization);
    if (url.pathname.endsWith('site_settings')) {
      expect(url.searchParams.get('id')).toBe('eq.default');
    } else {
      expect(url.searchParams.get('status')).toBe('eq.published');
      expect(url.searchParams.get('order')).toBe('sort_order.asc,created_at.desc');
    }
  }
});
