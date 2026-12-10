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

export interface ArticleTranslationResolution {
  titleLanguage: SupportedLanguage;
  excerptLanguage: SupportedLanguage;
  contentLanguage: SupportedLanguage;
  hasIndependentTitle: boolean;
  hasIndependentExcerpt: boolean;
  hasIndependentContent: boolean;
  isPartialFallback: boolean;
}

export type ResolvedArticle = Article & {
  isFallback: boolean;
  translationStatus: ArticleTranslationResolution;
};

function sectionsHaveContent(sections?: Article['content']['sections']): boolean {
  if (!Array.isArray(sections) || sections.length === 0) return false;
  return sections.some(sec =>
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

function pickTextWithSource(
  sources: Array<{ lang: SupportedLanguage; value?: string }>,
  fallbackLang: SupportedLanguage,
  fallback: string
): { value: string; sourceLang: SupportedLanguage } {
  for (const item of sources) {
    if (typeof item.value === 'string' && item.value.trim()) {
      return { value: item.value, sourceLang: item.lang };
    }
  }
  return { value: fallback, sourceLang: fallbackLang };
}

function pickSectionsWithSource(
  sources: Array<{ lang: SupportedLanguage; sections?: Article['content']['sections'] }>,
  fallbackLang: SupportedLanguage,
  fallbackSections: Article['content']['sections']
): { sections: Article['content']['sections']; sourceLang: SupportedLanguage } {
  for (const item of sources) {
    if (sectionsHaveContent(item.sections)) {
      return { sections: item.sections!, sourceLang: item.lang };
    }
  }
  return { sections: fallbackSections, sourceLang: fallbackLang };
}

export function resolveArticle(article: Article, lang: SupportedLanguage): ResolvedArticle {
  const baseLang: SupportedLanguage = article.lang || 'zh';
  if (baseLang === lang || lang === 'zh') {
    return {
      ...article,
      isFallback: false,
      translationStatus: {
        titleLanguage: baseLang,
        excerptLanguage: baseLang,
        contentLanguage: baseLang,
        hasIndependentTitle: true,
        hasIndependentExcerpt: true,
        hasIndependentContent: true,
        isPartialFallback: false,
      },
    };
  }

  const db = article.translations;
  const candidateEntries: Array<{ lang: SupportedLanguage; entry: Partial<Article> }> = [];
  if (lang === 'ja') {
    if (db?.ja) candidateEntries.push({ lang: 'ja', entry: db.ja });
    if (db?.en) candidateEntries.push({ lang: 'en', entry: db.en });
  } else {
    if (db?.en) candidateEntries.push({ lang: 'en', entry: db.en });
  }

  const titlePick = pickTextWithSource(
    candidateEntries.map(c => ({ lang: c.lang, value: c.entry.title })),
    baseLang,
    article.title
  );
  const excerptPick = pickTextWithSource(
    candidateEntries.map(c => ({ lang: c.lang, value: c.entry.excerpt })),
    baseLang,
    article.excerpt
  );

  const leadPick = pickTextWithSource(
    candidateEntries.map(c => ({ lang: c.lang, value: c.entry.content?.lead })),
    baseLang,
    article.content.lead
  );
  const sectionsPick = pickSectionsWithSource(
    candidateEntries.map(c => ({ lang: c.lang, sections: c.entry.content?.sections })),
    baseLang,
    article.content.sections
  );

  const baseHasLead = Boolean(article.content.lead?.trim());
  const baseHasSections = sectionsHaveContent(article.content.sections);
  const hasAnyBodyContent = baseHasLead
    || baseHasSections
    || Boolean(leadPick.value.trim())
    || sectionsHaveContent(sectionsPick.sections);

  let contentLanguage: SupportedLanguage = baseLang;
  let hasIndependentContent = false;
  let isPartialFallback = false;

  if (!hasAnyBodyContent) {
    contentLanguage = titlePick.sourceLang;
    hasIndependentContent = titlePick.sourceLang === lang;
  } else {
    contentLanguage = baseHasSections || sectionsHaveContent(sectionsPick.sections)
      ? sectionsPick.sourceLang
      : leadPick.sourceLang;

    const leadSatisfiedInTarget = !baseHasLead || leadPick.sourceLang === lang;
    const sectionsSatisfiedInTarget = !baseHasSections || sectionsPick.sourceLang === lang;
    const targetHasSomeBody = leadPick.sourceLang === lang || sectionsPick.sourceLang === lang;

    hasIndependentContent = leadSatisfiedInTarget && sectionsSatisfiedInTarget && targetHasSomeBody;

    const mixedLeadAndSections = (baseHasLead || Boolean(leadPick.value.trim()))
      && (baseHasSections || sectionsHaveContent(sectionsPick.sections))
      && leadPick.sourceLang !== sectionsPick.sourceLang;
    isPartialFallback = !hasIndependentContent && (targetHasSomeBody || mixedLeadAndSections);
  }

  const isFallback = !hasIndependentContent;

  return {
    ...article,
    title: titlePick.value,
    subtitle: pickText(candidateEntries.map(c => c.entry.subtitle), article.subtitle),
    excerpt: excerptPick.value,
    category: pickText(candidateEntries.map(c => c.entry.category), article.category),
    tags: pickStringArray(candidateEntries.map(c => c.entry.tags), article.tags),
    content: {
      lead: leadPick.value,
      sections: sectionsPick.sections,
    },
    isFallback,
    translationStatus: {
      titleLanguage: titlePick.sourceLang,
      excerptLanguage: excerptPick.sourceLang,
      contentLanguage,
      hasIndependentTitle: titlePick.sourceLang === lang,
      hasIndependentExcerpt: excerptPick.sourceLang === lang,
      hasIndependentContent,
      isPartialFallback,
    },
  };
}

export function getArticleFallbackNoticeKey(
  article: Pick<ResolvedArticle, 'isFallback' | 'translationStatus'>
): string | null {
  if (!article.isFallback) return null;
  const status = article.translationStatus;
  if (status.isPartialFallback) return 'notes.fallbackPartialBodyNotice';
  if (status.contentLanguage === 'en') return 'notes.fallbackBodyEnglishNotice';
  if (status.hasIndependentTitle || status.hasIndependentExcerpt) return 'notes.fallbackBodyChineseNotice';
  return 'notes.fallbackNotice';
}
