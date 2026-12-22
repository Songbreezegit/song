// Run against the dry-run bundle with in-memory D1. Nothing is sent to a real provider.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const { Miniflare, Response, convertV4MiniflareOptions } = createRequire(import.meta.url)('miniflare');
const actor = '11111111-1111-4111-8111-111111111111';
const post = '22222222-2222-4222-8222-222222222222';
const account = '33333333-3333-4333-8333-333333333333';
const origin = 'https://local.example';
const data = 'https://fixture.supabase.co';
const base = origin + '/api/distribution';
const jwt = Buffer.from(JSON.stringify({ sub: actor, aal: 'aal2', role: 'authenticated', exp: Math.ceil(Date.now() / 1000) + 300 })).toString('base64url');
const headers = { Origin: origin, Authorization: 'Bearer fake.' + jwt + '.token', 'X-Distribution': '1' };
const results = [];
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true, scriptPath: 'test-results/bundle/index.js', compatibilityDate: '2026-09-16',
  d1Databases: ['DISPATCH_DB'], d1Persist: false,
  bindings: { SITE_ORIGIN: origin, SUPABASE_URL: data, SUPABASE_PUBLISHABLE_KEY: 'local-fixture',
    DISPATCH_ENABLED: 'true', DISPATCH_KEY: Buffer.alloc(32, 1).toString('base64'),
    X_CLIENT_ID: 'fixture', X_CLIENT_SECRET: 'fake', GOOGLE_CLIENT_ID: 'fixture', GOOGLE_CLIENT_SECRET: 'fake',
    WEIBO_CLIENT_ID: '12345', WEIBO_CLIENT_SECRET: 'fake', WEIBO_DOMAIN: 'local.example',
    WECHAT_ACCOUNTS: JSON.stringify({ [account]: { actor, version: 1, appId: 'wx0123456789abcdef', secret: 'fake' } }) },
  outboundService: async req => {
    const url = new URL(req.url);
    const json = value => Response.json(value);
    switch (url.pathname) {
      case '/auth/v1/user': return json({ id: actor });
      case '/rest/v1/admin_users': return json([{ user_id: actor }]);
      case '/rest/v1/distribution_accounts': return json([{ id: account, version: 1, is_enabled: true, platform }]);
      case '/rest/v1/distribution_posts': return json([{ id: post, version: 1 }]);
      case '/rest/v1/distribution_post_targets': return json([{ account_id: account }]);
      case '/rest/v1/distribution_variants': return json([{
        id: variant, post_id: post, account_id: account, platform, source_version: 1, version: 1, status: platform === 'youtube' ? 'draft' : 'ready',
        title: '独立开发记录', body: 'https://local.example/', tags: [],
        content_type: platform === 'youtube' ? 'video' : platform === 'wechat' ? 'article' : 'moment',
        distribution_variant_media: images ? [{ media_id: 'file', is_cover: true }] : [],
      }]);
      case '/storage/v1/object/info/media/uploads/image.png': return json({ id: 'file', size: 3 });
      case '/storage/v1/object/authenticated/media/uploads/image.png': return new Response('img', { headers: { 'Content-Type': 'image/png', 'Content-Length': '3' } });
      case '/2/oauth2/token': case '/oauth2/access_token': case '/token': case '/cgi-bin/stable_token':
        return json({ access_token: 'fake-grant', expires_in: 3600 });
      case '/2/users/me': return json({ data: { id: '731', username: 'user' } });
      case '/youtube/v3/channels': return json({ items: [{ id: 'demo', snippet: { title: '示范频道' } }] });
      case '/oauth2/get_token_info': return json({ uid: '998', appkey: 12345 });
      case '/2/media/upload': case '/cgi-bin/material/add_material':
        assert.equal(await (await req.formData()).get('media').text(), 'img');
        return json({ data: { id: '865' }, media_id: 'cover' });
      case '/2/tweets':
        assert.deepEqual((await req.json()).media.media_ids, ['865']);
        results.push('x');
        return json({ data: { id: '123' } });
      case '/2/statuses/share.json':
        assert.ok((await req.formData()).get('rip'));
        results.push('weibo');
        return json({ idstr: '123456' });
      case '/cgi-bin/draft/add':
        assert.equal((await req.json()).articles[0].thumb_media_id, 'cover');
        results.push('wechat');
        return json({ media_id: 'draft-id' });
      case '/upload/youtube/v3/videos':
        if (req.method === 'POST') return new Response(null, { headers: { Location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=local' } });
        assert.equal(req.headers.get('content-length'), '1048576');
        assert.equal((await req.arrayBuffer()).byteLength, 1048576);
        results.push('youtube');
        return json({ id: 'youtube-id' });
      default: throw new Error('Unmocked service');
    }
  },
}));

const call = (path, payload) => mf.dispatchFetch(base + path, { method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
let variant, platform, images;
try {
  const db = await mf.getD1Database('DISPATCH_DB');
  const sql = readFileSync('worker/schema.sql', 'utf8').split(';').map(row => row.trim()).filter(Boolean);
  await db.batch(sql.map(row => db.prepare(row)));
  for (platform of ['x', 'weibo', 'wechat', 'youtube']) {
    variant = crypto.randomUUID();
    images = platform === 'x' || platform === 'wechat';
    if (platform !== 'wechat') {
      const auth = await call('/connect', { account, accountVersion: 1 });
      assert.equal(auth.status, 200, await auth.clone().text());
      const url = new URL((await auth.json()).url);
      const callback = url.searchParams.get('redirect_uri') + '?code=fixture&state=' + url.searchParams.get('state');
      const opts = { headers: { Cookie: auth.headers.get('set-cookie').split(';')[0] }, redirect: 'manual' };
      const result = await mf.dispatchFetch(callback, opts);
      assert.ok(result.headers.get('location')?.endsWith('connection=connected'), 'OAuth ' + result.status + ' ' + result.headers.get('location'));
      assert.equal((await mf.dispatchFetch(callback, opts)).status, 403);
    }
    const info = await (await call('/connection', { account })).json();
    assert.ok(info.binding && info.identity, JSON.stringify(info));
    const input = { variant, account, version: 1, accountVersion: 1, binding: info.binding, paths: images ? ['uploads/image.png'] : [], confirmed: true };
    if (platform === 'youtube') input.video = { privacy: 'private', kids: false, paid: false, synthetic: false };
    const submit = () => platform !== 'youtube' ? call('/submit', input) : mf.dispatchFetch(base + '/video', {
      method: 'POST', headers: { ...headers, 'Content-Type': 'video/mp4', 'X-Upload-Metadata': JSON.stringify(input) }, body: Buffer.alloc(1048576),
    });
    const pair = await Promise.all([submit(), submit()]);
    const bodies = await Promise.all(pair.map(row => row.json()));
    const status = platform === 'wechat' ? 'draft' : 'accepted';
    assert.equal(bodies.filter(row => row.status === status).length, 1, platform + ': ' + JSON.stringify(bodies));
    assert.equal(pair.filter(row => row.status === 409).length, 1);
    console.log(platform, status, 'duplicate blocked');
  }
  assert.deepEqual(results, ['x', 'weibo', 'wechat', 'youtube']);
  const history = await (await call('/history', { post })).json();
  assert.equal(history.length, 4);
  assert.ok(!JSON.stringify(history).includes('fake-grant'));
  console.log('PASS: isolated Worker, D1, OAuth replay, 4 channel receipts, no external writes');
} finally { await mf.dispose(); }
