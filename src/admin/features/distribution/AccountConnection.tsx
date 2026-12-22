import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { canConnect, channelGuides } from '../../../lib/distributionDispatch';
import { checkConnection, connect, disconnect, dispatchEnabled } from '../../../services/distributionDispatchService';
import type { DistributionAccountRecord } from '../../../types/distribution';
import { useAdminQuery } from '../../hooks/useAdminQuery';
import './dispatch.css';

export function AccountConnection({ account, dirty }: { account: DistributionAccountRecord; dirty: boolean }) {
  const { platform, id, version } = account;
  const [search] = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const guide = channelGuides[platform];
  const usable = canConnect(platform) && account.is_enabled && !account.archived_at && dispatchEnabled;
  const load = useCallback(async () => usable ? checkConnection(id) : null, [id, usable]);
  const query = useAdminQuery(load, null, '无法读取授权状态。');
  const channel = query.data;
  const run = async (remove: boolean) => {
    if (dirty || pending) return;
    setPending(true);
    setError('');
    try {
      if (remove && channel?.binding) {
        await disconnect(id, channel.binding);
        await query.reload();
      } else await connect(id, version);
    } catch (e) { setError(e instanceof Error ? e.message : '授权操作失败，请重试。'); }
    finally { setPending(false); }
  };
  return <section className="admin-card dispatch-connect">
    <h2 className="admin-card-title">{guide.action}</h2>
    <p>{guide.note}</p>
    {guide.url && <a href={guide.url} target="_blank" rel="noreferrer">查看平台说明或入口 ↗</a>}
    {canConnect(platform) && <div>
      {search.get('connection') === 'failed' && <p role="alert">未能核对授权，请重新连接。</p>}
      {search.get('connection') === 'cancelled' && <p role="status">已取消本次授权。</p>}
      {dirty ? <p>请先保存账号。更新资料后需重新核对授权。</p>
        : !usable || !channel?.configured ? <p>{query.loading ? '正在检查…' : '暂未开通，请使用人工发布。'}</p>
        : <>
          {channel.identity && <p>目标账号 <strong>{channel.identity}</strong></p>}
          {channel.expires && <p>授权有效至 {new Date(channel.expires).toLocaleString('zh-CN')}</p>}
          {platform !== 'wechat' && <>
            {platform === 'youtube' && <p>授权后读取频道名称和编号，仅用于核对上传目标。可在此断开连接，也可在
              <a href="https://myaccount.google.com/permissions" rel="noreferrer" target="_blank">Google 账号</a>撤销授权。</p>}
            <button className="admin-btn admin-btn-secondary" type="button" disabled={pending || query.loading}
              onClick={() => void run(Boolean(channel.binding))}>{channel.binding ? '断开连接' : '授权连接'}</button>
          </>}
        </>}
    </div>}
    {(error || query.error) && <p role="alert">{error || query.error}</p>}
  </section>;
}
