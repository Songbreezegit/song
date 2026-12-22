import type { DistributionPlatform, DistributionVariantRecord } from '../types/distribution';

export const apiRoot = '/api/distribution';
export const maxVideoSize = 90 * 1024 * 1024;
export const channels = ['x', 'weibo', 'youtube', 'wechat'] as const;
export type Channel = typeof channels[number];
export function canConnect(platform: DistributionPlatform): platform is Channel {
  return channels.some(value => value === platform);
}

export const channelGuides: Record<DistributionPlatform, { action: string; note: string; url?: string }> = {
  x: { action: '发布到 X', note: '文字或最多 4 张配图。创建费通常为 $0.015，含链接 $0.200，读取等另计。请勿跨账号发相同或近似内容。',
    url: 'https://docs.x.com/x-api/getting-started/pricing' },
  weibo: { action: '分享链接到微博', note: '仅限网站应用绑定域名的链接。请勿添加话题，最多附一张 JPG 或 PNG。微博会收到操作人 IP。',
    url: 'https://open.weibo.com/wiki/2/statuses/share' },
  wechat: { action: '写入公众号草稿箱', note: '上传一张永久封面，正文按段落写入。个人公众号需在公众平台确认并发表。', url: 'https://mp.weixin.qq.com/' },
  youtube: { action: '上传到 YouTube', note: '从视频稿读取标题和说明，另选一个不超过 90 MiB 的 MP4 文件。上传后视频仍需处理。',
    url: 'https://studio.youtube.com/' },
  douyin: { action: '人工发布', note: '个人主体无法创建代发所需的网站应用。请复制稿件后在抖音创作者中心发布。', url: 'https://creator.douyin.com/' },
  bilibili: { action: '人工发布', note: '开放平台暂未开放个人开发者入驻。请在创作中心投稿。', url: 'https://member.bilibili.com/' },
  xiaohongshu: { action: '人工发布', note: '代发笔记权限仍在内测，请在创作服务平台发布。', url: 'https://creator.xiaohongshu.com/' },
  zhihu: { action: '人工发布', note: '知乎同步助手面向获邀创作者，网站暂未接入。', url: 'https://www.zhihu.com/playground/zhihu-sync' },
  other: { action: '人工发布', note: '请复制文案并前往目标平台发布。' },
};
export interface Connection {
  account: string;
  configured: boolean;
  identity?: string;
  binding?: string;
  domain?: string;
  expires?: number;
}
export interface VideoChoices {
  privacy: 'private' | 'unlisted' | 'public';
  kids: boolean;
  synthetic: boolean;
  paid: boolean;
}
export interface DispatchRequest {
  variant: string;
  version: number;
  account: string;
  accountVersion: number;
  binding: string;
  paths: string[];
  confirmed: true;
  video?: VideoChoices;
}
export interface Receipt {
  variant: string;
  version: number;
  platform: Channel;
  identity: string;
  status: 'sending' | 'accepted' | 'draft' | 'failed' | 'unknown';
  message: string;
  external_id: string | null;
  at: number;
}
export const receiptNames: Record<Receipt['status'], string> = {
  sending: '提交中', accepted: '平台已接收', draft: '已写入草稿箱', failed: '提交失败', unknown: '结果待核对',
};
export function receiptLink(row: Receipt) {
  if (row.status !== 'accepted' || !row.external_id) return;
  if (row.platform === 'x' && /^\d+$/.test(row.external_id)) return 'https://x.com/i/status/' + row.external_id;
  if (row.platform === 'youtube' && /^[\w-]+$/.test(row.external_id)) return 'https://www.youtube.com/watch?v=' + row.external_id;
}

type Content = Pick<DistributionVariantRecord, 'title' | 'body' | 'tags' | 'media' | 'platform' | 'content_type' | 'status'>;
export function dispatchText(item: Content) {
  const tags = item.tags.map(tag => '#' + tag).join(' ');
  // X and Weibo have no separate title field. Keep the preview and payload identical.
  return [item.platform === 'x' || item.platform === 'weibo' ? item.title : '', item.body, tags].filter(Boolean).join('\n\n');
}

// Local preflight only. X performs the authoritative URL and character checks.
export function xLength(text: string) {
  const shortened = text.normalize('NFC').replace(/https?:\/\/[^\s]+/gi, 'x'.repeat(23));
  let count = 0;
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(shortened)) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(segment)) { count += 2; continue; }
    for (const char of segment) {
      const code = char.codePointAt(0)!;
      count += code <= 0x10ff || (code >= 0x2000 && code <= 0x200d) ||
        (code >= 0x2010 && code <= 0x201f) || (code >= 0x2032 && code <= 0x2037) ? 1 : 2;
    }
  }
  return count;
}

export function dispatchIssue(item: Content, domain?: string): string | null {
  if (!canConnect(item.platform)) return channelGuides[item.platform].note;
  if (item.media.some(m => m.processing_notes || m.aspect_ratio_hint)) return '请处理素材并清除裁切比例和处理说明后再提交。';
  const text = dispatchText(item);
  const count = item.media.length;
  if (item.platform === 'youtube') {
    if (item.content_type !== 'video' || count) return '选择视频类型，移除附图后保存。上传时另选本地视频。';
    if (!item.title.trim() || /[<>]/.test(item.title + text) || [...item.title].length > 100 ||
      new TextEncoder().encode(text).length > 5000) return '请检查标题（100 字符内）与说明（含标签不超过 5000 字节），不能含尖括号。';
    return null;
  }
  if (item.status !== 'ready') return '请先将平台稿保存为待发布。';
  if (item.platform === 'wechat') {
    if (item.content_type !== 'article' || count !== 1 || !item.media[0].is_cover) return '公众号草稿需要文章类型，且只选一张 JPG 或 PNG 作为封面。';
    if (!item.body.trim() || [...item.title].length > 32 || text.length >= 20000) return '需要正文，标题不超过 32 个字，正文与标签少于 2 万字符。';
    return null;
  }
  if (!['image_text', 'moment'].includes(item.content_type)) return '仅支持动态和图文。';
  if (item.content_type === 'image_text' && !count) return '图文稿需要配图。';
  if (item.platform === 'weibo') {
    if (count > 1 || item.tags.length || /[#＃]/.test(text) || [...text].length > 140) return '请缩短至 140 个字符以内，移除话题和标签，最多附一张图片。';
    const links = text.match(/https?:\/\/[^\s]+/gi) ?? [];
    if (!links.length || links.some(link => {
      try {
        const url = new URL(link);
        return !domain || url.protocol !== 'https:' || url.host !== domain || !!url.username || !!url.password;
      } catch { return true; }
    })) return '请在正文中使用网站应用绑定域名的 HTTPS 链接' + (domain ? '（' + domain + '）' : '') + '。';
  } else {
    if (count > 4) return 'X 最多附 4 张图片。';
    if (text.length > 10000 || xLength(text) > 280) return '请缩短稿件。X 常规帖子最多 280 个加权字符。';
  }
  return null;
}
