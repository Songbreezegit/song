import { useCallback, useRef, useState } from 'react';
import { Link, useBeforeUnload, useBlocker, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Send } from 'lucide-react';
import { channelGuides, canConnect, dispatchIssue, dispatchText, maxVideoSize, receiptLink, receiptNames,
  type Receipt, type VideoChoices } from '../../lib/distributionDispatch';
import { dispatch, dispatchEnabled, dispatchWorkspace } from '../../services/distributionDispatchService';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { AdminLoading } from '../components/AdminLoading';
import { AdminQueryError } from '../components/AdminQueryError';
import { DistributionTabs } from '../features/distribution/DistributionChrome';
import { DistributionLeaveDialog } from '../features/distribution/DistributionLeaveDialog';
import { platformLabels } from '../features/distribution/distributionForm';
import { variantReadOnlyReason } from '../features/distribution/variantModel';
import { variantWorkspacePath } from '../features/distribution/variantWorkspace';
import { useAdminQuery } from '../hooks/useAdminQuery';
import '../features/distribution/dispatch.css';

type Workspace = Awaited<ReturnType<typeof dispatchWorkspace>>;
type Target = Workspace['targets'][number];

function availability(work: Workspace, target: Target) {
  const { account, variant, channel } = target;
  const reason = variantReadOnlyReason(work.source, account, variant ?? undefined);
  if (reason) return reason;
  if (!variant) return '请先生成平台稿。';
  if (!canConnect(account.platform)) return '请在平台稿中复制或导出，前往平台人工发布。';
  const existing = work.history.find(row => row.variant === variant.id && row.status !== 'failed' &&
    (row.version === variant.version || row.status === 'unknown' || row.status === 'sending'));
  if (existing) return receiptNames[existing.status] + '，请查看提交记录。';
  if (variant.source_version !== work.source.version) return '请先核对新版内容源。';
  if (!dispatchEnabled || !channel?.configured) return '此账号尚未开通发布服务。';
  if (!channel.binding || !channel.identity) return '请先连接平台账号。';
  if (variant.media.some(link => !work.media.some(m => m.id === link.media_id))) return '有素材不可用，请重新选择。';
  if ((account.platform === 'wechat' || account.platform === 'weibo') &&
    variant.media.some(link => work.media.find(m => m.id === link.media_id)?.mime_type === 'image/webp')) {
    return '请改用 JPG 或 PNG 图片。';
  }
  return dispatchIssue(variant, channel.domain);
}

export function AdminDistributionDispatch() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  return <DispatchPage key={id} post={id} focus={params.get('account')} />;
}

function DispatchPage({ post, focus }: { post: string; focus: string | null }) {
  const load = useCallback(() => dispatchWorkspace(post), [post]);
  const query = useAdminQuery<Workspace | null>(load, null, '无法读取发布目标。');
  const [busy, setBusy] = useState(false);
  const blocker = useBlocker(busy);
  useBeforeUnload(useCallback(event => {
    if (busy) { event.preventDefault(); event.returnValue = ''; }
  }, [busy]));
  return <div className="distribution-workspace dispatch-workspace">
    <DistributionTabs />
    {blocker.state === 'blocked' && <DistributionLeaveDialog stay={blocker.reset} leave={blocker.proceed} saving={busy} isDirty={false} />}
    <AdminPageHeader title="核对与发布" meta={query.data?.source.title} actions={<>
      <Link className="admin-btn admin-btn-secondary" to={variantWorkspacePath(post)}><ArrowLeft size={15} />返回平台版本</Link>
      <button className="admin-btn admin-btn-secondary" type="button" disabled={busy || query.loading} onClick={query.reload}><RefreshCw size={15} />刷新回执</button>
    </>} />
    {query.loading ? <AdminLoading /> : query.error ? <AdminQueryError error={query.error} onRetry={query.reload} />
      : query.data && <Review work={query.data} focus={focus} busy={busy} setBusy={setBusy} />}
  </div>;
}

