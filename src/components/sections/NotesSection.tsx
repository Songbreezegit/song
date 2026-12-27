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
import { useArchivePresence } from '../../hooks/useArchivePresence';
import { useNoteSwap } from '../notesMotion';
import './NotesSection.css';

const previewCount = 4;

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
  const { language, t } = useI18n();
  const count = loading || error ? 0 : articles.length;
  const { archiveRef, expanded, mounted, toggle } = useArchivePresence(count > previewCount);
  const preview = useMemo(() => articles.slice(0, previewCount).map(a => resolveArticle(a, language)), [articles, language]);
  const [featuredArticle, ...stackArticles] = count ? preview : [];
  const archive = useMemo(() => mounted
    ? articles.slice(previewCount).map(a => resolveArticle(a, language))
    : [], [mounted, articles, language]);

  const allLabel = t('notes.allCategory');
  const categories = useMemo(() => [null, ...new Set(archive.map(a => a.category))], [archive]);
  // Update the selected chip immediately, then change rows once the old set fades.
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const active = categories.includes(selected) ? selected : null;
  const current = categories.includes(filter) ? filter : null;
  const { ref: listRef, swap } = useNoteSwap(current);
  const rows = current === null ? archive : archive.filter(a => a.category === current);

  function selectFilter(button: HTMLButtonElement, next: string | null) {
    if (active === next) return;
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
    setSelected(next);
    const direction = categories.indexOf(next) > categories.indexOf(active) ? 1 : -1;
    swap(next, direction * 8, () => setFilter(next));
  }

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

        {featuredArticle && (
          <div className="notes-grid">
            <ScrollReveal className="notes-featured-slot">
              <NoteCard article={featuredArticle} onSelect={onSelectArticle} featured />
            </ScrollReveal>
            {stackArticles.length > 0 && (
              <div className="note-stack">
                {stackArticles.map((a, i) => (
                  <ScrollReveal key={a.id} delayMs={i * 55}>
                    <NoteCard article={a} onSelect={onSelectArticle} />
                  </ScrollReveal>
                ))}
              </div>
            )}
          </div>
        )}

        {count > previewCount && (
          <div className="notes-bottom">
            <button
              className="studio-pill-btn text-link"
              aria-expanded={expanded}
              aria-controls="notes-archive"
              onClick={() => {
                if (!expanded) setFilter(selected);
                toggle();
              }}
            >
              {expanded ? t('notes.collapse') : t('notes.browseAll', { count })}
              <ArrowRight size={17} />
            </button>
          </div>
        )}

        <div id="notes-archive" ref={archiveRef} hidden={!expanded} inert={!expanded}>
          {mounted && <>
            {categories.length > 2 && (
              <div className="note-filters" role="group" aria-label={t('notes.filterAria')}>
                {categories.map(category => (
                  <button
                    key={category === null ? 'all' : `category-${category}`}
                    aria-pressed={category === active}
                    aria-controls="note-results"
                    onClick={event => selectFilter(event.currentTarget, category)}
                  >
                    {category ?? allLabel}
                  </button>
                ))}
              </div>
            )}
            <div ref={listRef} id="note-results" className="note-archive-list" aria-busy={active !== current}>
              {rows.map(a => <NoteCard key={a.id} article={a} onSelect={onSelectArticle} />)}
            </div>
          </>}
        </div>
      </div>
    </section>
  );
}
