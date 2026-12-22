import { apiRoot, canConnect, type Connection } from '../src/lib/distributionDispatch';
import type { DistributionAccountRecord as Account } from '../src/types/distribution';
import { base64, digest, ensure, random, upstream, type Env } from './access';

interface Authorization {
  actor: string;
  account: string;
  platform: string;
  account_version: number;
}
interface Challenge extends Authorization { verifier: string }
interface Grant extends Authorization {
  identity: string;
  secret: string;
  expires: number;
  binding: string;
}
interface WechatAccount { actor: string; version: number; appId: string; secret: string }
export function wechatAccount(env: Env, actor: string, account: Account) {
  const app: WechatAccount | undefined = JSON.parse(env.WECHAT_ACCOUNTS || '{}')[account.id];
  return app && app.actor === actor && app.version === account.version && /^wx[a-f0-9]{16}$/.test(app.appId) && app.secret ? app : null;
}

const providers = {
  x: { authorize: 'https://x.com/i/oauth2/authorize', token: 'https://api.x.com/2/oauth2/token',
    scope: 'tweet.read users.read tweet.write media' },
  youtube: { authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly' },
  weibo: { authorize: 'https://api.weibo.com/oauth2/authorize', token: 'https://api.weibo.com/oauth2/access_token', scope: '' },
};

function provider(env: Env, platform: string) {
  switch (platform) {
    case 'x': return { ...providers.x, id: env.X_CLIENT_ID, secret: env.X_CLIENT_SECRET };
    case 'youtube': return { ...providers.youtube, id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET };
    case 'weibo': return { ...providers.weibo, id: env.WEIBO_CLIENT_ID, secret: env.WEIBO_CLIENT_SECRET };
  }
}
const decode = (value: string) => Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), ch => ch.charCodeAt(0));
async function vault(env: Env, binding: string, value: string, encrypt: boolean) {
  const key = await crypto.subtle.importKey('raw', decode(env.DISPATCH_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const iv = encrypt ? crypto.getRandomValues(new Uint8Array(12)) : decode(value.split('.')[0]);
  const alg = { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(binding) };
  if (!encrypt) return new TextDecoder().decode(await crypto.subtle.decrypt(alg, key, decode(value.split('.')[1])));
  const cipher = await crypto.subtle.encrypt(alg, key, new TextEncoder().encode(value));
  return base64(iv) + '.' + base64(new Uint8Array(cipher));
}

export async function connection(env: Env, actor: string, account: Account): Promise<Connection> {
  const none = { account: account.id, configured: false };
  if (!account.is_enabled || account.archived_at || !canConnect(account.platform)) return none;
  if (account.platform === 'wechat') {
    const app = wechatAccount(env, actor, account);
    return app ? { ...none, configured: true, identity: app.appId, binding: app.appId } : none;
  }
  const config = provider(env, account.platform);
  if (!config?.id || !config.secret || !env.DISPATCH_KEY || (account.platform === 'weibo' && !env.WEIBO_DOMAIN)) return none;
  const row = await env.DISPATCH_DB.prepare('SELECT binding,identity,expires FROM connections WHERE actor=? AND account=? AND account_version=? AND platform=? AND expires>?')
    .bind(actor, account.id, account.version, account.platform, Date.now() + 30000).first<Pick<Grant, 'identity' | 'binding' | 'expires'>>();
  return { account: account.id, configured: true, ...(row ?? {}), domain: account.platform === 'weibo' ? env.WEIBO_DOMAIN : undefined };
}

export async function retrieveToken(env: Env, actor: string, account: Account, binding: string) {
  const grant = await env.DISPATCH_DB.prepare('SELECT * FROM connections WHERE actor=? AND account=? AND account_version=? AND platform=? AND binding=? AND expires>?')
    .bind(actor, account.id, account.version, account.platform, binding, Date.now() + 30000).first<Grant>();
  ensure(grant, '授权已变化或即将到期，请重新连接。', 409);
  return vault(env, binding, grant.secret, false);
}

const cookie = '__Host-song_dispatch';
const cookieOptions = '; HttpOnly; Secure; SameSite=Lax; Path=/';
const callback = (env: Env, platform: string) => env.SITE_ORIGIN + apiRoot + '/callback/' + platform;

export async function authorize(env: Env, actor: string, account: Account) {
  const config = provider(env, account.platform);
  ensure(config?.id && config.secret && decode(env.DISPATCH_KEY).length === 32, '尚未配置授权应用。', 503);
  const verifier = random();
  const state = random();
  const nonce = random();
  const url = new URL(config.authorize);
  url.search = new URLSearchParams({ response_type: 'code', client_id: config.id, state,
    redirect_uri: callback(env, account.platform) }).toString();
  if (config.scope) {
    url.searchParams.set('scope', config.scope);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('code_challenge', await digest(verifier));
  }
  if (account.platform === 'youtube') url.searchParams.set('prompt', 'select_account');
  const db = env.DISPATCH_DB;
  await db.batch([
    db.prepare('DELETE FROM challenges WHERE expires<=? OR (actor=? AND account=?)').bind(Date.now(), actor, account.id),
    db.prepare('DELETE FROM connections WHERE expires<=?').bind(Date.now()),
    db.prepare('INSERT INTO challenges(state,cookie_hash,actor,account,account_version,platform,verifier,expires) VALUES(?,?,?,?,?,?,?,?)')
      .bind(state, await digest(nonce), actor, account.id, account.version, account.platform, verifier, Date.now() + 300000),
  ]);
  return Response.json({ url: url.toString() }, { headers: { 'Set-Cookie': cookie + '=' + nonce + cookieOptions + '; Max-Age=300' } });
}

async function identify(platform: string, token: string, appId: string) {
  if (platform === 'weibo') {
    const check = await upstream('https://api.weibo.com/oauth2/get_token_info', { method: 'POST', body: new URLSearchParams({ access_token: token }) });
    const data = await check.json<{ uid: string | number; appkey: string | number }>();
    ensure(check.ok && String(data.appkey) === appId && /^\d+$/.test(String(data.uid)), '微博身份核对失败。');
    return 'UID ' + data.uid;
  }
  const headers = { Authorization: 'Bearer ' + token };
  if (platform === 'x') {
    const res = await upstream('https://api.x.com/2/users/me', { headers });
    const { data } = await res.json<{ data?: { id: string; username: string } }>();
    ensure(res.ok && data && /^\d+$/.test(data.id) && /^\w+$/.test(data.username), 'X 身份核对失败。');
    return '@' + data.username + ' · ' + data.id;
  }
  const res = await upstream('https://www.googleapis.com/youtube/v3/channels?mine=true&part=snippet', { headers });
  const { items } = await res.json<{ items?: { id: string; snippet: { title: string } }[] }>();
  ensure(res.ok && items?.length === 1 && items[0].id, '请选择单个 YouTube 频道。');
  return items[0].snippet.title + ' · ' + items[0].id;
}

export async function completeAuthorization(req: Request, env: Env, platform: string) {
  const params = new URL(req.url).searchParams;
  const nonce = req.headers.get('Cookie')?.split(/;\s*/).find(item => item.startsWith(cookie + '='))?.slice(cookie.length + 1);
  ensure(nonce && params.get('state'), '授权会话无效。', 403);
  const claim = await env.DISPATCH_DB.prepare('DELETE FROM challenges WHERE state=? AND platform=? AND cookie_hash=? AND expires>? RETURNING *')
    .bind(params.get('state'), platform, await digest(nonce), Date.now()).first<Challenge>();
  ensure(claim, '授权会话已使用或过期。', 403);
  const back = env.SITE_ORIGIN + '/admin/distribution/accounts/' + claim.account;
  const result = (status: string) => new Response(null, { status: 303, headers: {
    Location: back + '?connection=' + status, 'Set-Cookie': cookie + '=' + cookieOptions + '; Max-Age=0',
  } });
  const code = params.get('code');
  const config = provider(env, platform);
  if (!code || !config?.id || !config.secret) return result('cancelled');
  try {
    const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: callback(env, platform) });
    const headers = new Headers();
    if (config.scope) body.set('code_verifier', claim.verifier);
    if (platform === 'x') headers.set('Authorization', 'Basic ' + btoa(config.id + ':' + config.secret));
    else {
      body.set('client_id', config.id);
      body.set('client_secret', config.secret);
    }
    const response = await upstream(config.token, { method: 'POST', headers, body });
    const grant = await response.json<{ access_token: string; expires_in: number | string }>();
    ensure(response.ok && grant.access_token && Number(grant.expires_in) > 30, '授权无效。');
    const identity = await identify(platform, grant.access_token, config.id);
    const binding = random();
    const secret = await vault(env, binding, grant.access_token, true);
    const expires = Date.now() + Math.min(86400, Number(grant.expires_in)) * 1000;
    await env.DISPATCH_DB.prepare('INSERT OR REPLACE INTO connections(actor,account,account_version,platform,binding,identity,secret,expires) VALUES(?,?,?,?,?,?,?,?)')
      .bind(claim.actor, claim.account, claim.account_version, platform, binding, identity, secret, expires).run();
    return result('connected');
  } catch { return result('failed'); }
}
