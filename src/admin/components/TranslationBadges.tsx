import { CONTENT_LANGUAGES, CONTENT_LANGUAGE_INFO, evaluateArticleLanguageCompleteness, evaluateProjectLanguageCompleteness } from '../../lib/contentI18n';
import type { ArticleRecord, ContentLanguage, ProjectRecord, TranslationCompletenessStatus } from '../../types/database';

const statusTitles: Record<TranslationCompletenessStatus, string> = {
  complete: '已完成',
  incomplete: '未完成',
  missing: '缺失',
};

function resolveBadgeStatus(
  lang: ContentLanguage,
  record: ProjectRecord | ArticleRecord,
  fallbackStatus: TranslationCompletenessStatus
): TranslationCompletenessStatus {
  const persisted = record.translation_meta?.[lang]?.status;
  if (persisted && persisted === fallbackStatus) return persisted;
  if (persisted === 'complete' && fallbackStatus !== 'complete') return fallbackStatus;
  return fallbackStatus;
}

export function TranslationBadges({
  kind,
  record,
}: {
  kind: 'project' | 'article';
  record: ProjectRecord | ArticleRecord;
}) {
  return (
    <div className="admin-lang-badge-row" aria-label="多语言完成度">
      {CONTENT_LANGUAGES.map(lang => {
        const comp = kind === 'project'
          ? evaluateProjectLanguageCompleteness(record as ProjectRecord, lang)
          : evaluateArticleLanguageCompleteness(record as ArticleRecord, lang);
        const status = resolveBadgeStatus(lang, record, comp.status);
        const label = CONTENT_LANGUAGE_INFO[lang].short;
        return (
          <span
            key={lang}
            className={`admin-lang-chip is-${status}`}
            title={`${CONTENT_LANGUAGE_INFO[lang].nativeLabel}：${statusTitles[status]}`}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}
