import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, expect, test, vi } from 'vitest';
import worker from '../worker/index';
import type { Env } from '../worker/access';
import { dispatchIssue, dispatchText, maxVideoSize, xLength } from '../src/lib/distributionDispatch';

const actor = '11111111-1111-4111-8111-111111111111';
const account = 'aaaaaaaa-1111-4111-8111-111111111111';
const post = 'bbbbbbbb-1111-4111-8111-111111111111';
const variant = 'cccccccc-1111-4111-8111-111111111111';
const origin = 'https://console.example';
const api = origin + '/api/distribution';
const video = { privacy: 'private', kids: false, paid: false, synthetic: true };
const dbs: DatabaseSync[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
  for (const db of dbs.splice(0)) db.close();
});

function database() {
  const db = new DatabaseSync(':memory:');
  dbs.push(db);
  db.exec(readFileSync('worker/schema.sql', 'utf8'));
  const adapter = {
    prepare: (sql: string) => ({
      bind: (...args: SQLInputValue[]) => ({
        first: async () => db.prepare(sql).get(...args),
        run: async () => ({ meta: db.prepare(sql).run(...args) }),
        all: async () => ({ results: db.prepare(sql).all(...args) }),
      }),
    }),
    batch: (ops: { run: () => Promise<unknown> }[]) => Promise.all(ops.map(op => op.run())),
  };
  return { db, adapter };
}

