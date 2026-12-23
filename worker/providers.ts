import { dispatchText, maxVideoSize, type DispatchRequest, type VideoChoices } from '../src/lib/distributionDispatch';
import type { DistributionAccountRecord as Account, DistributionVariantRecord as Variant } from '../src/types/distribution';
import { ensure, Rejected, upstream, type Env } from './access';
import { retrieveToken, wechatAccount } from './connections';

export function checkVideo(req: Request, video?: VideoChoices) {
  const bytes = Number(req.headers.get('Content-Length'));
  ensure(video && ['private', 'unlisted', 'public'].includes(video.privacy) &&
    [video.kids, video.synthetic, video.paid].every(v => typeof v === 'boolean'), '请确认可见性、受众、合成内容和商业声明。');
  ensure(req.headers.get('Content-Type') === 'video/mp4' && req.body &&
    Number.isSafeInteger(bytes) && bytes > 0 && bytes <= maxVideoSize, '仅接受 90 MiB 以内的 MP4 文件。');
  return bytes;
}

const json = { 'Content-Type': 'application/json' };
const userHeaders = (token: string) => ({ Authorization: 'Bearer ' + token });
function filename(blob: Blob) { return 'image.' + blob.type.split('/')[1]; }

// Only explicit rejections before delivery are safely retryable. Losing a final
// response or receiving an incomplete success can mean the platform already wrote it.
async function delivery<T>(res: Response) {
  if ([400, 401, 402, 403, 404, 413, 415, 422, 429].includes(res.status)) {
    throw new Rejected(res.status === 429 ? '平台限流，稍后再试。' : '平台拒绝了请求（' + res.status + '），请核对授权、额度与内容。');
  }
  if (!res.ok) throw new Error('Unconfirmed delivery');
  return res.json<T>();
}
function received(value: unknown) {
  if (typeof value !== 'string' || !value || value.length > 256) throw new Error('Missing receipt');
  return value;
}

async function sendX(token: string, text: string, images: Blob[], commit: () => void) {
  const headers = userHeaders(token);
  const ids: string[] = [];
  for (const image of images) {
    const body = new FormData();
    body.set('media', image, filename(image));
    body.set('media_category', 'tweet_image');
    const res = await upstream('https://api.x.com/2/media/upload', { method: 'POST', headers, body });
    const row = await res.json<{ data?: { id?: string } }>();
    ensure(res.ok && row.data?.id, 'X 图片上传失败，请核对素材和授权。');
    ids.push(row.data.id);
  }
  commit();
  const result = await delivery<{ data?: { id?: string } }>(await upstream('https://api.x.com/2/tweets', {
    method: 'POST', headers: { ...headers, ...json },
    body: JSON.stringify({ text, ...(ids.length ? { media: { media_ids: ids } } : {}) }),
  }));
  return received(result.data?.id);
}

async function shareWeibo(req: Request, token: string, text: string, image: Blob | undefined, commit: () => void) {
  const ip = req.headers.get('CF-Connecting-IP');
  ensure(ip && /^[\da-f:.]+$/i.test(ip), '需要由 Cloudflare 传递真实操作 IP。');
  const body = image ? new FormData() : new URLSearchParams();
  body.set('access_token', token);
  body.set('status', text);
  body.set('rip', ip);
  if (image && body instanceof FormData) {
    ensure(image.type !== 'image/webp' && image.size < 5242880, '微博配图应为小于 5 MiB 的 JPG 或 PNG。');
    body.set('pic', image, filename(image));
  }
  commit();
  const row = await delivery<{ idstr?: string; error_code?: number }>(await upstream('https://api.weibo.com/2/statuses/share.json', {
    method: 'POST', body,
  }));
  if (row.error_code && !row.idstr) throw new Rejected('微博拒绝了分享，请核对应用权限、链接和话题。');
  return received(row.idstr);
}

function articleBody(text: string) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return escaped.split(/\r?\n/).map(line => '<p>' + (line || '<br>') + '</p>').join('');
}

