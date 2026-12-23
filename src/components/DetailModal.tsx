import { DataState } from './DataState';
import { useEffect, useRef, useState, useMemo } from 'react';
import { X, ArrowUpRight, ArrowLeft, ArrowRight, Copy, Check, Info, WrapText } from 'lucide-react';
import { type Article, type Project, resolveProject, resolveArticle } from '../data/portfolioData';
import { useI18n } from '../i18n/useI18n';
import { safeExternalUrl } from '../lib/safeUrl';
import { getProjectRelease } from '../data/projectReleases';

interface DetailModalProps {
  item: Article | Project | null;
  onClose: () => void;
  pending?: boolean;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  prevArticle?: Article | null;
  nextArticle?: Article | null;
  onNavigate?: (item: Article) => void;
}

type CopyState = {
  status: 'idle' | 'copied' | 'error';
  snippet: string;
  ownerSlug: string | undefined;
};

function CodeBlock({
  filename,
  languageLabel,
  snippet,
  copyState,
  onCopy,
}: {
  filename?: string;
  languageLabel?: string;
  snippet: string;
  copyState: CopyState;
  onCopy: (snippet: string) => void;
}) {
  const { t } = useI18n();
  const [wrapped, setWrapped] = useState(false);
  const isCopied = copyState.status === 'copied' && copyState.snippet === snippet;

  return (
    <div className={`code-block ${wrapped ? 'is-wrapped' : ''}`}>
      <div className="code-block-bar">
        <span>{filename || languageLabel}</span>
        <div className="code-block-actions">
          <button
            type="button"
            className="code-action-btn"
            aria-pressed={wrapped}
            onClick={() => setWrapped(w => !w)}
          >
            <WrapText size={13} />
            <span>{wrapped ? t('work.modal.unwrapCode') : t('work.modal.wrapCode')}</span>
          </button>
          <button
            type="button"
            className="code-action-btn"
            onClick={() => onCopy(snippet)}
          >
            {isCopied ? <Check size={13} /> : <Copy size={13} />}
            <span>{isCopied ? t('common.actions.copied') : t('common.actions.copy')}</span>
          </button>
        </div>
      </div>
      <pre>
        <code>{snippet}</code>
      </pre>
    </div>
  );
}

