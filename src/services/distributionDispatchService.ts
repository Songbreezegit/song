import { supabase } from '../lib/supabase';
import { apiRoot, canConnect, type Connection, type DispatchRequest, type Receipt } from '../lib/distributionDispatch';
import { fetchDistributionVariants, getDistributionVariant } from './distributionVariantService';
import { listMedia } from './mediaService';
import { getDistributionPost, fetchDistributionAccounts } from './distributionService';

export const dispatchEnabled = import.meta.env.VITE_DISTRIBUTION_API === 'true';

async function call<T>(path: string, payload: object, file?: File): Promise<T> {
  if (!dispatchEnabled) throw new Error('本站未开通发布服务。');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error('请重新登录后台。');
  const json = JSON.stringify(payload);
  const res = await fetch(apiRoot + path, {
    method: 'POST', redirect: 'error', cache: 'no-store', credentials: 'same-origin',
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'X-Distribution': '1',
      'Content-Type': file ? 'video/mp4' : 'application/json', ...(file ? { 'X-Upload-Metadata': json } : {}) },
    body: file ?? json,
  });
  if (!res.headers.get('content-type')?.includes('application/json')) throw new Error('发布服务未响应，请核对站点配置和提交记录。');
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || '请刷新回执后核对结果。');
  return result as T;
}

export const checkConnection = (account: string) => call<Connection>('/connection', { account });
export const disconnect = (account: string, binding: string) => call('/disconnect', { account, binding });
export async function connect(account: string, accountVersion: number) {
  const { url } = await call<{ url: string }>('/connect', { account, accountVersion });
  if (!['https://x.com', 'https://accounts.google.com', 'https://api.weibo.com'].includes(new URL(url).origin)) {
    throw new Error('授权地址无效。');
  }
  window.location.assign(url);
}
export const dispatch = (input: DispatchRequest, file?: File) => call<Receipt>(file ? '/video' : '/submit', input, file);

export async function dispatchWorkspace(post: string) {
  const [source, accounts, summaries, media] = await Promise.all([
    getDistributionPost(post), fetchDistributionAccounts(), fetchDistributionVariants(post), listMedia(),
  ]);
  if (!source) throw new Error('无法读取内容源。');
  const targets = await Promise.all(source.account_ids.map(async id => {
    const account = accounts.find(a => a.id === id);
    const summary = summaries.find(row => row.account_id === id);
    if (!account) throw new Error('请先核对目标账号。');
    const [variant, channel] = await Promise.all([
      summary ? getDistributionVariant(post, summary.id) : null,
      canConnect(account.platform) && dispatchEnabled ? checkConnection(id) : null,
    ]);
    return { account, variant, channel };
  }));
  const history = dispatchEnabled ? await call<Receipt[]>('/history', { post }) : [];
  return { source, targets, media, history };
}
