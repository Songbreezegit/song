import { apiRoot, canConnect, dispatchIssue, dispatchText, type DispatchRequest, type Receipt } from '../src/lib/distributionDispatch';
import { authenticate, digest, ensure, Rejected, type Admin, type Env } from './access';
import { authorize, completeAuthorization, connection } from './connections';
import { checkVideo, send } from './providers';

async function submit(req: Request, env: Env, admin: Admin, input: DispatchRequest) {
  ensure(input.confirmed === true && Array.isArray(input.paths), '需要确认本次操作。');
  const account = await admin.account(input.account);
  const platform = account.platform;
  ensure(canConnect(platform) && account.is_enabled && !account.archived_at && account.version === input.accountVersion,
    '账号已更新或不可用，请刷新后重新确认。', 409);
  const channel = await connection(env, admin.actor, account);
  ensure(channel.binding && channel.binding === input.binding && channel.identity, '授权已变化，请重新连接。', 409);
  const item = await admin.variant(input);
  ensure(item.platform === platform && input.paths.length === item.media.length, '平台或素材已变化。', 409);
  if (platform === 'youtube') checkVideo(req, input.video);
  else ensure(!input.video && req.headers.get('Content-Type') === 'application/json', '请求类型与平台不符。');
  const issue = dispatchIssue(item, channel.domain);
  if (issue) throw new Rejected(issue);

  const fingerprint = platform === 'x' ? await digest(dispatchText(item).normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()) : null;
  const db = env.DISPATCH_DB;
  const id = crypto.randomUUID();
  const at = Date.now();
  const claim = await db.prepare(`INSERT INTO submissions
    (id,actor,post,variant,version,platform,account,identity,at,status,message,x_fingerprint)
    VALUES(?,?,?,?,?,?,?,?,?,'sending','提交中，请勿重复操作。',?) ON CONFLICT DO NOTHING`)
    .bind(id, admin.actor, item.post_id, item.id, item.version, platform, account.id, channel.identity, at, fingerprint).run();
  ensure(claim.meta.changes === 1, '存在重复内容、已提交版本或未确认结果，请先刷新回执。', 409);

  const receipt: Receipt = { variant: item.id, version: item.version, platform, identity: channel.identity,
    at, status: 'failed', message: '', external_id: null };
  let attempted = false;
  try {
    const images = [];
    for (const [index, attachment] of item.media.entries()) {
      images.push(await admin.image(attachment.media_id, input.paths[index]));
    }
    receipt.external_id = await send(req, env, admin.actor, account, item, input, images, () => { attempted = true; });
    receipt.status = platform === 'wechat' ? 'draft' : 'accepted';
    receipt.message = platform === 'wechat' ? '请到微信公众号后台复核和发表。'
      : platform === 'youtube' ? '视频仍可能在处理，请到 YouTube Studio 核对可见性。' : '平台已返回作品编号，实际可见性以平台为准。';
  } catch (error) {
    if (error instanceof Rejected) receipt.message = error.message;
    else if (attempted) {
      receipt.status = 'unknown';
      receipt.message = '未能确认平台是否已接收，请前往平台核对，切勿重发。';
    } else receipt.message = '提交前准备失败，请检查网络、素材及授权后再试。';
  }
  await db.prepare('UPDATE submissions SET status=?,message=?,external_id=? WHERE id=? AND status=\'sending\'')
    .bind(receipt.status, receipt.message, receipt.external_id, id).run();
  return Response.json(receipt);
}

async function route(req: Request, env: Env, path: string) {
  ensure(env.DISPATCH_ENABLED === 'true' && env.DISPATCH_DB, '本站未开通发布服务，请使用人工发布。', 503);
  ensure(new URL(req.url).origin === env.SITE_ORIGIN, '站点来源无效。', 403);
  if (req.method === 'GET' && path.startsWith('/callback/')) return completeAuthorization(req, env, path.slice(10));
  ensure(req.method === 'POST' && req.headers.get('Origin') === env.SITE_ORIGIN &&
    req.headers.get('X-Distribution') === '1', '请求来源无效。', 403);
  const admin = await authenticate(req, env);
  if (path === '/video') {
    const meta = req.headers.get('X-Upload-Metadata');
    ensure(meta && meta.length < 2048 && req.headers.get('Content-Type') === 'video/mp4', '请检查视频信息。');
    return submit(req, env, admin, JSON.parse(meta));
  }
  const length = Number(req.headers.get('Content-Length'));
  ensure(length > 0 && length <= 16384 && req.headers.get('Content-Type') === 'application/json', '请求格式无效。');
  const body = await req.json<DispatchRequest & { post: string }>();
  if (path === '/submit') return submit(req, env, admin, body);
  const db = env.DISPATCH_DB;
  if (path === '/history') {
    const post = await admin.source(body.post);
    const { results } = await db.prepare(`SELECT variant,version,platform,identity,at,status,message,external_id
      FROM submissions WHERE post=? ORDER BY at DESC LIMIT 50`).bind(post.id).all<Receipt>();
    for (const row of results) {
      if (row.status === 'sending' && row.at < Date.now() - 12 * 60000) {
        row.status = 'unknown';
        row.message = '提交中断，请前往平台核对，切勿重发。';
      }
    }
    return Response.json(results);
  }
  const account = await admin.account(body.account);
  if (path === '/disconnect') {
    await db.batch([
      db.prepare('DELETE FROM challenges WHERE actor=? AND account=?').bind(admin.actor, account.id),
      db.prepare('DELETE FROM connections WHERE actor=? AND account=? AND binding=?').bind(admin.actor, account.id, body.binding),
    ]);
    return Response.json({ ok: true });
  }
  const status = await connection(env, admin.actor, account);
  if (path === '/connection') return Response.json(status);
  if (path === '/connect') {
    ensure(status.configured && account.version === body.accountVersion && account.platform !== 'wechat',
      '请先配置应用并核对最新账号资料。', 409);
    return authorize(env, admin.actor, account);
  }
  throw new Rejected('未知操作。', 404);
}

export default {
  async fetch(req: Request, env: Env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith(apiRoot + '/')) return env.ASSETS.fetch(req);
    let response;
    try {
      response = await route(req, env, path.slice(apiRoot.length));
    } catch (error) {
      const message = error instanceof Rejected ? error.message : '操作未得到确认，请刷新回执并核对平台记录。';
      response = Response.json({ error: message }, { status: error instanceof Rejected ? error.status : 502 });
    }
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    return response;
  },
} satisfies ExportedHandler<Env>;
