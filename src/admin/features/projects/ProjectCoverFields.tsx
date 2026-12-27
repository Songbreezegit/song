import { Upload, ExternalLink, Image as ImageIcon } from 'lucide-react';
import type { useProjectEditor } from './useProjectEditor';
import { safeImageUrl } from '../../../lib/safeUrl';
import { AdminMotionGroup } from '../../components/AdminMotionGroup';

export function ProjectCoverFields({ editor }: { editor: ReturnType<typeof useProjectEditor> }) {
  const { draft, setField, uploadingCover, handleCoverUpload } = editor;
  const coverUrl = safeImageUrl(draft.cover_image);
  return (
        <div className="admin-grid-2 admin-editor-section" id="project-cover">
          <div className="admin-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">相关链接</h3>
            </div>
            <div className="admin-form-group">
              <label className="admin-label" htmlFor="github-url">GitHub 仓库链接</label>
              <input
                id="github-url"
                type="url"
                className="admin-input"
                placeholder="https://github.com/Songbreezegit/..."
                value={draft.github_url}
                onChange={(e) => setField('github_url', e.target.value)}
              />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label" htmlFor="live-url">项目官网 (可选)</label>
              <input
                id="live-url"
                type="url"
                className="admin-input"
                placeholder="https://project.example.com/"
                value={draft.live_url}
                onChange={(e) => setField('live_url', e.target.value)}
              />
            </div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">封面图片</h3>
            </div>

            <AdminMotionGroup focusTarget="#project-cover-url">
            {coverUrl ? (
              <div key="cover" style={{ marginBottom: '14px' }}>
                <img
                  src={coverUrl}
                  alt="封面预览"
                  style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--admin-border)' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                  <a
                    href={coverUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '12px', color: 'var(--admin-primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <span>查看原图</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger admin-btn-sm"
                    onClick={() => setField('cover_image', '')}
                  >
                    移除封面
                  </button>
                </div>
              </div>
            ) : (
              <div key="empty"
                style={{
                  border: '2px dashed var(--admin-border)',
                  borderRadius: '8px',
                  padding: '24px',
                  textAlign: 'center',
                  marginBottom: '14px',
                  color: 'var(--admin-text-secondary)',
                }}
              >
                <ImageIcon size={28} style={{ margin: '0 auto 8px', color: 'var(--admin-text-muted)' }} />
                <p style={{ margin: 0, fontSize: '13px' }}>尚未设置封面图片</p>
              </div>
            )}
            </AdminMotionGroup>

            <div>
              <div className="admin-form-group"><label className="admin-label" htmlFor="project-cover-url">封面图片链接</label><input id="project-cover-url" className="admin-input" type="text" inputMode="url" placeholder="https://... 或 /assets/..." value={draft.cover_image} onChange={event => setField('cover_image', event.target.value)} /></div>
              <label className="admin-btn admin-btn-secondary admin-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                <span>{uploadingCover ? '上传中...' : '上传新封面图片'}</span>
                <input
                  type="file"
                  aria-label="上传项目封面"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleCoverUpload}
                  disabled={uploadingCover}
                  style={{ display: 'none' }}
                />
              </label>
              <div className="admin-label-desc" style={{ marginTop: '6px' }}>
                JPG / PNG / WebP，最大 5 MB
              </div>
            </div>
          </div>
        </div>

  );
}