function fixture(platform = 'x') {
  const { db, adapter } = database();
  const env = {
    SITE_ORIGIN: origin, DISPATCH_ENABLED: 'true', SUPABASE_URL: 'https://test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'publishable',
    DISPATCH_DB: adapter, DISPATCH_KEY: Buffer.alloc(32, 4).toString('base64'),
    X_CLIENT_ID: 'app', X_CLIENT_SECRET: 'secret', WEIBO_CLIENT_ID: '1234', WEIBO_CLIENT_SECRET: 'secret',
    GOOGLE_CLIENT_ID: 'google', GOOGLE_CLIENT_SECRET: 'secret', WEIBO_DOMAIN: 'songisle.xyz',
    WECHAT_ACCOUNTS: JSON.stringify({ [account]: { actor, version: 1, appId: 'wx0123456789abcdef', secret: 'abcdef' } }),
  } as unknown as Env;
  const item = { id: variant, account_id: account, platform, post_id: post, source_version: 1, version: 1, title: '松屿',
    status: 'ready', content_type: 'moment', body: '版本记录', tags: [] as string[], distribution_variant_media: [] as object[] };
  const state = { admin: true, aal: 'aal2', enabled: true, targeted: true, version: 1, source: 1, granted: true,
    posts: 0, mode: 'ok', subject: actor, app: '1234', image: 'image-id', wxDraft: '', text: '', upload: '', expires: Math.ceil(Date.now() / 1000) + 1800 };
  const grantToken = 'fake-platform-grant';
  const upstream = vi.fn(async (raw: string, init: RequestInit) => {
    const url = new URL(raw);
    const json = Response.json;
    if (url.hostname === 'test.supabase.co') {
      expect(new Headers(init.headers).get('Authorization')).toMatch(/^Bearer test\./);
      switch (url.pathname) {
        case '/auth/v1/user': return json({ id: actor }, { status: state.granted ? 200 : 401 });
        case '/rest/v1/admin_users': return json(state.admin ? [{ user_id: actor }] : []);
        case '/rest/v1/distribution_accounts': return json([{ id: account, platform, version: state.version, is_enabled: state.enabled }]);
        case '/rest/v1/distribution_variants': return json([item]);
        case '/rest/v1/distribution_post_targets': return json(state.targeted ? [{ account_id: account }] : []);
        case '/rest/v1/distribution_posts': return json([{ id: post, version: state.source }]);
        case '/storage/v1/object/info/media/uploads/test.png': return json({ id: state.image, size: 3 });
        case '/storage/v1/object/authenticated/media/uploads/test.png':
          return new Response('png', { headers: { 'content-type': 'image/png', 'content-length': '3' } });
      }
    }
    if (['/2/oauth2/token', '/token', '/oauth2/access_token'].includes(url.pathname)) {
      expect(String(init.body)).toContain('code=valid');
      return json({ access_token: grantToken, expires_in: 3600 });
    }
    if (url.pathname === '/2/users/me') return json({ data: { id: '731', username: 'example' } });
    if (url.pathname === '/oauth2/get_token_info') return json({ uid: '732', appkey: state.app });
    if (url.pathname === '/youtube/v3/channels') return json({ items: [{ id: 'channel', snippet: { title: 'Channel' } }] });
    if (url.pathname === '/2/media/upload') return json({ data: { id: '0432' } });
    if (url.pathname === '/cgi-bin/stable_token') return json({ access_token: grantToken });
    if (url.pathname === '/cgi-bin/material/add_material') return json({ media_id: 'cover-id' });
    if (url.pathname === '/cgi-bin/draft/add') { state.wxDraft = String(init.body); return json({ media_id: 'draft-id' }); }
    if (url.pathname === '/upload/youtube/v3/videos' && init.method === 'POST') {
      state.upload = String(init.body);
      return new Response(null, { headers: { Location: state.mode === 'redirect' ? 'https://invalid.example/' : 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=test' } });
    }
    if (url.pathname === '/upload/youtube/v3/videos' && init.method === 'PUT') {
      state.posts++;
      expect(await new Response(init.body).text()).toBe('MP4');
      return json({ id: 'yt-video' });
    }
    if (url.pathname === '/2/statuses/share.json') {
      state.posts++;
      state.text = (init.body as URLSearchParams).get('status') || '';
      expect((init.body as URLSearchParams).get('rip')).toBe('203.0.113.5');
      return json({ idstr: '9007199254740993' });
    }
    if (url.pathname === '/2/tweets') {
      expect(new Headers(init.headers).get('Authorization')).toBe('Bearer ' + grantToken);
      state.posts++;
      state.text = String(init.body);
      if (state.mode === 'timeout') throw new Error('do not leak: ' + grantToken);
      if (state.mode === 'empty') return json({});
      if (state.mode === 'server') return json({}, { status: 503 });
      if (state.mode === 'limit') return json({}, { status: 429 });
      return json({ data: { id: '1234' } });
    }
    throw new Error('unexpected upstream');
  });
  vi.stubGlobal('fetch', upstream);
  const call = (req: Request) => worker.fetch(req as never, env);
  function request(route: string, input: object, extra: Record<string, string> = {}) {
    const claims = Buffer.from(JSON.stringify({ sub: state.subject, role: 'authenticated', aal: state.aal, exp: state.expires })).toString('base64url');
    const isVideo = route === '/video';
    const body = isVideo ? 'MP4' : JSON.stringify(input);
    return call(new Request(api + route, { method: 'POST', body, headers: {
      'Content-Type': isVideo ? 'video/mp4' : 'application/json', 'Content-Length': String(Buffer.byteLength(body)),
      Authorization: 'Bearer test.' + claims + '.sig', Origin: origin, 'X-Distribution': '1', 'CF-Connecting-IP': '203.0.113.5',
      ...(isVideo ? { 'X-Upload-Metadata': JSON.stringify(input) } : {}), ...extra,
    } }));
  }
  async function start() {
    const res = await request('/connect', { account, accountVersion: 1 });
    const url = new URL((await res.json() as { url: string }).url);
    const cookie = res.headers.get('set-cookie')!.split(';')[0];
    const callback = (value = cookie) => call(new Request(api + '/callback/' + platform + '?code=valid&state=' + url.searchParams.get('state'), {
      headers: { Cookie: value },
    }));
    return { callback, url };
  }
  async function ready() {
    if (platform !== 'wechat') {
      const { callback } = await start();
      expect((await callback()).headers.get('location')).toContain('connection=connected');
    }
    const res = await request('/connection', { account });
    const row = await res.json() as { binding: string };
    expect(row.binding).toBeTruthy();
    return { account, variant, version: 1, confirmed: true, accountVersion: 1, binding: row.binding, paths: [] as string[] };
  }
  return { env, state, db, item, request, ready, start, upstream };
}

test('closed service, no bearer, foreign origin, forged, expired and low-assurance sessions fail closed', async () => {
  const { env, state, request, upstream } = fixture();
  env.DISPATCH_ENABLED = 'false';
  expect((await request('/submit', {})).status).toBe(503);
  env.DISPATCH_ENABLED = 'true';
  expect((await request('/submit', {}, { Authorization: '' })).status).toBe(401);
  expect((await request('/submit', {}, { Origin: 'https://other.example' })).status).toBe(403);
  expect(upstream).not.toHaveBeenCalled();
  for (const patch of [{ granted: false }, { granted: true, subject: account }, { subject: actor, aal: 'aal1' },
    { aal: 'aal2', admin: false }, { admin: true, expires: 10 }]) {
    Object.assign(state, patch);
    expect([401, 403]).toContain((await request('/submit', {})).status);
  }
  expect(state.posts).toBe(0);
});

test('browser-bound OAuth state is single use, access token is encrypted and cannot be reused after disconnect', async () => {
  const { start, request, db } = fixture();
  const { url, callback } = await start();
  expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  expect(url.searchParams.get('scope')).toContain('tweet.write');
  expect((await callback('__Host-song_dispatch=wrong')).status).toBe(403);
  expect((await callback()).status).toBe(303);
  expect((await callback()).status).toBe(403);
  expect(JSON.stringify(db.prepare('SELECT * FROM connections').all())).not.toContain('fake-platform-grant');
  const row = await (await request('/connection', { account })).json();
  expect(JSON.stringify(row)).not.toContain('fake-platform-grant');
  await request('/disconnect', row as object);
  expect(await (await request('/connection', { account })).json()).not.toHaveProperty('binding');
});

test('rejects changed channel, account, target, source, draft and mismatched media', async () => {
  const { state, item, request, ready } = fixture();
  const input = await ready();
  const submit = (patch = {}) => request('/submit', { ...input, ...patch });
  for (const patch of [{ binding: 'old' }, { confirmed: false }, { version: 2 }, { accountVersion: 2 }]) {
    expect((await submit(patch)).ok).toBe(false);
  }
  for (const patch of [{ enabled: false }, { enabled: true, targeted: false }, { targeted: true, source: 2 }]) {
    Object.assign(state, patch);
    expect((await submit()).status).toBe(409);
  }
  state.source = 1;
  item.status = 'draft';
  expect((await submit()).status).toBe(400);
  item.status = 'ready';
  item.distribution_variant_media = [{ media_id: 'other' }];
  expect(await (await submit({ paths: ['uploads/test.png'] })).json()).toMatchObject({ status: 'failed' });
  expect(await (await submit({ paths: ['../private'] })).json()).toMatchObject({ status: 'failed' });
  expect(state.posts).toBe(0);
});

test('concurrent X posts issue a single write using the authoritative version and validated media', async () => {
  const { state, item, request, ready } = fixture();
  const input = await ready();
  item.distribution_variant_media = [{ media_id: 'image-id' }];
  item.tags = ['进展'];
  const submit = () => request('/submit', { ...input, paths: ['uploads/test.png'], body: 'untrusted' });
  const responses = await Promise.all([submit(), submit()]);
  expect(responses.map(res => res.status).sort()).toEqual([200, 409]);
  expect(state.posts).toBe(1);
  expect(JSON.parse(state.text)).toEqual({ text: '松屿\n\n版本记录\n\n#进展', media: { media_ids: ['0432'] } });
  expect(await (await request('/history', { post })).json()).toMatchObject([{ status: 'accepted', external_id: '1234' }]);
  item.version = input.version = 2;
  expect((await submit()).status).toBe(409);
});

test.each(['timeout', 'empty', 'server'])('unknown %s receipt blocks retry, including after editing', async mode => {
  const { state, request, ready, item } = fixture();
  const input = await ready();
  state.mode = mode;
  const res = await request('/submit', input);
  const payload = await res.json();
  expect(payload).toMatchObject({ status: 'unknown' });
  expect(JSON.stringify(payload)).not.toContain('fake-platform-grant');
  item.body = '编辑过'; item.version = input.version = 2;
  expect((await request('/submit', input)).status).toBe(409);
  expect(state.posts).toBe(1);
});

test('a known rejection allows an explicit retry', async () => {
  const { state, request, ready } = fixture();
  const input = await ready();
  state.mode = 'limit';
  expect(await (await request('/submit', input)).json()).toMatchObject({ status: 'failed' });
  state.mode = 'ok';
  expect(await (await request('/submit', input)).json()).toMatchObject({ status: 'accepted' });
  expect(state.posts).toBe(2);
});

test('WeChat sends only a draft with an escaped body, never freepublish', async () => {
  const { request, ready, item, state, upstream } = fixture('wechat');
  const input = await ready();
  item.content_type = 'article'; item.body = '文字<script>\n下一段';
  item.distribution_variant_media = [{ media_id: 'image-id', is_cover: true }];
  const result = await request('/submit', { ...input, paths: ['uploads/test.png'] });
  expect(await result.json()).toMatchObject({ status: 'draft', external_id: 'draft-id' });
  expect(JSON.parse(state.wxDraft).articles[0]).toMatchObject({ thumb_media_id: 'cover-id', content: '<p>文字&lt;script&gt;</p><p>下一段</p>' });
  expect(upstream.mock.calls.some(([url]) => url.includes('freepublish'))).toBe(false);
});

test('Weibo rejects unbound domains, hashtags and absent source IP and preserves long IDs', async () => {
  const { state, item, ready, request } = fixture('weibo');
  const input = await ready();
  for (const text of ['https://songisle.xyz.evil.net/', 'https://elsewhere.test@songisle.xyz', 'https://songisle.xyz #a#', '无链接']) {
    item.body = text;
    expect((await request('/submit', input)).status).toBe(400);
  }
  item.body = 'https://songisle.xyz/';
  expect(await (await request('/submit', input, { 'CF-Connecting-IP': '' })).json()).toMatchObject({ status: 'failed' });
  expect(await (await request('/submit', input)).json()).toMatchObject({ status: 'accepted', external_id: '9007199254740993' });
  expect(state.text).toBe('松屿\n\nhttps://songisle.xyz/');
});

test('YouTube uses an explicit video file and metadata declarations, never follows a foreign upload URL', async () => {
  const { state, item, request, ready } = fixture('youtube');
  const input = { ...await ready(), video };
  item.content_type = 'video'; item.status = 'draft';
  expect((await request('/submit', input)).status).toBe(400);
  expect((await request('/video', input, { 'Content-Length': String(maxVideoSize + 1) })).status).toBe(400);
  expect((await request('/video', { ...input, video: {} })).status).toBe(400);
  state.mode = 'redirect';
  expect(await (await request('/video', input)).json()).toMatchObject({ status: 'failed' });
  expect(state.posts).toBe(0);
  state.mode = 'ok';
  expect(await (await request('/video', input)).json()).toMatchObject({ status: 'accepted', external_id: 'yt-video' });
  expect(JSON.parse(state.upload)).toMatchObject({ status: { privacyStatus: 'private', selfDeclaredMadeForKids: false, containsSyntheticMedia: true } });
});

test('manual and overlong inputs are not treated as supported', () => {
  const row = { title: '标题', body: '正文', platform: 'zhihu' as const, tags: [], media: [], content_type: 'article' as const, status: 'ready' as const };
  expect(dispatchIssue(row)).toContain('获邀');
  expect(dispatchText(row)).toBe('正文');
  expect(dispatchIssue({ ...row, platform: 'youtube', content_type: 'video', body: '中'.repeat(1700) })).toContain('5000');
});

test('X preflight counts Chinese, joined emoji and shortened links', () => {
  expect(xLength('松屿👨‍👩‍👧‍👦 https://songisle.xyz')).toBe(30);
  const row = { title: '标题', body: '中'.repeat(138), platform: 'x' as const, tags: [], media: [], content_type: 'moment' as const, status: 'ready' as const };
  expect(dispatchIssue(row)).toContain('280');
  expect(dispatchIssue({ ...row, body: '中'.repeat(137) })).toBeNull();
});
