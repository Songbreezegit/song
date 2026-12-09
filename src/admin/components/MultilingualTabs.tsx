import { AlertTriangle, CheckCircle2, Clock, Eye, Languages } from 'lucide-react';
import { CONTENT_LANGUAGES, CONTENT_LANGUAGE_INFO, type LanguageTrustState } from '../../lib/contentI18n';
import type { ContentLanguage } from '../../types/database';

function formatMetaTime(value?: string | null): string {
  if (!value) return '尚未保存';
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return '尚未保存';
  return new Date(ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function MultilingualTabs({
  activeLang,
  onSelectLang,
  states,
  onOpenPreview,
  panelIdPrefix,
}: {
  activeLang: ContentLanguage;
  onSelectLang: (lang: ContentLanguage) => void;
  states: Record<ContentLanguage, LanguageTrustState>;
  onOpenPreview?: (lang: ContentLanguage) => void;
  panelIdPrefix: string;
}) {
  const activeState = states[activeLang];
  const info = CONTENT_LANGUAGE_INFO[activeLang];
  const missing = activeState.completeness.missingFields;

  return (
    <div className="admin-i18n-bar" aria-label="多语言内容切换">
      <div className="admin-i18n-bar-top">
        <div className="admin-i18n-tablist" role="tablist" aria-label="编辑语言">
          {CONTENT_LANGUAGES.map(lang => {
            const langInfo = CONTENT_LANGUAGE_INFO[lang];
            const state = states[lang];
            const selected = activeLang === lang;
            return (
              <button
                key={lang}
                id={`${panelIdPrefix}-tab-${lang}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`${panelIdPrefix}-panel-${lang}`}
                className={`admin-i18n-tab${selected ? ' is-active' : ''}`}
                data-status={state.displayStatus}
                onClick={() => onSelectLang(lang)}
              >
                <span className="admin-i18n-tab-name">{langInfo.nativeLabel}</span>
                {lang === 'zh' && <span className="admin-i18n-required-pill">主内容</span>}
                <span className={`admin-i18n-status-pill is-${state.displayStatus}`}>
                  {state.displayStatus === 'complete' ? '已完成'
                    : state.displayStatus === 'unsaved' ? '未保存'
                      : state.displayStatus === 'incomplete' ? `${state.completeness.filledCount}/${state.completeness.totalCount}`
                        : '缺失'}
                </span>
              </button>
            );
          })}
        </div>

        {onOpenPreview && (
          <button
            type="button"
            className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={() => onOpenPreview(activeLang)}
          >
            <Eye size={14} />
            <span>预览当前语言 ({info.short})</span>
          </button>
        )}
      </div>

      <div className="admin-i18n-banner" data-status={activeState.displayStatus}>
        <div className="admin-i18n-banner-main">
          {activeState.displayStatus === 'complete' ? (
            <CheckCircle2 size={16} aria-hidden="true" />
          ) : activeState.displayStatus === 'unsaved' || activeState.isStale ? (
            <AlertTriangle size={16} aria-hidden="true" />
          ) : (
            <Languages size={16} aria-hidden="true" />
          )}
          <div>
            <strong>
              {info.label} · {activeState.statusLabel}
            </strong>
            <p>
              {activeState.displayStatus === 'unsaved'
                ? '当前语言有未保存改动；保存并校验通过前不会标记为已完成。'
                : activeLang === 'zh' && missing.length > 0
                  ? `中文基础内容待补充：${missing.join('、')}（标题与 Slug 保存时必填）。`
                  : activeLang !== 'zh' && activeState.completeness.status === 'missing'
                    ? `尚未填写 ${info.nativeLabel} 翻译。前后台可正常保存草稿或发布，访客端将自动回退展示${activeLang === 'ja' ? '英文或中文' : '中文'}。`
                    : activeLang !== 'zh' && missing.length > 0
                      ? `已填写 ${activeState.completeness.filledCount}/${activeState.completeness.totalCount} 项；缺失：${missing.join('、')}（可先暂存草稿，缺省字段将按回退链展示）。`
                      : activeState.isStale
                        ? '中文基础内容有更新，建议复核当前语言翻译是否同步。'
                        : '当前语言内容完整且已保存验证。'}
            </p>
          </div>
        </div>
        <span className="admin-i18n-timestamp">
          <Clock size={12} aria-hidden="true" />
          <span>最近保存：{formatMetaTime(activeState.persistedMeta?.updated_at)}</span>
        </span>
      </div>
    </div>
  );
}
