import type { Article, Project } from '../data/portfolioData';
import type { LocalizedProjectFields } from '../data/projectTranslations';

export type ContentStatus = 'draft' | 'published' | 'archived';
export type TranslationLanguage = 'en' | 'ja';
export type ContentLanguage = 'zh' | TranslationLanguage;
export type TranslationCompletenessStatus = 'missing' | 'incomplete' | 'complete';

export interface LanguageCompletenessMeta {
  status: TranslationCompletenessStatus;
  updated_at: string | null;
  verified_at?: string | null;
}

export type TranslationMetaMap = Partial<Record<ContentLanguage, LanguageCompletenessMeta>>;

export interface ProjectTranslationFields {
  title?: string;
  subtitle?: string;
  tagline?: string;
  category_label?: string;
  description?: string;
  overview?: string;
  features?: string[];
  development_notes?: string;
  challenges_solutions?: { challenge: string; solution: string }[];
}

export type ProjectTranslations = Partial<Record<TranslationLanguage, ProjectTranslationFields>>;

export interface ArticleTranslationFields {
  title?: string;
  subtitle?: string;
  excerpt?: string;
  category?: string;
  tags?: string[];
  content?: Article['content'];
}

export type ArticleTranslations = Partial<Record<TranslationLanguage, ArticleTranslationFields>>;

export interface ProjectRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: Project['category'];
  category_label: string;
  year: string;
  featured: boolean;
  tagline: string;
  description: string;
  tech_stack: string[];
  github_url: string;
  live_url: string;
  cover_image: string;
  image_theme: Project['imageTheme'];
  overview: string;
  features: string[];
  development_notes: string;
  challenges_solutions: { challenge: string; solution: string }[];
  translations?: ProjectTranslations;
  translation_meta?: TranslationMetaMap;
  translations_updated_at?: string | null;
  status: ContentStatus;
  sort_order: number;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArticleRecord {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  date: string;
  year: string;
  category: string;
  category_slug: Article['categorySlug'];
  tags: string[];
  read_time: string;
  excerpt: string;
  content: Article['content'];
  translations?: ArticleTranslations;
  translation_meta?: TranslationMetaMap;
  translations_updated_at?: string | null;
  status: ContentStatus;
  sort_order: number;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteSettingsRecord {
  id: string;
  site_intro: string;
  currently: {
    text: string;
    building: string;
    learning: string;
    exploring: string;
    date: string;
  };
  based_in: string;
  contact: {
    github: string;
    x: string;
    email: string;
    bilibili: string;
    githubUser?: string;
    xUser?: string;
    bilibiliUser?: string;
    status?: string;
  };
  about: {
    greeting: string;
    role: string;
    bio: string;
    location: string;
    whatIDo: { title: string; desc: string }[];
    techStack: { category: string; items: string[] }[];
    now: { label: string; value: string }[];
    path: { year: string; event: string }[];
  };
  updated_at: string;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === 'string');
}

function mapProjectTranslationFields(raw: unknown): LocalizedProjectFields | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const mapped: LocalizedProjectFields = {};
  const title = asString(src.title);
  if (title !== undefined) mapped.title = title;
  const subtitle = asString(src.subtitle);
  if (subtitle !== undefined) mapped.subtitle = subtitle;
  const tagline = asString(src.tagline);
  if (tagline !== undefined) mapped.tagline = tagline;
  const categoryLabel = asString(src.category_label);
  if (categoryLabel !== undefined) mapped.categoryLabel = categoryLabel;
  const description = asString(src.description);
  if (description !== undefined) mapped.description = description;
  const overview = asString(src.overview);
  if (overview !== undefined) mapped.overview = overview;
  const features = asStringArray(src.features);
  if (features !== undefined) mapped.features = features;
  const developmentNotes = asString(src.development_notes);
  if (developmentNotes !== undefined) mapped.developmentNotes = developmentNotes;
  if (Array.isArray(src.challenges_solutions)) {
    mapped.challengesSolutions = src.challenges_solutions
      .filter((item): item is { challenge: string; solution: string } =>
        Boolean(item && typeof item === 'object' && typeof (item as Record<string, unknown>).challenge === 'string' && typeof (item as Record<string, unknown>).solution === 'string'))
      .map(item => ({ challenge: item.challenge, solution: item.solution }));
  }
  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

function mapArticleContent(raw: unknown): Article['content'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const lead = typeof src.lead === 'string' ? src.lead : '';
  const sections = Array.isArray(src.sections)
    ? src.sections.filter((sec): sec is Article['content']['sections'][number] => Boolean(sec && typeof sec === 'object' && !Array.isArray(sec)))
    : [];
  return { lead, sections };
}

function mapArticleTranslationFields(raw: unknown): Partial<Article> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const mapped: Partial<Article> = {};
  const title = asString(src.title);
  if (title !== undefined) mapped.title = title;
  const subtitle = asString(src.subtitle);
  if (subtitle !== undefined) mapped.subtitle = subtitle;
  const excerpt = asString(src.excerpt);
  if (excerpt !== undefined) mapped.excerpt = excerpt;
  const category = asString(src.category);
  if (category !== undefined) mapped.category = category;
  const tags = asStringArray(src.tags);
  if (tags !== undefined) mapped.tags = tags;
  const content = mapArticleContent(src.content);
  if (content !== undefined) mapped.content = content;
  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

export function projectRecordToUiModel(record: ProjectRecord): Project {
  const translations: Partial<Record<'zh' | 'en' | 'ja', LocalizedProjectFields>> = {};
  if (record.translations && typeof record.translations === 'object' && !Array.isArray(record.translations)) {
    const en = mapProjectTranslationFields(record.translations.en);
    if (en) translations.en = en;
    const ja = mapProjectTranslationFields(record.translations.ja);
    if (ja) translations.ja = ja;
  }

  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    subtitle: record.subtitle,
    category: record.category,
    categoryLabel: record.category_label,
    year: record.year,
    featured: record.featured,
    tagline: record.tagline,
    description: record.description,
    techStack: record.tech_stack || [],
    githubUrl: record.github_url,
    liveUrl: record.live_url || '',
    coverImage: record.cover_image || undefined,
    imageTheme: record.image_theme || {
      bgColor: '#0F172A',
      accentColor: '#38BDF8',
      type: 'browser',
    },
    overview: record.overview,
    features: record.features || [],
    developmentNotes: record.development_notes,
    challengesSolutions: record.challenges_solutions || [],
    ...(Object.keys(translations).length > 0 ? { translations } : {}),
  };
}

export function articleRecordToUiModel(record: ArticleRecord): Article {
  const translations: Partial<Record<'zh' | 'en' | 'ja', Partial<Article>>> = {};
  if (record.translations && typeof record.translations === 'object' && !Array.isArray(record.translations)) {
    const en = mapArticleTranslationFields(record.translations.en);
    if (en) translations.en = en;
    const ja = mapArticleTranslationFields(record.translations.ja);
    if (ja) translations.ja = ja;
  }

  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    subtitle: record.subtitle,
    date: record.date,
    year: record.year,
    category: record.category,
    categorySlug: record.category_slug,
    tags: record.tags || [],
    readTime: record.read_time,
    excerpt: record.excerpt,
    content: record.content || { lead: '', sections: [] },
    ...(Object.keys(translations).length > 0 ? { translations } : {}),
  };
}
