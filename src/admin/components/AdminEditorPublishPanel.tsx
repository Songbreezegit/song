import { CheckCircle2, Circle, Save } from 'lucide-react';
import type { ContentStatus } from '../../types/database';

export function AdminEditorPublishPanel({ prefix, formId, status, sortOrder, onStatusChange, onSortOrderChange, checks, saving, disabled }: {
  prefix: string;
  formId: string;
  status: ContentStatus;
  sortOrder: number;
  onStatusChange: (status: ContentStatus) => void;
  onSortOrderChange: (value: number) => void;
  checks: { label: string; complete: boolean }[];
  saving: boolean;
  disabled: boolean;
}) {
  return <section className="admin-card admin-editor-publish-panel admin-editor-section" id={`${prefix}-publishing`}>
    <div className="admin-card-header"><h3 className="admin-card-title">发布与排序</h3></div>
    <div className="admin-form-group"><label className="admin-label" htmlFor={`${prefix}-status`}>发布状态</label>
      <select id={`${prefix}-status`} className="admin-select" value={status} onChange={event => onStatusChange(event.target.value as ContentStatus)}>
        <option value="draft">草稿 · 仅后台可见</option><option value="published">已发布 · 网站可见</option><option value="archived">已归档 · 网站隐藏</option>
      </select>
    </div>
    <div className="admin-form-group"><label className="admin-label" htmlFor="sort-order">显示顺序（升序）</label>
      <input id="sort-order" className="admin-input" type="number" step="1" value={sortOrder} onChange={event => onSortOrderChange(event.target.valueAsNumber)} />
    </div>
    <details className="admin-editor-checks">
      <summary>内容检查（{checks.filter(check => check.complete).length}/{checks.length}）</summary>
      <ul className="admin-editor-checklist" aria-label="内容完善提示">{checks.map(check => <li key={check.label} data-complete={check.complete}>{check.complete ? <CheckCircle2 size={15} /> : <Circle size={15} />}<span>{check.label}</span></li>)}</ul>
    </details>
    <button type="submit" form={formId} className="admin-btn admin-btn-primary" disabled={disabled}><Save size={15} />{saving ? '正在保存…' : '保存当前状态'}</button>
  </section>;
}
