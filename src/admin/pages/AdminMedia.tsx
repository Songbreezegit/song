import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Upload, Trash2, Copy, Check, RefreshCw, ExternalLink, Image as ImageIcon, SearchX, X } from 'lucide-react';
import { listMedia, uploadMedia, deleteMedia, type MediaItem } from '../../services/mediaService';
import { useAdminQuery } from '../hooks/useAdminQuery';
import { useAdminAction } from '../hooks/useAdminAction';
import { useCollectionView } from '../hooks/useCollectionView';
import { formatCollectionDate } from '../lib/collection';
import { AdminFeedback } from '../components/AdminFeedback';
import { useAdminConfirmation } from '../hooks/useAdminConfirmation';
import { AdminMotionGroup } from '../components/AdminMotionGroup';
import { AdminLoading } from '../components/AdminLoading';
import { AdminQueryError } from '../components/AdminQueryError';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { CollectionPagination, CollectionToolbar } from '../components/CollectionControls';

function mediaFormat(item: MediaItem): string {
  const extension = item.name.split('.').pop()?.toLowerCase() || '';
  return extension === 'jpeg' ? 'jpg' : extension;
}

export function AdminMedia() {
  const { data: items, setData: setItems, loading, error, reload: loadMedia } = useAdminQuery<MediaItem[]>(listMedia, [], '加载媒体库失败');
  const { feedback, run, pendingKey } = useAdminAction('媒体操作失败');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploading = pendingKey === 'upload';
  const busy = Boolean(pendingKey);
  const { ask, dialog } = useAdminConfirmation();
  const selected = items.find(item => item.path === selectedPath);
  const view = useCollectionView(items.map(item => ({ key: item.path, title: item.name,
    searchText: `${item.name} ${item.path}`, category: mediaFormat(item), updatedAt: item.created_at, item,
  })), 12);
  const formats = [...new Set(items.map(mediaFormat))].sort().map(format => ({ value: format, label: format.toUpperCase() || '其他' }));

  useEffect(() => {
    if (!copiedUrl) return;
    const timer = setTimeout(() => setCopiedUrl(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedUrl]);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await run('upload', () => uploadMedia(file, 'uploads'), {
      successMessage: `文件「${file.name}」上传成功！`, onSuccess: async result => {
        setSelectedPath(result.path);
        await loadMedia();
      },
    });
    input.value = '';
  };
  const handleCopyUrl = (url: string) => {
    setCopiedUrl(null);
    setSelectedPath(items.find(item => item.url === url)?.path || null);
    return run('copy', async () => {
      if (!navigator.clipboard?.writeText) throw new Error('当前浏览器无法自动复制，请在图片详情中选中链接手动复制。');
      await navigator.clipboard.writeText(url);
    }, {
      successMessage: '图片链接已复制，可粘贴到项目封面或文章插图。',
      onSuccess: () => setCopiedUrl(url),
    });
  };
  const handleDelete = (path: string, name: string) => ask({
    title: '删除图片？', message: `删除「${name}」后，引用它的页面将无法显示这张图片。此操作不可撤销。`,
    confirmLabel: '确认删除', destructive: true,
    onConfirm: () => run(path, () => deleteMedia(path), { successMessage: '文件已成功删除',
      onSuccess: () => setItems(previous => previous.filter(item => item.path !== path)),
    }),
  });

  return <div className="admin-collection-page">
    <AdminPageHeader title="媒体库" actions={<>
      <button onClick={loadMedia} className="admin-btn admin-btn-secondary" title="刷新" aria-label="刷新媒体库"
        disabled={loading || busy}><RefreshCw size={15} className={loading ? 'admin-spinner' : ''} />刷新</button>
      <button className="admin-btn admin-btn-primary" disabled={busy} onClick={() => fileInput.current?.click()}>
        <Upload size={16} />{uploading ? '上传中...' : '上传新图片'}
      </button>
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload}
        disabled={busy} className="admin-visually-hidden" aria-label="选择上传图片" />
    </>} />
    <AdminFeedback feedback={feedback} />
    {dialog}
    <div className="admin-media-workspace">
      <section className="admin-card admin-collection-card admin-media-library" aria-label="图片列表">
        <div className="admin-media-library-heading"><h2>图片资源 <span>{loading || error ? '—' : items.length}</span></h2>
          <p>JPG / PNG / WebP，最大 5 MB</p>
        </div>
        <CollectionToolbar label="图片" query={view.filters.query} onQuery={value => view.updateFilter('query', value)}
          category={view.filters.category} categories={formats} categoryLabel="格式" onCategory={value => view.updateFilter('category', value)}
          sort={view.filters.sort} onSort={value => view.updateFilter('sort', value)} includeOrder={false}
          hasFilters={view.hasFilters} onClear={view.clearFilters} />
        {loading ? <AdminLoading message="正在加载媒体库..." /> : error ? <AdminQueryError error={error} onRetry={loadMedia} /> :
          items.length === 0 ? <div className="admin-empty-state"><div className="admin-empty-icon"><ImageIcon size={30} /></div>
            <h3>媒体库中暂无已上传的文件。</h3>
            <button className="admin-btn admin-btn-primary" disabled={busy} onClick={() => fileInput.current?.click()}><Upload size={16} />上传新图片</button>
          </div> : view.total === 0 ? <div className="admin-empty-state"><div className="admin-empty-icon"><SearchX size={28} /></div>
            <h3>没有匹配的图片</h3>
            <button className="admin-btn admin-btn-secondary" onClick={view.clearFilters}>清除筛选</button>
          </div> : <>
            <AdminMotionGroup className="admin-media-grid">{view.visible.map(({ item }) => <div key={item.path}
              className={`admin-media-card${selected?.path === item.path ? ' is-selected' : ''}`}>
              <button className="admin-media-select" aria-label={`选择图片：${item.name}`} aria-pressed={selected?.path === item.path}
                onClick={() => setSelectedPath(item.path)}><img src={item.url} alt={item.name} className="admin-media-thumb" loading="lazy" /></button>
              <div className="admin-media-info"><span className="admin-media-name" title={item.name}>{item.name}</span>
                <div className="admin-media-meta"><span>{mediaFormat(item).toUpperCase()}</span><span>{formatCollectionDate(item.created_at)}</span></div>
                <div className="admin-media-actions">
                  <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => handleCopyUrl(item.url)}
                    disabled={busy} title="复制公开访问链接" aria-label={`复制链接：${item.name}`}>
                    {copiedUrl === item.url ? <Check size={13} /> : <Copy size={13} />}{copiedUrl === item.url ? '已复制' : '复制链接'}
                  </button>
                  <a href={item.url} target="_blank" rel="noreferrer" className="admin-btn admin-btn-secondary admin-btn-sm" title="查看原图"
                    aria-label={`查看原图：${item.name}`}><ExternalLink size={13} /></a>
                  <button className="admin-btn admin-btn-danger admin-btn-sm" onClick={() => handleDelete(item.path, item.name)} disabled={busy}
                    title="删除图片" aria-haspopup="dialog" aria-label={`删除图片：${item.name}`}><Trash2 size={13} /></button>
                </div>
              </div>
            </div>)}</AdminMotionGroup>
            <CollectionPagination total={view.total} page={view.page} pageCount={view.pageCount} pageSize={view.pageSize}
              onPage={value => view.updateFilter('page', value)} />
          </>}
      </section>
      <AdminMotionGroup>
      {selected && !loading && !error && <aside key={selected.path} className="admin-card admin-media-detail" aria-label="图片详情">
        <div className="admin-media-detail-heading"><h2>图片详情</h2><button className="admin-btn admin-btn-secondary admin-btn-sm"
          aria-label="关闭图片详情" onClick={() => setSelectedPath(null)}><X size={15} /></button></div>
        <img className="admin-media-detail-preview" src={selected.url} alt={selected.name} />
        <h3>{selected.name}</h3>
        <dl className="admin-media-properties"><div><dt>格式</dt><dd>{mediaFormat(selected).toUpperCase()}</dd></div>
          <div><dt>上传日期</dt><dd>{formatCollectionDate(selected.created_at)}</dd></div>
          <div><dt>存储路径</dt><dd>{selected.path}</dd></div></dl>
        <label className="admin-label" htmlFor="selected-media-url">图片链接</label>
        <input id="selected-media-url" className="admin-input" readOnly value={selected.url} onFocus={event => event.currentTarget.select()} />
        <button className="admin-btn admin-btn-primary admin-media-copy-button" disabled={busy} title="复制公开访问链接"
          onClick={() => handleCopyUrl(selected.url)}>{copiedUrl === selected.url ? <Check size={15} /> : <Copy size={15} />}
          {copiedUrl === selected.url ? '已复制图片链接' : '复制图片链接'}</button>
        <a href={selected.url} target="_blank" rel="noreferrer" className="admin-btn admin-btn-secondary admin-media-copy-button"><ExternalLink size={15} />查看原图</a>
      </aside>}
      </AdminMotionGroup>
    </div>
  </div>;
}