async function wechatDraft(env: Env, actor: string, account: Account, item: Variant, cover: Blob, commit: () => void) {
  const app = wechatAccount(env, actor, account);
  ensure(app && cover && cover.type !== 'image/webp', '请核对公众号配置与封面格式。');
  const content = articleBody(dispatchText(item));
  ensure(content.length < 20000, '正文排版后超过公众号限制，请缩短内容。');
  const base = 'https://api.weixin.qq.com/cgi-bin/';
  const auth = await upstream(base + 'stable_token', { method: 'POST', headers: json,
    body: JSON.stringify({ grant_type: 'client_credential', appid: app.appId, secret: app.secret, force_refresh: false }) });
  const credentials = await auth.json<{ access_token?: string }>();
  ensure(auth.ok && credentials.access_token, '公众号授权失败，请核对 IP 白名单和应用配置。');
  const query = '?access_token=' + encodeURIComponent(credentials.access_token);
  const body = new FormData();
  body.append('media', cover, filename(cover));
  const media = await upstream(base + 'material/add_material' + query + '&type=image', { method: 'POST', body });
  const { media_id } = await media.json<{ media_id?: string }>();
  ensure(media.ok && media_id, '封面素材写入失败，请检查公众号素材库。');
  commit();
  const row = await delivery<{ errcode?: number; media_id?: string }>(await upstream(base + 'draft/add' + query, {
    method: 'POST', headers: json, body: JSON.stringify({
      articles: [{ article_type: 'news', title: item.title, content, thumb_media_id: media_id }],
    }),
  }));
  if (row.errcode && !row.media_id) throw new Rejected('公众号拒绝写入草稿，请检查权限与素材库中已上传的封面。');
  return received(row.media_id);
}

async function uploadVideo(req: Request, token: string, item: Variant, video: VideoChoices, commit: () => void) {
  const bytes = checkVideo(req, video);
  const headers = userHeaders(token);
  const path = 'https://www.googleapis.com/upload/youtube/v3/videos';
  const start = await upstream(path + '?uploadType=resumable&part=snippet,status,paidProductPlacementDetails&notifySubscribers=false', {
    method: 'POST',
    headers: { ...headers, ...json, 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(bytes) },
    body: JSON.stringify({ snippet: { title: item.title, description: dispatchText(item) },
      status: { privacyStatus: video.privacy, selfDeclaredMadeForKids: video.kids, containsSyntheticMedia: video.synthetic },
      paidProductPlacementDetails: { hasPaidProductPlacement: video.paid } }),
  });
  const location = start.headers.get('location');
  ensure(start.ok && location && location.startsWith(path + '?'), '未能创建 YouTube 上传会话，请检查授权和配额。');
  // Pass the incoming fixed-length body through without buffering a video in Worker memory.
  commit();
  const row = await delivery<{ id?: string; status?: { uploadStatus?: string } }>(await upstream(location, {
    method: 'PUT', headers: { ...headers, 'Content-Type': 'video/mp4', 'Content-Length': String(bytes) },
    body: req.body,
  }, 600000));
  if (['failed', 'rejected'].includes(row.status?.uploadStatus ?? '')) throw new Rejected('YouTube 拒绝了该视频。');
  return received(row.id);
}

export async function send(req: Request, env: Env, actor: string, account: Account, item: Variant,
  input: DispatchRequest, images: Blob[], commit: () => void) {
  if (account.platform === 'wechat') return wechatDraft(env, actor, account, item, images[0], commit);
  const token = await retrieveToken(env, actor, account, input.binding);
  switch (account.platform) {
    case 'x': return sendX(token, dispatchText(item), images, commit);
    case 'weibo': return shareWeibo(req, token, dispatchText(item), images[0], commit);
    case 'youtube': return uploadVideo(req, token, item, input.video!, commit);
    default: throw new Rejected('当前渠道仅支持人工发布。');
  }
}
