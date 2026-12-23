import { useState, useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { DataState, type DataStateProps } from '../DataState';
import { type Article, resolveArticle } from '../../data/portfolioData';
import { SketchIllustration } from '../SketchIllustration';
import { SceneFxOverlay } from '../SceneFxOverlay';
import { StudioOrb } from '../PublicVectors';
import { NoteCard } from '../NoteCard';
import { ScrollReveal } from '../ScrollReveal';
import { useI18n } from '../../i18n/useI18n';

export function NotesSection({
  onSelectArticle,
  articles,
  loading,
  error,
  onRetry,
}: {
  onSelectArticle: (a: Article) => void;
  articles: Article[];
} & Omit<DataStateProps, 'empty'>) {
  const [expanded, setExpanded] = useState(false);
  const { language, t } = useI18n();

  const allLabel = t('notes.allCategory');
  const [filter, setFilter] = useState('ALL');

  function selectFilter(button: HTMLButtonElement, next: string) {
    if (filter === next) return;
    const previous = button.parentElement?.querySelector('[aria-pressed="true"]');
    if (previous && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = previous.getBoundingClientRect();
      const to = button.getBoundingClientRect();
      const sameRow = Math.abs(to.top - from.top) < 2;
      const offset = from.left - to.left + (from.width - to.width) / 2;
      button.style.setProperty('--filter-from', sameRow
        ? `translateX(${offset}px) scaleX(${from.width / to.width})`
        : 'translateY(5px) scale(.9)');
    }
    setFilter(next);
  }

  const resolvedArticles = useMemo(() => {
    return articles.map((a) => resolveArticle(a, language));
  }, [articles, language]);

  const dataList = loading || error ? [] : resolvedArticles;
  const rawCategories = [...new Set(dataList.map((a) => a.category))];
  const categories = [allLabel, ...rawCategories];

  const featuredArticle = dataList[0];
  const stackArticles = dataList.slice(1, 4);
  const archive = dataList
    .slice(4)
    .filter((a) => filter === 'ALL' || filter === allLabel || a.category === filter);

  return (
    <section id="notes" className="section notes-section">
      <div className="container">
        <ScrollReveal className="studio-section-bar is-reverse notes-heading">
          <div className="notes-illustration studio-sketch-open">
            <SketchIllustration
              name="notes-studio"
              alt={t('notes.illustrationAlt')}
              overlay={(geometry) => (
                <SceneFxOverlay
                  scene="notes-studio"
                  geometry={geometry}
                  label={t('notes.interactLabel')}
                />
              )}
            />
          </div>
          <div className="studio-section-copy">
            <div className="studio-section-eyebrow">
              <StudioOrb tone="rose" size={20} />
              <p className="eyebrow">{t('notes.eyebrow')}</p>
            </div>
            <h2>
              {t('notes.titleMain')}
              <br />
              {t('notes.titleSub1')}
              <span className="sage-text">{t('notes.titleSub2')}</span>
            </h2>
            <p className="section-intro">{t('notes.intro')}</p>
          </div>
        </ScrollReveal>

        <DataState
          loading={loading}
          error={error}
          empty={!articles.length}
          onRetry={onRetry}
          emptyMessage={t('notes.emptyMessage')}
        />

        <div className="notes-grid">
          {featuredArticle && (
            <ScrollReveal className="notes-featured-slot">
              <NoteCard article={featuredArticle} onSelect={onSelectArticle} featured />
            </ScrollReveal>
          )}
          <div className="note-stack">
            {stackArticles.map((a, i) => (
              <ScrollReveal key={a.id} delayMs={i * 55}>
                <NoteCard article={a} onSelect={onSelectArticle} />
              </ScrollReveal>
            ))}
          </div>
        </div>

        <div className="notes-bottom">
          {dataList.length > 4 && (
            <button
              className="studio-pill-btn text-link"
              aria-expanded={expanded}
              aria-controls="notes-archive"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? t('notes.collapse') : t('notes.browseAll', { count: dataList.length })}
              <ArrowRight size={17} />
            </button>
          )}
        </div>

        <div id="notes-archive" hidden={!expanded || dataList.length <= 4} inert={!expanded}>
          <div className="note-filters" aria-label={t('notes.filterAria')}>
            {categories.map((c) => {
              const isAll = c === allLabel;
              const isSelected = isAll ? filter === 'ALL' || filter === allLabel : filter === c;
              return (
                <button
                  key={c}
                  aria-pressed={isSelected}
                  onClick={event => selectFilter(event.currentTarget, isAll ? 'ALL' : c)}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <div className="note-archive-list" key={filter}>
            {archive.length ? (
              archive.map((a) => <NoteCard key={a.id} article={a} onSelect={onSelectArticle} />)
            ) : (
              <p className="empty-notes">{t('notes.emptyCategory')}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