export function DetailModal({
  item,
  onClose,
  pending = false,
  loading = false,
  error = null,
  onRetry,
  prevArticle = null,
  nextArticle = null,
  onNavigate,
}: DetailModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousSlugRef = useRef<string | undefined>(undefined);
  const [copyState, setCopyState] = useState<CopyState>({ status: 'idle', snippet: '', ownerSlug: undefined });
  const { language, t } = useI18n();

  const open = Boolean(item || pending);
  useEffect(() => {
    if (!open) return;
    const el = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    el?.showModal();
    if (el && previous?.matches('.project-link, .note-row button, .note-featured button')) {
      const trigger = previous.getBoundingClientRect();
      const x = trigger.left + trigger.width / 2 - el.offsetLeft;
      const y = trigger.top + trigger.height / 2 - el.offsetTop;
      el.style.transformOrigin = `${Math.min(el.offsetWidth, Math.max(0, x))}px ${Math.min(el.offsetHeight, Math.max(0, y))}px`;
    }
    document.body.style.overflow = 'hidden';
    return () => {
      el?.close();
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, [open]);

  const itemSlug = item?.slug;
  useEffect(() => {
    if (!open) {
      previousSlugRef.current = undefined;
      return;
    }
    const switchedInPlace =
      previousSlugRef.current !== undefined &&
      itemSlug !== undefined &&
      previousSlugRef.current !== itemSlug;
    previousSlugRef.current = itemSlug;

    if (dialog.current) dialog.current.scrollTop = 0;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    if (switchedInPlace) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [open, itemSlug]);

  const activeCopyState: CopyState =
    copyState.ownerSlug === itemSlug ? copyState : { status: 'idle', snippet: '', ownerSlug: itemSlug };

  const resolvedItem = useMemo(() => {
    if (!item) return null;
    if ('features' in item) return resolveProject(item, language);
    if ('content' in item) return resolveArticle(item, language);
    return item;
  }, [item, language]);

  const resolvedPrev = useMemo(() => prevArticle ? resolveArticle(prevArticle, language) : null, [prevArticle, language]);
  const resolvedNext = useMemo(() => nextArticle ? resolveArticle(nextArticle, language) : null, [nextArticle, language]);

  if (!open) return null;

  const article = resolvedItem && 'content' in resolvedItem ? resolvedItem : null;
  const project = resolvedItem && 'features' in resolvedItem ? resolvedItem : null;
  const release = getProjectRelease(project);
  const sourceUrl = project ? safeExternalUrl(project.githubUrl) : null;
  const websiteUrl = project ? safeExternalUrl(project.liveUrl) : null;
  const eyebrowText = article
    ? `${article.category} / ${article.date} / ${article.readTime}`
    : `${project?.categoryLabel} / ${project?.year}`;

  async function dismiss() {
    const el = dialog.current;
    if (!el || el.dataset.closing) return;
    el.dataset.closing = 'true';
    const exit = el.getAnimations().find(animation =>
      animation instanceof CSSAnimation && animation.animationName === 'isle-dismiss');
    // Reduced motion skips the animation. Browser navigation can also close the dialog mid-flight.
    if (exit) await exit.finished.catch(() => {});
    if (el.open) onClose();
  }

  const copyCode = async (snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyState({ status: 'copied', snippet, ownerSlug: itemSlug });
    } catch {
      setCopyState({ status: 'error', snippet, ownerSlug: itemSlug });
    }
  };

  return (
    <dialog
      ref={dialog}
      className={`detail-dialog ${article ? 'is-article' : 'is-project'}`}
      aria-labelledby="detail-title"
      onCancel={(e) => {
        e.preventDefault();
        void dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) void dismiss();
      }}
    >
      <div className="detail-shell">
        <header className="detail-header">
          <div className="detail-header-copy">
            <p className={`eyebrow ${article ? 'detail-desktop-meta' : ''}`}>{eyebrowText}</p>
            <h2 id="detail-title" ref={titleRef} tabIndex={-1} className="detail-header-title">
              {resolvedItem?.title || t('work.modal.titleFallback')}
            </h2>
            {resolvedItem?.subtitle && (
              <p className={`detail-header-subtitle ${article ? 'detail-desktop-meta' : ''}`}>
                {resolvedItem.subtitle}
              </p>
            )}
          </div>
          <button
            autoFocus
            className="icon-button detail-close-btn"
            onClick={dismiss}
            aria-label={t('work.modal.closeAria')}
          >
            <X size={21} />
          </button>
        </header>
        <div className="detail-body" ref={bodyRef}>
          {!resolvedItem && (
            <DataState
              loading={loading}
              error={error}
              empty
              emptyMessage={t('work.modal.emptyDetail')}
              onRetry={onRetry}
            />
          )}
          {article && (
            <>
              <div className="detail-mobile-intro">
                <p className="eyebrow">{eyebrowText}</p>
                <p className="detail-mobile-title" aria-hidden="true">{article.title}</p>
                {article.subtitle && <p className="detail-mobile-subtitle">{article.subtitle}</p>}
              </div>
              {article.isFallback && (
                <div className="article-fallback-banner" role="status">
                  <Info size={16} />
                  <span>{t('notes.fallbackNotice')}</span>
                </div>
              )}
              <p className="detail-lead">{article.content.lead}</p>
              {article.content.sections.map((s, i) => (
                <section key={i}>
                  {s.heading && <h3>{s.heading}</h3>}
                  {s.body.map((p, j) => (
                    <p key={j}>{p}</p>
                  ))}
                  {s.quote && <blockquote>{s.quote}</blockquote>}
                  {s.code && (
                    <CodeBlock
                      filename={s.code.filename}
                      languageLabel={s.code.language}
                      snippet={s.code.snippet}
                      copyState={activeCopyState}
                      onCopy={copyCode}
                    />
                  )}
                  {s.table && (
                    <div className="detail-table">
                      <table>
                        <thead>
                          <tr>
                            {s.table.headers.map((h, c) => (
                              <th key={c}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {s.table.rows.map((row, r) => (
                            <tr key={r}>
                              {row.map((cell, c) => (
                                <td key={c}>{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {s.callout && <aside>{s.callout.text}</aside>}
                </section>
              ))}
              <p className="detail-tags">{article.tags.map((tag) => `#${tag}`).join('  ')}</p>
              {(prevArticle || nextArticle) && onNavigate && (
                <nav className="detail-pager" aria-label={t('notes.eyebrow')}>
                  {prevArticle && resolvedPrev ? (
                    <button
                      type="button"
                      className="detail-pager-btn is-prev"
                      onClick={() => onNavigate(prevArticle)}
                    >
                      <span className="detail-pager-label">
                        <ArrowLeft size={14} />
                        {t('work.modal.prevNote')}
                      </span>
                      <strong>{resolvedPrev.title}</strong>
                    </button>
                  ) : <span />}
                  {nextArticle && resolvedNext ? (
                    <button
                      type="button"
                      className="detail-pager-btn is-next"
                      onClick={() => onNavigate(nextArticle)}
                    >
                      <span className="detail-pager-label">
                        {t('work.modal.nextNote')}
                        <ArrowRight size={14} />
                      </span>
                      <strong>{resolvedNext.title}</strong>
                    </button>
                  ) : <span />}
                </nav>
              )}
            </>
          )}
          {project && (
            <>
              {(release || websiteUrl || sourceUrl) && (
                <div className="detail-actions">
                  <div className="cta-row">
                    {release && (
                      <a className="cta" href={release.downloadUrl} target="_blank" rel="noreferrer">
                        {t('work.modal.downloadAndroid')}
                        <ArrowUpRight size={17} />
                      </a>
                    )}
                    {websiteUrl && (
                      <a className="cta cta-secondary" href={websiteUrl} target="_blank" rel="noreferrer">
                        {t('work.modal.projectWebsite')}
                        <ArrowUpRight size={17} />
                      </a>
                    )}
                    {sourceUrl && (
                      <a className={release || websiteUrl ? 'cta cta-secondary' : 'cta'} href={sourceUrl} target="_blank" rel="noreferrer">
                        {t('work.modal.viewSource')}
                        <ArrowUpRight size={17} />
                      </a>
                    )}
                  </div>
                </div>
              )}
              <p className="detail-lead">{project.overview}</p>
              <section>
                <h3>{t('work.modal.overview')}</h3>
                <ul>
                  {project.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h3>{t('work.modal.techStack')}</h3>
                <p>{project.techStack.join(' / ')}</p>
              </section>
              <section>
                <h3>{t('work.modal.devNotes')}</h3>
                <p>{project.developmentNotes}</p>
                {project.challengesSolutions?.map((c) => (
                  <div key={c.challenge}>
                    <h4>{c.challenge}</h4>
                    <p>{c.solution}</p>
                  </div>
                ))}
              </section>
            </>
          )}
          <span className="sr-only" role="status">
            {activeCopyState.status === 'error'
              ? t('common.actions.copyFailed')
              : activeCopyState.status === 'copied'
                ? t('common.actions.copied')
                : ''}
          </span>
        </div>
      </div>
    </dialog>
  );
}
