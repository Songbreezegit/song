import type { DistributionAccountRecord, DistributionVariantRecord } from '../src/types/distribution';
import type { DispatchRequest } from '../src/lib/distributionDispatch';

export interface Env {
  ASSETS: Fetcher;
  DISPATCH_DB: D1Database;
  SITE_ORIGIN: string;
  DISPATCH_ENABLED?: string;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  DISPATCH_KEY: string;
  X_CLIENT_ID?: string;
  X_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  WEIBO_CLIENT_ID?: string;
  WEIBO_CLIENT_SECRET?: string;
  WEIBO_DOMAIN?: string;
  WECHAT_ACCOUNTS?: string;
}

export class Rejected extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function ensure(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new Rejected(message, status);
}

export function uuid(value: unknown) {
  ensure(typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(value), '记录编号无效。');
  return value;
}

export function base64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));
export async function digest(text: string) {
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

export async function upstream(url: string, init: RequestInit = {}, timeout = 15000) {
  // This Workers compatibility date supports manual redirect handling. Never forward credentials.
  const response = await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
  if (response.status >= 300 && response.status < 400) throw new Error('Unexpected redirect');
  return response;
}

export async function authenticate(req: Request, env: Env) {
  const authorization = req.headers.get('Authorization') ?? '';
  ensure(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(authorization), '请重新登录后台。', 401);
  const origin = new URL(env.SUPABASE_URL);
  ensure(origin.protocol === 'https:' && origin.origin === env.SUPABASE_URL, '数据服务地址未配置。', 503);
  const headers = { authorization, apikey: env.SUPABASE_PUBLISHABLE_KEY };
  // Validate the exact bearer with Auth, then query as that user under the existing RLS policies.
  const auth = await upstream(origin.origin + '/auth/v1/user', { headers });
  ensure(auth.ok, '管理员会话已失效。', 401);
  const { id } = await auth.json<{ id: string }>();
  const claims = JSON.parse(atob(authorization.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')));
  ensure(claims.sub === id && claims.aal === 'aal2' && claims.role === 'authenticated' &&
    claims.exp * 1000 > Date.now(), '请先完成管理员二次验证。', 403);
  const actor = uuid(id);

  async function rows<T>(query: string) {
    const res = await upstream(origin.origin + '/rest/v1/' + query, { headers });
    ensure(res.ok, '无法读取受保护的后台记录。', 403);
    return res.json<T[]>();
  }
  const admins = await rows<{ user_id: string }>('admin_users?select=user_id&user_id=eq.' + actor);
  ensure(admins[0]?.user_id === actor, '需要管理员权限。', 403);
  return {
    actor,
    async account(accountId: string) {
      const [account] = await rows<DistributionAccountRecord>('distribution_accounts?select=id,name,platform,version,is_enabled,archived_at&id=eq.' + uuid(accountId));
      ensure(account?.id === accountId, '无权访问该账号。', 403);
      return account;
    },
    async source(post: string) {
      const [source] = await rows<{ id: string; version: number }>('distribution_posts?select=id,version&id=eq.' + uuid(post));
      ensure(source?.id === post, '内容源不可用。', 409);
      return source;
    },
    async variant(input: DispatchRequest) {
      type RecordRow = DistributionVariantRecord & { distribution_variant_media: (DistributionVariantRecord['media'][number] & { sort_order: number })[] };
      const [row] = await rows<RecordRow>('distribution_variants?select=id,account_id,post_id,platform,version,source_version,status,content_type,title,body,tags,distribution_variant_media(media_id,sort_order,is_cover,processing_notes,aspect_ratio_hint)&id=eq.' + uuid(input.variant));
      ensure(row?.id === input.variant && row.account_id === input.account && row.version === input.version,
        '稿件或账号已变化，请重新核对。', 409);
      const targets = await rows<{ account_id: string }>('distribution_post_targets?select=account_id&post_id=eq.' + uuid(row.post_id) + '&account_id=eq.' + uuid(input.account));
      ensure(targets[0]?.account_id === input.account, '该账号已从目标中移除。', 409);
      const source = await this.source(row.post_id);
      ensure(source.version === row.source_version, '内容源有新版本，请先在平台稿中核对。', 409);
      return { ...row, media: row.distribution_variant_media.sort((a, b) => a.sort_order - b.sort_order) };
    },
    async image(id: string, path: string) {
      ensure(typeof path === 'string' && path.length <= 512 && path.split('/').every(p => /^[\w.-]+$/.test(p) && p !== '.' && p !== '..'),
        '素材路径不受支持，请重新上传图片。');
      const storage = origin.origin + '/storage/v1/object/';
      const info = await upstream(storage + 'info/media/' + path, { headers });
      ensure(info.ok, '请检查图片读取权限。');
      const metadata = await info.json<{ id: string; size?: number; etag?: string }>();
      ensure(metadata.id === id && (metadata.size ?? 0) <= 5242880, '素材已变更或大于 5 MiB。');
      const response = await upstream(storage + 'authenticated/media/' + path, { headers });
      const size = Number(response.headers.get('content-length'));
      ensure(response.ok && size > 0 && size <= 5242880, '图片读取失败或超出限制。');
      if (metadata.etag) ensure(response.headers.get('etag') === metadata.etag, '图片内容已变更。');
      const image = await response.blob();
      ensure(image.size === size && ['image/jpeg', 'image/png', 'image/webp'].includes(image.type), '只支持 JPG、PNG 和 WebP 图片。');
      return image;
    },
  };
}
export type Admin = Awaited<ReturnType<typeof authenticate>>;
