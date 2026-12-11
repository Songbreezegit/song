import { AlertCircle, CheckCircle2, Circle, Eye, Save } from 'lucide-react';
import { CONTENT_LANGUAGES, CONTENT_LANGUAGE_INFO, type LanguageTrustState } from '../../lib/contentI18n';
import type { PublishCheckItem } from '../../lib/contentPublishCheck';
import type { ContentLanguage, ContentStatus } from '../../types/database';

export function AdminEditorPublishPanel({
  prefix,
  formId,
  status,
  sortOrder,
  onStatusChange,
  onSortOrderChange,
  checks,
  languageStates,
  onOpenPreview,
  saving,
  disabled,
}: {
  prefix: string;
  formId: string;
  status: ContentStatus;
  sortOrder: number;
  onStatusChange: (status: ContentStatus) => void;
  onSortOrderChange: (value: number) => void;
  checks: { label: string; complete: boolean; detail?: string; severity?: PublishCheckItem['severity'] }[];
  languageStates?: Record<ContentLanguage, LanguageTrustState>;
  onOpenPreview?: () => void;
  saving: boolean;
  disabled: boolean;
}) {
  return (
    <section className="admin-card admin-editor-publish-panel admin-editor-section" id={`${prefix}-publishing`}>
      <div className="admin-card-header">
        <h3 className="admin-card-title">发布与检查</h3>
      </div>

      <div className="admin-form-group">
        <label className="admin-label" htmlFor={`${prefix}-status`}>发布状态</label>
        <select
          id={`${prefix}-status`}
          className="admin-select"
          value={status}
          onChange={event => onStatusChange(event.target.value as ContentStatus)}
        >
          <option value="draft">草稿 · 仅后台可见</option>
          <option value="published">已发布 · 网站可见</option>
          <option value="archived">已归档 · 网站隐藏</option>
        </select>
      </div>

      <div className="admin-form-group">
        <label className="admin-label" htmlFor="sort-order">显示顺序 (Sort Order)</label>
        <input
          id="sort-order"
          className="admin-input"
          type="number"
          step="1"
          value={sortOrder}
          onChange={event => onSortOrderChange(event.target.valueAsNumber)}
        />
        <p className="admin-label-desc">数字越小，列表中的位置越靠前。</p>
      </div>

      {languageStates && (
        <div className="admin-publish-lang-matrix" aria-label="多语言翻译状态">
          <span className="admin-label">多语言状态</span>
          <ul>
            {CONTENT_LANGUAGES.map(lang => {
              const state = languageStates[lang];
              return (
                <li key={lang} data-status={state.displayStatus}>
                  <span>{CONTENT_LANGUAGE_INFO[lang].nativeLabel}</span>
                  <span className={`admin-i18n-status-pill is-${state.displayStatus}`}>{state.statusLabel}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ul className="admin-editor-checklist" aria-label="发布前检查">
        {checks.map(check => (
          <li key={check.label} data-complete={check.complete}>
            {check.complete
              ? <CheckCircle2 size={15} />
              : check.severity === 'required'
                ? <AlertCircle size={15} />
                : <Circle size={15} />}
            <div>
              <span>{check.label}</span>
              {check.detail && <small className="admin-check-detail">{check.detail}</small>}
            </div>
          </li>
        ))}
      </ul>

      <p className="admin-editor-note">
        中文标题与 Slug 为必填项；英文与日文可先存为未完成草稿，仅在保存并校验通过后标记为已完成。
      </p>

      {onOpenPreview && (
        <button type="button" className="admin-btn admin-btn-secondary" onClick={onOpenPreview}>
          <Eye size={15} />
          <span>预览多语言效果</span>
        </button>
      )}
      <button type="submit" form={formId} className="admin-btn admin-btn-primary" disabled={disabled}>
        <Save size={15} />
        {saving ? '正在保存…' : '保存当前状态'}
      </button>
    </section>
  );
}
