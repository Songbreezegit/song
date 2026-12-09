import type { SupportedLanguage } from '../i18n/types';
import type { Project, Article } from './portfolioData';
import { PROJECT_TRANSLATIONS, type LocalizedProjectFields } from './projectTranslations';

function pickText(candidates: Array<string | undefined>, fallback: string): string {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value;
    }
  }
  return fallback;
}

function pickStringArray(candidates: Array<string[] | undefined>, fallback: string[]): string[] {
  for (const list of candidates) {
    if (Array.isArray(list)) {
      const cleaned = list.filter(item => typeof item === 'string' && item.trim().length > 0);
      if (cleaned.length > 0) return cleaned;
    }
  }
  return fallback;
}

function pickChallenges(
  candidates: Array<{ challenge: string; solution: string }[] | undefined>,
  fallback: { challenge: string; solution: string }[] | undefined
) {
  for (const list of candidates) {
    if (Array.isArray(list)) {
      const cleaned = list.filter(item => item && (item.challenge?.trim() || item.solution?.trim()));
      if (cleaned.length > 0) return cleaned;
    }
  }
  return fallback;
}

export function resolveProject(project: Project, lang: SupportedLanguage): Project {
  if (lang === 'zh') return project;

  const db = project.translations;
  const legacy = PROJECT_TRANSLATIONS[project.slug] || PROJECT_TRANSLATIONS[project.id];

  const candidates: LocalizedProjectFields[] = (
    lang === 'ja'
      ? [db?.ja, legacy?.ja, db?.en, legacy?.en]
      : [db?.en, legacy?.en]
  ).filter((entry): entry is LocalizedProjectFields => Boolean(entry));

  if (candidates.length === 0) return project;

  return {
    ...project,
    title: pickText(candidates.map(c => c.title), project.title),
    subtitle: pickText(candidates.map(c => c.subtitle), project.subtitle),
    tagline: pickText(candidates.map(c => c.tagline), project.tagline),
    categoryLabel: pickText(candidates.map(c => c.categoryLabel), project.categoryLabel),
    description: pickText(candidates.map(c => c.description), project.description),
    overview: pickText(candidates.map(c => c.overview), project.overview),
    features: pickStringArray(candidates.map(c => c.features), project.features),
    developmentNotes: pickText(candidates.map(c => c.developmentNotes), project.developmentNotes),
    challengesSolutions: pickChallenges(candidates.map(c => c.challengesSolutions), project.challengesSolutions),
  };
}

function hasArticleTranslationContent(entry: Partial<Article>): boolean {
  if (entry.title?.trim() || entry.subtitle?.trim() || entry.excerpt?.trim() || entry.category?.trim()) {
    return true;
  }
  if (Array.isArray(entry.tags) && entry.tags.some(t => t.trim())) {
    return true;
  }
  if (entry.content?.lead?.trim()) {
    return true;
  }
  if (Array.isArray(entry.content?.sections) && entry.content.sections.length > 0) {
    return entry.content.sections.some(sec =>
      Boolean(
        sec.heading?.trim()
        || sec.quote?.trim()
        || sec.code?.snippet?.trim()
        || sec.callout?.text?.trim()
        || sec.body?.some(p => p.trim())
        || (sec.table && (sec.table.rows.length > 0 || sec.table.headers.some(h => h.trim())))
      )
    );
  }
  return false;
}

export function resolveArticle(article: Article, lang: SupportedLanguage): Article & { isFallback: boolean } {
  if (article.lang === lang || lang === 'zh') {
    return { ...article, isFallback: false };
  }

  const db = article.translations;
  const candidates: Partial<Article>[] = (
    lang === 'ja' ? [db?.ja, db?.en] : [db?.en]
  ).filter((entry): entry is Partial<Article> => Boolean(entry && hasArticleTranslationContent(entry)));

  if (candidates.length === 0) {
    return {
      ...article,
      isFallback: true,
    };
  }

  const lead = pickText(candidates.map(c => c.content?.lead), article.content.lead);
  let sections = article.content.sections;
  for (const candidate of candidates) {
    if (Array.isArray(candidate.content?.sections) && candidate.content.sections.length > 0) {
      sections = candidate.content.sections;
      break;
    }
  }

  return {
    ...article,
    title: pickText(candidates.map(c => c.title), article.title),
    subtitle: pickText(candidates.map(c => c.subtitle), article.subtitle),
    excerpt: pickText(candidates.map(c => c.excerpt), article.excerpt),
    category: pickText(candidates.map(c => c.category), article.category),
    tags: pickStringArray(candidates.map(c => c.tags), article.tags),
    content: {
      lead,
      sections,
    },
    isFallback: false,
  };
}
