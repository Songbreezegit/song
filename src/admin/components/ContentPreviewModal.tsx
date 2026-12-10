import { useEffect, useRef } from 'react';
import { ArrowUpRight, CheckCircle2, Info, X } from 'lucide-react';
import { I18nProvider } from '../../i18n/I18nProvider';
import {
  getArticleFallbackNoticeKey,
  resolveArticle,
  resolveProject,
  type Project,
  type ResolvedArticle,
} from '../../data/portfolioData';
import { ProjectCard } from '../../components/ProjectCard';
import { NoteCard } from '../../components/NoteCard';
import { getProjectRelease } from '../../data/projectReleases';
import { safeExternalUrl } from '../../lib/safeUrl';
import { translateKey } from '../../i18n/utils';
import {
  CONTENT_LANGUAGES,
  CONTENT_LANGUAGE_INFO,
  articleDraftToUiModel,
  projectDraftToUiModel,
  type ArticleDraftShape,
  type LanguageTrustState,
  type ProjectDraftShape,
} from '../../lib/contentI18n';
import type { ContentLanguage } from '../../types/database';

type PreviewPayload =
  | { kind: 'project'; draft: ProjectDraftShape }
  | { kind: 'article'; draft: ArticleDraftShape };

export function ContentPreviewModal({
  open,
  onClose,
  language,
  onLanguageChange,
  payload,
  languageStates,
}: {
  open: boolean;
  onClose: () => void;
  language: ContentLanguage;
  onLanguageChange: (lang: ContentLanguage) => void;
  payload: PreviewPayload;
  languageStates?: Record<ContentLanguage, LanguageTrustState>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!open || !el) return;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
    };
  }, [open]);

  if (!open) return null;

  const langState = languageStates?.[language];
  const resolvedProject: Project | null = payload.kind === 'project'
    ? resolveProject(projectDraftToUiModel(payload.draft), language)
    : null;
  const resolvedArticle: ResolvedArticle | null = payload.kind === 'article'
    ? resolveArticle(articleDraftToUiModel(payload.draft), language)
    : null;
  const articleNoticeKey = resolvedArticle ? getArticleFallbackNoticeKey(resolvedArticle) : null;

  const release = getProjectRelease(resolvedProject);
  const sourceUrl = resolvedProject ? safeExternalUrl(resolvedProject.githubUrl) : null;
  const websiteUrl = resolvedProject ? safeExternalUrl(resolvedProject.liveUrl) : null;

  return (
    <dialog
      ref={dialogRef}
      className="admin-preview-dialog"
      aria-labelledby="admin-preview-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="admin-preview-shell">
        <header className="admin-preview-header">
          <div>
            <span className="admin-page-eyebrow">多语言草稿与发布效果预览</span>
            <h2 id="admin-preview-title">
              {resolvedProject ? resolvedProject.title || '未命名项目' : resolvedArticle?.title || '未命名文章'}
            </h2>
          </div>
          <div className="admin-preview-controls">
            <div className="admin-preview-lang-group" role="group" aria-label="切换预览语言">
              {CONTENT_LANGUAGES.map(lang => (
                <button
                  key={lang}
                  type="button"
                  className={`admin-btn admin-btn-sm ${language === lang ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  aria-pressed={language === lang}
                  onClick={() => onLanguageChange(lang)}
                >
                  {CONTENT_LANGUAGE_INFO[lang].nativeLabel}
                </button>
              ))}
            </div>
            <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={onClose} aria-label="关闭预览">
              <X size={15} />
              <span>关闭</span>
            </button>
          </div>
        </header>

        {langState && (
          <div className="admin-preview-status-strip">
            <span className={`admin-i18n-status-pill is-${langState.displayStatus}`}>
              {CONTENT_LANGUAGE_INFO[language].nativeLabel}：{langState.statusLabel}
            </span>
            {langState.completeness.missingFields.length > 0 && (
              <span>缺失字段（已按回退链补全预览）：{langState.completeness.missingFields.join('、')}</span>
            )}
          </div>
        )}

        <div className="admin-preview-body">
          <I18nProvider language={language}>
            <div className="admin-preview-card-pane">
              <h3 className="admin-preview-pane-title">列表卡片效果</h3>
              {resolvedProject && (
                <div className="admin-preview-card-frame">
                  <ProjectCard project={resolvedProject} onSelect={() => {}} />
                </div>
              )}
              {resolvedArticle && (
                <div className="admin-preview-card-frame">
                  <NoteCard article={resolvedArticle} onSelect={() => {}} featured />
                </div>
              )}
            </div>

            <div className="admin-preview-detail-pane">
              <h3 className="admin-preview-pane-title">详情弹窗效果</h3>
              <div className="admin-preview-detail-card">
                {resolvedProject && (
                  <>
                    <div className="admin-preview-detail-head">
                      <p className="admin-preview-eyebrow">
                        {resolvedProject.categoryLabel} / {resolvedProject.year}
                      </p>
                      <h4>{resolvedProject.title || '—'}</h4>
                      <p className="admin-preview-subtitle">{resolvedProject.subtitle || '—'}</p>
                    </div>
                    {(release || websiteUrl || sourceUrl) && (
                      <div className="admin-preview-link-row">
                        {release && (
                          <span className="admin-btn admin-btn-primary admin-btn-sm">
                            {translateKey('work.modal.downloadAndroid', language)} <ArrowUpRight size={13} />
                          </span>
                        )}
                        {websiteUrl && (
                          <a className="admin-btn admin-btn-secondary admin-btn-sm" href={websiteUrl} target="_blank" rel="noreferrer">
                            {translateKey('work.modal.projectWebsite', language)} <ArrowUpRight size={13} />
                          </a>
                        )}
                        {sourceUrl && (
                          <a className="admin-btn admin-btn-secondary admin-btn-sm" href={sourceUrl} target="_blank" rel="noreferrer">
                            {translateKey('work.modal.viewSource', language)} <ArrowUpRight size={13} />
                          </a>
                        )}
                      </div>
                    )}
                    <p className="admin-preview-lead">{resolvedProject.overview || resolvedProject.description || '暂无概览'}</p>
                    {resolvedProject.features.length > 0 && (
                      <div className="admin-preview-block">
                        <h5>{translateKey('work.modal.overview', language)}</h5>
                        <ul>
                          {resolvedProject.features.map((item, idx) => (
                            <li key={idx}><CheckCircle2 size={13} aria-hidden="true" /><span>{item}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {resolvedProject.techStack.length > 0 && (
                      <div className="admin-preview-block">
                        <h5>{translateKey('work.modal.techStack', language)}</h5>
                        <p>{resolvedProject.techStack.join(' / ')}</p>
                      </div>
                    )}
                    {(resolvedProject.developmentNotes || resolvedProject.challengesSolutions?.length) && (
                      <div className="admin-preview-block">
                        <h5>{translateKey('work.modal.devNotes', language)}</h5>
                        {resolvedProject.developmentNotes && <p>{resolvedProject.developmentNotes}</p>}
                        {resolvedProject.challengesSolutions?.map((item, idx) => (
                          <div key={idx} className="admin-preview-challenge">
                            <strong>{item.challenge}</strong>
                            <p>{item.solution}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {resolvedArticle && (
                  <>
                    <div className="admin-preview-detail-head">
                      <p className="admin-preview-eyebrow">
                        {resolvedArticle.category} / {resolvedArticle.date} / {resolvedArticle.readTime}
                      </p>
                      <h4>{resolvedArticle.title || '—'}</h4>
                      <p className="admin-preview-subtitle">{resolvedArticle.subtitle || '—'}</p>
                    </div>
                    {articleNoticeKey && (
                      <div className="admin-alert admin-alert-info">
                        <Info size={16} />
                        <span>{translateKey(articleNoticeKey, language)}</span>
                      </div>
                    )}
                    <p className="admin-preview-lead">{resolvedArticle.content.lead || '暂无导语'}</p>
                    {resolvedArticle.content.sections.map((section, idx) => (
                      <section key={idx} className="admin-preview-block">
                        {section.heading && <h5>{section.heading}</h5>}
                        {section.body.map((paragraph, pIdx) => <p key={pIdx}>{paragraph}</p>)}
                        {section.quote && <blockquote className="admin-preview-quote">{section.quote}</blockquote>}
                        {section.code && (
                          <pre className="admin-preview-code">
                            <code>{section.code.snippet}</code>
                          </pre>
                        )}
                        {section.table && (
                          <div className="admin-table-container">
                            <table className="admin-table">
                              <thead>
                                <tr>{section.table.headers.map((header, hIdx) => <th key={hIdx}>{header}</th>)}</tr>
                              </thead>
                              <tbody>
                                {section.table.rows.map((row, rIdx) => (
                                  <tr key={rIdx}>{row.map((cell, cIdx) => <td key={cIdx}>{cell}</td>)}</tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {section.callout && (
                          <aside className="admin-preview-callout">[{section.callout.type}] {section.callout.text}</aside>
                        )}
                      </section>
                    ))}
                    {resolvedArticle.tags.length > 0 && (
                      <p className="admin-preview-tags">{resolvedArticle.tags.map(tag => `#${tag}`).join('  ')}</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </I18nProvider>
        </div>
      </div>
    </dialog>
  );
}