function Review({ work, focus, busy, setBusy }: {
  work: Workspace; focus: string | null; busy: boolean; setBusy: (value: boolean) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [file, setFile] = useState<File>();
  const [choices, setChoices] = useState<Partial<VideoChoices>>({ privacy: 'private' });
  const [results, setResults] = useState<Receipt[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lock = useRef(false);
  const targets = work.targets.map(target => ({ ...target, issue: availability(work, target) }))
    .sort((a, b) => Number(b.account.id === focus) - Number(a.account.id === focus));
  const chosen = targets.filter(row => !row.issue && selected.includes(row.account.id));
  const video = chosen.some(row => row.account.platform === 'youtube');
  const videoOk = !video || (file && file.type === 'video/mp4' && file.size > 0 && file.size <= maxVideoSize &&
    choices.kids !== undefined && choices.synthetic !== undefined && choices.paid !== undefined);
  const done = results.length > 0 || Object.keys(errors).length > 0;
  const ready = !busy && !done && chosen.length && videoOk;
  const history = [...results, ...work.history];

  const submit = async () => {
    if (!ready || !confirmed || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await Promise.all(chosen.map(async ({ account, channel, variant }) => {
        if (!variant || !channel?.binding) return;
        const upload = account.platform === 'youtube';
        try {
          const receipt = await dispatch({
            account: account.id, accountVersion: account.version, variant: variant.id, version: variant.version,
            binding: channel.binding, confirmed: true, paths: variant.media.map(m => work.media.find(row => row.id === m.media_id)!.path),
            ...(upload ? { video: choices as VideoChoices } : {}),
          }, upload ? file : undefined);
          setResults(rows => [receipt, ...rows]);
        } catch (error) {
          setErrors(rows => ({ ...rows, [account.id]: error instanceof Error && error.name !== 'TypeError'
            ? error.message : '请求中断，平台可能已接收。请先核对回执和平台记录。' }));
        }
      }));
    } finally {
      setBusy(false);
      setConfirmed(false);
    }
  };
  return <>
    <div className="dispatch-grid">
      <section className="admin-card dispatch-targets">
        <h2 className="admin-card-title">选择发布目标</h2>
        {!targets.length && <p>请先在内容源中添加目标账号。</p>}
        {targets.map(({ account, variant, channel, issue }) => {
          const guide = channelGuides[account.platform];
          const checked = selected.includes(account.id);
          const single = ['x', 'youtube'].includes(account.platform) && !checked && chosen.some(row => row.account.platform === account.platform);
          return <div className="dispatch-target" key={account.id}>
            <div className="dispatch-row">
              <label><input type="checkbox" checked={checked} disabled={busy || done || !!issue || single} onChange={() => {
                setSelected(checked ? selected.filter(id => id !== account.id) : [...selected, account.id]);
                setConfirmed(false);
                if (account.platform === 'youtube') { setFile(undefined); setChoices({ privacy: 'private' }); }
              }} />
                <strong>{account.name}</strong> <span>{platformLabels[account.platform]}</span>
              </label>
              <div className="dispatch-links">
                <Link to={'/admin/distribution/accounts/' + account.id}>账号设置</Link>
                {variant && <Link to={variantWorkspacePath(work.source.id) + '/' + variant.id}>查看稿件 v{variant.version}</Link>}
              </div>
            </div>
            <p>{guide.note}</p>
            {guide.url && !canConnect(account.platform) && <a href={guide.url} target="_blank" rel="noreferrer">打开官方入口 ↗</a>}
            {channel?.identity && <p>接收账号 <strong>{channel.identity}</strong></p>}
            {(issue || single) && <p className="dispatch-note">{issue || '本次只能选一个该平台的账号。'}</p>}
            {variant && checked && <div className="dispatch-preview">
              <strong>{guide.action}</strong>
              {account.platform === 'youtube' && <p>使用视频稿 v{variant.version} 的文字信息，提交后会新建视频。</p>}
              {['wechat', 'youtube'].includes(variant.platform) && <h3>{variant.title}</h3>}
              <p>{dispatchText(variant)}</p>
              {variant.media.map((link, i) => <img key={link.media_id} src={work.media.find(m => m.id === link.media_id)?.url}
                alt={link.is_cover ? '封面' : '配图 ' + (i + 1)} />)}
              {account.platform === 'youtube' && <fieldset disabled={busy || done} className="dispatch-video">
                <legend>新视频上传</legend>
                <p>仅使用已保存的标题、正文和标签。本次上传独立于稿件状态及发布日历，不通知订阅者。</p>
                <label>选择视频<input type="file" accept="video/mp4" onChange={event => {
                  setFile(event.target.files?.[0]); setConfirmed(false);
                }} /></label>
                {file && (file.type !== 'video/mp4' || !file.size || file.size > maxVideoSize) && <p role="alert">请选择 90 MiB 以内的 MP4 文件。</p>}
                <label>可见性<select className="admin-select" value={choices.privacy} onChange={event => {
                  setChoices({ ...choices, privacy: event.target.value as VideoChoices['privacy'] }); setConfirmed(false);
                }}><option value="private">私密</option><option value="unlisted">不公开列出</option><option value="public">公开</option></select></label>
                {([['kids', '是否专为儿童制作'], ['synthetic', '是否含需披露的改动或合成内容'], ['paid', '是否含付费植入']] as const).map(([key, label]) =>
                  <label key={key}>{label}<select className="admin-select" value={String(choices[key] ?? '')} onChange={event => {
                    setChoices({ ...choices, [key]: event.target.value === '' ? undefined : event.target.value === 'true' }); setConfirmed(false);
                  }}><option value="">请选择</option><option value="false">否</option><option value="true">是</option></select></label>)}
                <p>确认上传即表示视频符合 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube 服务条款和社区准则</a>，且不会侵犯他人的版权或隐私权。</p>
              </fieldset>}
            </div>}
            {errors[account.id] && <p role="alert">{errors[account.id]}</p>}
          </div>;
        })}
      </section>
      <aside>
        <section className="admin-card dispatch-confirm">
          <h2 className="admin-card-title">本次提交</h2>
          {chosen.length ? chosen.map(row => <p key={row.account.id}><strong>{row.account.name}</strong><br />{channelGuides[row.account.platform].action}</p>)
            : <p>勾选账号后，核对每份稿件的实际内容和接收账号。</p>}
          <p>立即执行，已有日历任务仍需单独处理。各平台分别返回结果。</p>
          {chosen.some(row => row.account.platform === 'wechat') && <p>公众号仅保存草稿，上传的封面会留在素材库。</p>}
          {done && !busy ? <p role="status">请查看提交记录。再次操作前请先刷新回执。</p> : <>
            <label><input type="checkbox" disabled={!ready} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />我已核对账号和内容，同意本次操作及可能产生的费用</label>
            <button type="button" className="admin-btn admin-btn-primary" disabled={!ready || !confirmed}
              onClick={() => void submit()}><Send size={15} />{busy ? '提交中…' : '确认提交' + (chosen.length ? '（' + chosen.length + '）' : '')}</button>
          </>}
        </section>
      </aside>
    </div>
    <section className="admin-card dispatch-history" aria-live="polite">
      <h2 className="admin-card-title">提交记录</h2>
      {!history.length && <p>此内容还没有平台提交记录。</p>}
      {history.map((row, index) => <div key={index} className="dispatch-result">
        <div className="dispatch-row"><strong>{platformLabels[row.platform]} · {row.identity} · v{row.version}</strong>
          <span>{new Date(row.at).toLocaleString('zh-CN')}</span></div>
        <p><strong>{receiptNames[row.status]}</strong>　{row.message}</p>
        {receiptLink(row) ? <a href={receiptLink(row)} target="_blank" rel="noreferrer">查看作品 ↗</a>
          : row.external_id && <p>平台编号 {row.external_id}</p>}
      </div>)}
    </section>
  </>;
}
