import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NoteEmblem } from './PublicVectors';
import type { Article } from '../data/portfolioData';
import { useI18n } from '../i18n/useI18n';

export const NoteCard = memo(function NoteCard({
  article,
  onSelect,
  featured = false,
}: {
  article: Article;
  onSelect: (a: Article) => void;
  featured?: boolean;
}) {
  const { t } = useI18n();

  return (
    <article className={featured ? 'note-featured' : 'note-row'}>
      <button
        aria-haspopup="dialog"
        onClick={() => onSelect(article)}
        aria-label={t('notes.readAria', { title: article.title })}
      >
        <div className="note-meta">
          <time className="note-date-pill">{featured && <NoteEmblem />}{article.date}</time>
          <span className="note-cat-pill">
            {[article.category, article.readTime].filter(Boolean).join(' · ')}
          </span>
        </div>
        <h3>
          <span>{article.title}</span>
          <span className="studio-circle-arrow" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </h3>
        <p>{article.excerpt}</p>
        {featured && (
          <span className="text-link note-read-link">
            {t('notes.readNote')}
            <ArrowUpRight size={16} />
          </span>
        )}
      </button>
    </article>
  );
});
