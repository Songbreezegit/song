import type { Article, Project } from '../data/portfolioData';
import type {
  ArticleRecord,
  ArticleTranslationFields,
  ArticleTranslations,
  ContentLanguage,
  LanguageCompletenessMeta,
  ProjectRecord,
  ProjectTranslationFields,
  ProjectTranslations,
  TranslationCompletenessStatus,
  TranslationLanguage,
} from '../types/database';

export const CONTENT_LANGUAGES: readonly ContentLanguage[] = ['zh', 'en', 'ja'] as const;
export const TRANSLATION_LANGUAGES: readonly TranslationLanguage[] = ['en', 'ja'] as const;

export const CONTENT_LANGUAGE_INFO: Record<ContentLanguage, { code: ContentLanguage; short: string; label: string; nativeLabel: string }> = {
  zh: { code: 'zh', short: '中', label: '中文（基础内容）', nativeLabel: '中文' },
  en: { code: 'en', short: 'EN', label: 'English', nativeLabel: 'English' },
  ja: { code: 'ja', short: 'JA', label: '日本語', nativeLabel: '日本語' },
};

export interface ProjectEditableFields {
  title: string;
  subtitle: string;
  tagline: string;
  category_label: string;
  description: string;
  overview: string;
  features: string[];
  development_notes: string;
  challenges_solutions: { challenge: string; solution: string }[];
}

export interface ArticleEditableFields {
  title: string;
  subtitle: string;
  category: string;
  tags: string[];
  excerpt: string;
  content: Article['content'];
}

export type ProjectDraftShape = Omit<ProjectRecord, 'id' | 'created_at' | 'updated_at' | 'published_at' | 'translation_meta' | 'translations_updated_at'>;
export type ArticleDraftShape = Omit<ArticleRecord, 'id' | 'created_at' | 'updated_at' | 'published_at' | 'translation_meta' | 'translations_updated_at'>;

export interface LanguageCompletenessResult {
  lang: ContentLanguage;
  status: TranslationCompletenessStatus;
  missingFields: string[];
  filledCount: number;
  totalCount: number;
}

export type LanguageTrustDisplayStatus = 'complete' | 'incomplete' | 'missing' | 'unsaved';

export interface LanguageTrustState {
  lang: ContentLanguage;
  completeness: LanguageCompletenessResult;
  persistedMeta: LanguageCompletenessMeta | null;
  isDirty: boolean;
  isStale: boolean;
  displayStatus: LanguageTrustDisplayStatus;
  statusLabel: string;
}

export function normalizeProjectTranslationFields(raw: unknown): ProjectTranslationFields | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: ProjectTranslationFields = {};
  if (typeof src.title === 'string') out.title = src.title;
  if (typeof src.subtitle === 'string') out.subtitle = src.subtitle;
  if (typeof src.tagline === 'string') out.tagline = src.tagline;
  if (typeof src.category_label === 'string') out.category_label = src.category_label;
  if (typeof src.description === 'string') out.description = src.description;
  if (typeof src.overview === 'string') out.overview = src.overview;
  if (typeof src.development_notes === 'string') out.development_notes = src.development_notes;
  if (Array.isArray(src.features)) {
    out.features = src.features.filter((item): item is string => typeof item === 'string');
  }
  if (Array.isArray(src.challenges_solutions)) {
    out.challenges_solutions = src.challenges_solutions
      .filter((item): item is { challenge: string; solution: string } =>
        Boolean(item && typeof item === 'object' && !Array.isArray(item)
          && typeof (item as Record<string, unknown>).challenge === 'string'
          && typeof (item as Record<string, unknown>).solution === 'string'))
      .map(item => ({ challenge: item.challenge, solution: item.solution }));
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeProjectTranslations(raw: unknown): ProjectTranslations {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: ProjectTranslations = {};
  for (const lang of TRANSLATION_LANGUAGES) {
    const normalized = normalizeProjectTranslationFields(src[lang]);
    if (normalized) out[lang] = normalized;
  }
  return out;
}

export function normalizeArticleSection(raw: unknown): Article['content']['sections'][number] | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sec = raw as Record<string, unknown>;
  const out: Article['content']['sections'][number] = {
    body: Array.isArray(sec.body) ? sec.body.filter((item): item is string => typeof item === 'string') : [],
  };
  if (typeof sec.heading === 'string') out.heading = sec.heading;
  if (typeof sec.quote === 'string') out.quote = sec.quote;
  if (sec.code && typeof sec.code === 'object' && !Array.isArray(sec.code)) {
    const code = sec.code as Record<string, unknown>;
    if (typeof code.language === 'string' && typeof code.snippet === 'string') {
      out.code = {
        language: code.language,
        snippet: code.snippet,
        ...(typeof code.filename === 'string' ? { filename: code.filename } : {}),
      };
    }
  }
  if (sec.table && typeof sec.table === 'object' && !Array.isArray(sec.table)) {
    const table = sec.table as Record<string, unknown>;
    if (Array.isArray(table.headers) && Array.isArray(table.rows)) {
      out.table = {
        headers: table.headers.filter((h): h is string => typeof h === 'string'),
        rows: table.rows
          .filter((r): r is unknown[] => Array.isArray(r))
          .map(r => r.filter((c): c is string => typeof c === 'string')),
      };
    }
  }
  if (sec.callout && typeof sec.callout === 'object' && !Array.isArray(sec.callout)) {
    const callout = sec.callout as Record<string, unknown>;
    if ((callout.type === 'note' || callout.type === 'tip' || callout.type === 'warning') && typeof callout.text === 'string') {
      out.callout = { type: callout.type, text: callout.text };
    }
  }
  return out;
}

