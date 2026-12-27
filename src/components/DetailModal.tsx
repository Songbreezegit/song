import { MotionDialog } from './MotionDialog';
import { DataState } from './DataState';
import { useEffect, useRef, useState, useMemo } from 'react';
import { X, ArrowUpRight, ArrowLeft, ArrowRight, Copy, Check, Info, WrapText } from 'lucide-react';
import { type Article, type Project, resolveProject, resolveArticle } from '../data/portfolioData';
import { useI18n } from '../i18n/useI18n';
import { safeExternalUrl } from '../lib/safeUrl';
import { getProjectRelease } from '../data/projectReleases';
import { useNoteSwap } from './notesMotion';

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

function CodeBlock({
  filename,
  languageLabel,
  snippet,
}: {
  filename?: string;
  languageLabel?: string;
  snippet: string;
}) {
  const { t } = useI18n();
  const [wrapped, setWrapped] = useState(false);
  const [feedback, setFeedback] = useState<{ copied: boolean } | null>(null);
  const copied = feedback?.copied === true;

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 1800);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(snippet);
      setFeedback({ copied: true });
    } catch {
      setFeedback({ copied: false });
    }
  }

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
            <span className="code-action-label">
              <span aria-hidden={wrapped}>{t('work.modal.wrapCode')}</span>
              <span aria-hidden={!wrapped}>{t('work.modal.unwrapCode')}</span>
            </span>
          </button>
          <button
            type="button"
            className="code-action-btn"
            onClick={copyCode}
          >
            <span className="code-action-label">
              <span aria-hidden={copied}><Copy size={13} />{t('common.actions.copy')}</span>
              <span aria-hidden={!copied}><Check size={13} />{t('common.actions.copied')}</span>
            </span>
          </button>
          <span className="sr-only" role="status">
            {feedback && t(copied ? 'common.actions.copied' : 'common.actions.copyFailed')}
          </span>
        </div>
      </div>
      <pre>
        <code>{snippet}</code>
      </pre>
    </div>
  );
}

export function DetailModal(props: DetailModalProps) {
  const open = Boolean(props.item || props.pending);
  // Back/forward changes the URL first. Keep the outgoing content, including
  // its scroll position, until the panel and backdrop have both retracted.
  const [last, setLast] = useState<DetailModalProps | null>(null);
  if (open && (!last || last.item !== props.item || last.loading !== props.loading || last.error !== props.error ||
    last.prevArticle !== props.prevArticle || last.nextArticle !== props.nextArticle)) {
    setLast(props);
  }
  const visible = open ? props : last;
  if (!visible) return null;
  return <DetailPanel {...visible} open={open} onExited={() => setLast(null)} />;
}

function DetailPanel({
  open,
  onExited,
  item,
  onClose,
  loading = false,
  error = null,
  onRetry,
  prevArticle = null,
  nextArticle = null,
  onNavigate,
}: DetailModalProps & { open: boolean; onExited: () => void }) {
  const { ref: bodyRef, swap } = useNoteSwap(open ? item?.slug ?? null : null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousSlugRef = useRef<string | undefined>(undefined);
  const { language, t } = useI18n();

  const itemSlug = item?.slug;
  useEffect(() => {
    if (!open) return;
    const switchedInPlace =
      previousSlugRef.current !== undefined &&
      itemSlug !== undefined &&
      previousSlugRef.current !== itemSlug;
    previousSlugRef.current = itemSlug;

    if (switchedInPlace) {
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [open, itemSlug]);

  const resolvedItem = useMemo(() => {
    if (!item) return null;
    if ('features' in item) return resolveProject(item, language);
    if ('content' in item) return resolveArticle(item, language);
    return item;
  }, [item, language]);

  const resolvedPrev = useMemo(() => prevArticle ? resolveArticle(prevArticle, language) : null, [prevArticle, language]);
  const resolvedNext = useMemo(() => nextArticle ? resolveArticle(nextArticle, language) : null, [nextArticle, language]);

  const article = resolvedItem && 'content' in resolvedItem ? resolvedItem : null;
  const project = resolvedItem && 'features' in resolvedItem ? resolvedItem : null;
  const release = getProjectRelease(project);
  const sourceUrl = project ? safeExternalUrl(project.githubUrl) : null;
  const websiteUrl = project ? safeExternalUrl(project.liveUrl) : null;
  const eyebrowText = (article
    ? [article.category, article.date, article.readTime]
    : [project?.categoryLabel, project?.year]).filter(Boolean).join(' / ');

  function turnPage(target: Article, direction: -1 | 1) {
    swap(target.slug, direction * 14, () => {
      if (bodyRef.current?.closest('dialog[open]:not([data-closing])')) onNavigate?.(target);
    });
  }

  return (
    <MotionDialog
      open={open}
      onDismiss={onClose}
      onExited={onExited}
      className={`detail-dialog ${article ? 'is-article' : 'is-project'}`}
      labelledBy="detail-title"
    >
      <div className="detail-shell">
        <header className="detail-header">
          <div className="detail-header-copy">
            {eyebrowText && <p className={`eyebrow ${article ? 'detail-desktop-meta' : ''}`}>{eyebrowText}</p>}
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
            onClick={onClose}
            aria-label={t('work.modal.closeAria')}
          >
            <X size={21} />
          </button>
        </header>
        {/* A new note gets a fresh scroll position and local code-block state. */}
        <div className="detail-body" ref={bodyRef} key={itemSlug}>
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
                      onClick={() => turnPage(prevArticle, -1)}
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
                      onClick={() => turnPage(nextArticle, 1)}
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
        </div>
      </div>
    </MotionDialog>
  );
}