export function normalizeArticleTranslationFields(raw: unknown): ArticleTranslationFields | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: ArticleTranslationFields = {};
  if (typeof src.title === 'string') out.title = src.title;
  if (typeof src.subtitle === 'string') out.subtitle = src.subtitle;
  if (typeof src.excerpt === 'string') out.excerpt = src.excerpt;
  if (typeof src.category === 'string') out.category = src.category;
  if (Array.isArray(src.tags)) {
    out.tags = src.tags.filter((item): item is string => typeof item === 'string');
  }
  if (src.content && typeof src.content === 'object' && !Array.isArray(src.content)) {
    const content = src.content as Record<string, unknown>;
    const lead = typeof content.lead === 'string' ? content.lead : '';
    const sections = Array.isArray(content.sections)
      ? content.sections.map(normalizeArticleSection).filter((s): s is Article['content']['sections'][number] => Boolean(s))
      : [];
    out.content = { lead, sections };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeArticleTranslations(raw: unknown): ArticleTranslations {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: ArticleTranslations = {};
  for (const lang of TRANSLATION_LANGUAGES) {
    const normalized = normalizeArticleTranslationFields(src[lang]);
    if (normalized) out[lang] = normalized;
  }
  return out;
}

export function getProjectLanguageFields(draft: ProjectDraftShape | ProjectRecord, lang: ContentLanguage): ProjectEditableFields {
  if (lang === 'zh') {
    return {
      title: draft.title || '',
      subtitle: draft.subtitle || '',
      tagline: draft.tagline || '',
      category_label: draft.category_label || '',
      description: draft.description || '',
      overview: draft.overview || '',
      features: draft.features || [],
      development_notes: draft.development_notes || '',
      challenges_solutions: draft.challenges_solutions || [],
    };
  }
  const entry = draft.translations?.[lang] || {};
  return {
    title: entry.title || '',
    subtitle: entry.subtitle || '',
    tagline: entry.tagline || '',
    category_label: entry.category_label || '',
    description: entry.description || '',
    overview: entry.overview || '',
    features: entry.features || [],
    development_notes: entry.development_notes || '',
    challenges_solutions: entry.challenges_solutions || [],
  };
}

export function setProjectLanguageFields<T extends ProjectDraftShape>(
  draft: T,
  lang: ContentLanguage,
  fields: ProjectEditableFields
): T {
  if (lang === 'zh') {
    return {
      ...draft,
      title: fields.title,
      subtitle: fields.subtitle,
      tagline: fields.tagline,
      category_label: fields.category_label,
      description: fields.description,
      overview: fields.overview,
      features: fields.features,
      development_notes: fields.development_notes,
      challenges_solutions: fields.challenges_solutions,
    };
  }
  return {
    ...draft,
    translations: {
      ...(draft.translations || {}),
      [lang]: {
        title: fields.title,
        subtitle: fields.subtitle,
        tagline: fields.tagline,
        category_label: fields.category_label,
        description: fields.description,
        overview: fields.overview,
        features: fields.features,
        development_notes: fields.development_notes,
        challenges_solutions: fields.challenges_solutions,
      },
    },
  };
}

export function getArticleLanguageFields(draft: ArticleDraftShape | ArticleRecord, lang: ContentLanguage): ArticleEditableFields {
  if (lang === 'zh') {
    return {
      title: draft.title || '',
      subtitle: draft.subtitle || '',
      category: draft.category || '',
      tags: draft.tags || [],
      excerpt: draft.excerpt || '',
      content: draft.content || { lead: '', sections: [] },
    };
  }
  const entry = draft.translations?.[lang] || {};
  return {
    title: entry.title || '',
    subtitle: entry.subtitle || '',
    category: entry.category || '',
    tags: entry.tags || [],
    excerpt: entry.excerpt || '',
    content: entry.content || { lead: '', sections: [] },
  };
}

export function setArticleLanguageFields<T extends ArticleDraftShape>(
  draft: T,
  lang: ContentLanguage,
  fields: ArticleEditableFields
): T {
  if (lang === 'zh') {
    return {
      ...draft,
      title: fields.title,
      subtitle: fields.subtitle,
      category: fields.category,
      tags: fields.tags,
      excerpt: fields.excerpt,
      content: fields.content,
    };
  }
  return {
    ...draft,
    translations: {
      ...(draft.translations || {}),
      [lang]: {
        title: fields.title,
        subtitle: fields.subtitle,
        category: fields.category,
        tags: fields.tags,
        excerpt: fields.excerpt,
        content: fields.content,
      },
    },
  };
}

export function serializeProjectTranslationEntry(fields: ProjectEditableFields): ProjectTranslationFields | undefined {
  const title = fields.title.trim();
  const subtitle = fields.subtitle.trim();
  const tagline = fields.tagline.trim();
  const category_label = fields.category_label.trim();
  const description = fields.description.trim();
  const overview = fields.overview.trim();
  const development_notes = fields.development_notes.trim();
  const features = fields.features.map(item => item.trim()).filter(Boolean);
  const challenges_solutions = fields.challenges_solutions
    .map(item => ({ challenge: item.challenge.trim(), solution: item.solution.trim() }))
    .filter(item => item.challenge || item.solution);

  if (
    !title && !subtitle && !tagline && !category_label && !description
    && !overview && !development_notes && !features.length && !challenges_solutions.length
  ) {
    return undefined;
  }

  const out: ProjectTranslationFields = {};
  if (title) out.title = title;
  if (subtitle) out.subtitle = subtitle;
  if (tagline) out.tagline = tagline;
  if (category_label) out.category_label = category_label;
  if (description) out.description = description;
  if (overview) out.overview = overview;
  if (development_notes) out.development_notes = development_notes;
  if (features.length) out.features = features;
  if (challenges_solutions.length) out.challenges_solutions = challenges_solutions;
  return out;
}

export function serializeArticleSection(section: Article['content']['sections'][number]): Article['content']['sections'][number] {
  const out: Article['content']['sections'][number] = {
    body: (section.body || []).map(p => p.trim()).filter(Boolean),
  };
  if (section.heading !== undefined) out.heading = section.heading.trim();
  if (section.quote !== undefined) out.quote = section.quote.trim();
  if (section.code) {
    out.code = {
      language: section.code.language.trim(),
      snippet: section.code.snippet,
      ...(section.code.filename !== undefined ? { filename: section.code.filename.trim() } : {}),
    };
  }
  if (section.table) {
    out.table = {
      headers: section.table.headers.map(h => h.trim()),
      rows: section.table.rows.map(row => row.map(cell => cell.trim())),
    };
  }
  if (section.callout) {
    out.callout = {
      type: section.callout.type,
      text: section.callout.text.trim(),
    };
  }
  return out;
}

function sectionHasMeaningfulContent(section: Article['content']['sections'][number]): boolean {
  return Boolean(
    section.quote?.trim()
    || section.code?.snippet?.trim()
    || section.callout?.text?.trim()
    || section.body?.some(p => p.trim())
    || (section.table && (section.table.rows.length > 0 || section.table.headers.some(h => h.trim())))
  );
}

export function serializeArticleTranslationEntry(fields: ArticleEditableFields): ArticleTranslationFields | undefined {
  const title = fields.title.trim();
  const subtitle = fields.subtitle.trim();
  const category = fields.category.trim();
  const excerpt = fields.excerpt.trim();
  const tags = fields.tags.map(t => t.trim()).filter(Boolean);
  const lead = fields.content.lead.trim();
  const sections = (fields.content.sections || [])
    .map(serializeArticleSection)
    .filter(sec => Boolean(sec.heading?.trim() || sectionHasMeaningfulContent(sec)));

  if (!title && !subtitle && !category && !excerpt && !tags.length && !lead && !sections.length) {
    return undefined;
  }

  const out: ArticleTranslationFields = {};
  if (title) out.title = title;
  if (subtitle) out.subtitle = subtitle;
  if (category) out.category = category;
  if (excerpt) out.excerpt = excerpt;
  if (tags.length) out.tags = tags;
  if (lead || sections.length) {
    out.content = { lead, sections };
  }
  return out;
}

export function evaluateProjectLanguageCompleteness(draft: ProjectDraftShape | ProjectRecord, lang: ContentLanguage): LanguageCompletenessResult {
  const fields = getProjectLanguageFields(draft, lang);
  const checks: { label: string; filled: boolean }[] = [
    { label: '项目名称', filled: Boolean(fields.title.trim()) },
    { label: '副标题', filled: Boolean(fields.subtitle.trim()) },
    { label: '一句话定位', filled: Boolean(fields.tagline.trim()) },
    { label: '卡片简介', filled: Boolean(fields.description.trim()) },
    { label: '项目概览', filled: Boolean(fields.overview.trim()) },
    { label: '核心功能', filled: fields.features.some(f => Boolean(f.trim())) },
    { label: '工程思考', filled: Boolean(fields.development_notes.trim()) },
  ];
  const anyText = checks.some(c => c.filled)
    || Boolean(fields.category_label.trim())
    || fields.challenges_solutions.some(c => Boolean(c.challenge.trim() || c.solution.trim()));
  const missingFields = checks.filter(c => !c.filled).map(c => c.label);
  const filledCount = checks.filter(c => c.filled).length;

  const status: TranslationCompletenessStatus = !anyText
    ? 'missing'
    : missingFields.length === 0
      ? 'complete'
      : 'incomplete';

  return { lang, status, missingFields, filledCount, totalCount: checks.length };
}

export function evaluateArticleLanguageCompleteness(draft: ArticleDraftShape | ArticleRecord, lang: ContentLanguage): LanguageCompletenessResult {
  const fields = getArticleLanguageFields(draft, lang);
  const sections = fields.content?.sections || [];
  const hasAnySectionText = sections.some(sec => Boolean(sec.heading?.trim() || sectionHasMeaningfulContent(sec)));
  const hasRealSectionContent = sections.some(sectionHasMeaningfulContent);

  const checks: { label: string; filled: boolean }[] = [
    { label: '文章标题', filled: Boolean(fields.title.trim()) },
    { label: '副标题', filled: Boolean(fields.subtitle.trim()) },
    { label: '分类名称', filled: Boolean(fields.category.trim()) },
    { label: '标签', filled: fields.tags.some(t => Boolean(t.trim())) },
    { label: '卡片摘要', filled: Boolean(fields.excerpt.trim()) },
    { label: '全文导语', filled: Boolean(fields.content?.lead?.trim()) },
    { label: '正文小节', filled: hasRealSectionContent },
  ];

  const anyText = checks.some(c => c.filled) || hasAnySectionText;
  const missingFields = checks.filter(c => !c.filled).map(c => c.label);
  const filledCount = checks.filter(c => c.filled).length;

  const status: TranslationCompletenessStatus = !anyText
    ? 'missing'
    : missingFields.length === 0
      ? 'complete'
      : 'incomplete';

  return { lang, status, missingFields, filledCount, totalCount: checks.length };
}

function canonicalProjectSlice(draft: ProjectDraftShape | ProjectRecord, lang: ContentLanguage): string {
  const fields = getProjectLanguageFields(draft, lang);
  if (lang === 'zh') {
    return JSON.stringify({
      title: fields.title.trim(),
      subtitle: fields.subtitle.trim(),
      tagline: fields.tagline.trim(),
      category_label: fields.category_label.trim(),
      description: fields.description.trim(),
      overview: fields.overview.trim(),
      development_notes: fields.development_notes.trim(),
      features: fields.features.map(f => f.trim()).filter(Boolean),
      challenges_solutions: fields.challenges_solutions
        .map(c => ({ challenge: c.challenge.trim(), solution: c.solution.trim() }))
        .filter(c => c.challenge || c.solution),
    });
  }
  return JSON.stringify(serializeProjectTranslationEntry(fields) || null);
}

function canonicalArticleSlice(draft: ArticleDraftShape | ArticleRecord, lang: ContentLanguage): string {
  const fields = getArticleLanguageFields(draft, lang);
  if (lang === 'zh') {
    return JSON.stringify({
      title: fields.title.trim(),
      subtitle: fields.subtitle.trim(),
      category: fields.category.trim(),
      excerpt: fields.excerpt.trim(),
      tags: fields.tags.map(t => t.trim()).filter(Boolean),
      content: {
        lead: fields.content.lead.trim(),
        sections: fields.content.sections
          .map(serializeArticleSection)
          .filter(sec => Boolean(sec.heading?.trim() || sectionHasMeaningfulContent(sec))),
      },
    });
  }
  return JSON.stringify(serializeArticleTranslationEntry(fields) || null);
}

function buildTrustState(
  lang: ContentLanguage,
  completeness: LanguageCompletenessResult,
  isDirty: boolean,
  savedRecord: ProjectRecord | ArticleRecord | null
): LanguageTrustState {
  const persistedMeta = savedRecord?.translation_meta?.[lang] || null;
  const zhUpdated = savedRecord?.translation_meta?.zh?.updated_at;
  const langUpdated = persistedMeta?.updated_at;
  const isStale = Boolean(
    lang !== 'zh'
    && !isDirty
    && completeness.status !== 'missing'
    && zhUpdated
    && langUpdated
    && Date.parse(langUpdated) < Date.parse(zhUpdated)
  );

  // Never mark unsaved or unverified translations as complete.
  let displayStatus: LanguageTrustDisplayStatus;
  let statusLabel: string;

  if (isDirty) {
    displayStatus = 'unsaved';
    statusLabel = '有未保存修改';
  } else if (completeness.status === 'missing') {
    displayStatus = 'missing';
    statusLabel = '未翻译';
  } else if (
    completeness.status === 'complete'
    && savedRecord
    && persistedMeta?.status === 'complete'
    && Boolean(persistedMeta.verified_at)
  ) {
    displayStatus = 'complete';
    statusLabel = isStale ? '已完成（建议复核）' : '已保存 · 完整';
  } else if (completeness.status === 'complete' && !savedRecord) {
    displayStatus = 'unsaved';
    statusLabel = '待保存验证';
  } else if (completeness.status === 'complete') {
    displayStatus = 'incomplete';
    statusLabel = '待保存验证';
  } else {
    displayStatus = 'incomplete';
    statusLabel = `未完成 (${completeness.filledCount}/${completeness.totalCount})`;
  }

  return { lang, completeness, persistedMeta, isDirty, isStale, displayStatus, statusLabel };
}

export function evaluateProjectTranslationStates(
  draft: ProjectDraftShape,
  savedRecord: ProjectRecord | null
): Record<ContentLanguage, LanguageTrustState> {
  return {
    zh: buildTrustState(
      'zh',
      evaluateProjectLanguageCompleteness(draft, 'zh'),
      savedRecord ? canonicalProjectSlice(draft, 'zh') !== canonicalProjectSlice(savedRecord, 'zh') : evaluateProjectLanguageCompleteness(draft, 'zh').status !== 'missing',
      savedRecord
    ),
    en: buildTrustState(
      'en',
      evaluateProjectLanguageCompleteness(draft, 'en'),
      savedRecord ? canonicalProjectSlice(draft, 'en') !== canonicalProjectSlice(savedRecord, 'en') : evaluateProjectLanguageCompleteness(draft, 'en').status !== 'missing',
      savedRecord
    ),
    ja: buildTrustState(
      'ja',
      evaluateProjectLanguageCompleteness(draft, 'ja'),
      savedRecord ? canonicalProjectSlice(draft, 'ja') !== canonicalProjectSlice(savedRecord, 'ja') : evaluateProjectLanguageCompleteness(draft, 'ja').status !== 'missing',
      savedRecord
    ),
  };
}

export function evaluateArticleTranslationStates(
  draft: ArticleDraftShape,
  savedRecord: ArticleRecord | null
): Record<ContentLanguage, LanguageTrustState> {
  return {
    zh: buildTrustState(
      'zh',
      evaluateArticleLanguageCompleteness(draft, 'zh'),
      savedRecord ? canonicalArticleSlice(draft, 'zh') !== canonicalArticleSlice(savedRecord, 'zh') : evaluateArticleLanguageCompleteness(draft, 'zh').status !== 'missing',
      savedRecord
    ),
    en: buildTrustState(
      'en',
      evaluateArticleLanguageCompleteness(draft, 'en'),
      savedRecord ? canonicalArticleSlice(draft, 'en') !== canonicalArticleSlice(savedRecord, 'en') : evaluateArticleLanguageCompleteness(draft, 'en').status !== 'missing',
      savedRecord
    ),
    ja: buildTrustState(
      'ja',
      evaluateArticleLanguageCompleteness(draft, 'ja'),
      savedRecord ? canonicalArticleSlice(draft, 'ja') !== canonicalArticleSlice(savedRecord, 'ja') : evaluateArticleLanguageCompleteness(draft, 'ja').status !== 'missing',
      savedRecord
    ),
  };
}

export function projectDraftToUiModel(draft: ProjectDraftShape, id = 'draft-preview'): Project {
  const normalizedTranslations = normalizeProjectTranslations(draft.translations);
  return {
    id,
    slug: draft.slug || 'draft-preview',
    title: draft.title,
    subtitle: draft.subtitle,
    category: draft.category,
    categoryLabel: draft.category_label,
    year: draft.year,
    featured: draft.featured,
    tagline: draft.tagline,
    description: draft.description,
    techStack: draft.tech_stack || [],
    githubUrl: draft.github_url,
    liveUrl: draft.live_url || '',
    coverImage: draft.cover_image || undefined,
    imageTheme: draft.image_theme || { bgColor: '#0F172A', accentColor: '#38BDF8', type: 'browser' },
    overview: draft.overview,
    features: draft.features || [],
    developmentNotes: draft.development_notes,
    challengesSolutions: draft.challenges_solutions || [],
    translations: {
      ...(normalizedTranslations.en ? {
        en: {
          title: normalizedTranslations.en.title,
          subtitle: normalizedTranslations.en.subtitle,
          tagline: normalizedTranslations.en.tagline,
          categoryLabel: normalizedTranslations.en.category_label,
          description: normalizedTranslations.en.description,
          overview: normalizedTranslations.en.overview,
          features: normalizedTranslations.en.features,
          developmentNotes: normalizedTranslations.en.development_notes,
          challengesSolutions: normalizedTranslations.en.challenges_solutions,
        },
      } : {}),
      ...(normalizedTranslations.ja ? {
        ja: {
          title: normalizedTranslations.ja.title,
          subtitle: normalizedTranslations.ja.subtitle,
          tagline: normalizedTranslations.ja.tagline,
          categoryLabel: normalizedTranslations.ja.category_label,
          description: normalizedTranslations.ja.description,
          overview: normalizedTranslations.ja.overview,
          features: normalizedTranslations.ja.features,
          developmentNotes: normalizedTranslations.ja.development_notes,
          challengesSolutions: normalizedTranslations.ja.challenges_solutions,
        },
      } : {}),
    },
  };
}

export function articleDraftToUiModel(draft: ArticleDraftShape, id = 'draft-preview'): Article {
  const normalizedTranslations = normalizeArticleTranslations(draft.translations);
  return {
    id,
    slug: draft.slug || 'draft-preview',
    title: draft.title,
    subtitle: draft.subtitle,
    date: draft.date,
    year: draft.year,
    category: draft.category,
    categorySlug: draft.category_slug,
    tags: draft.tags || [],
    readTime: draft.read_time,
    excerpt: draft.excerpt,
    content: draft.content || { lead: '', sections: [] },
    translations: {
      ...(normalizedTranslations.en ? { en: normalizedTranslations.en } : {}),
      ...(normalizedTranslations.ja ? { ja: normalizedTranslations.ja } : {}),
    },
  };
}
