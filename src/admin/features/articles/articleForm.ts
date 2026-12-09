import type { ArticleRecord } from '../../../types/database';
import {
  getArticleLanguageFields,
  normalizeArticleTranslations,
  serializeArticleSection,
  serializeArticleTranslationEntry,
  type ArticleDraftShape,
} from '../../../lib/contentI18n';
import { validateArticleInput, validateArticleLanguageFields } from '../../../lib/contentValidation';
import { validateContentDraft } from '../../lib/content';

export type ArticleDraft = ArticleDraftShape;
export type ArticleSection = ArticleDraft['content']['sections'][number];

export function cloneArticleSection(section: ArticleSection): ArticleSection {
  return structuredClone(section);
}

export function createArticleDraft(): ArticleDraft {
  const now = new Date();
  return {
    title: '',
    slug: '',
    subtitle: '',
    category: '思考',
    category_slug: 'notes',
    date: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`,
    year: String(now.getFullYear()),
    read_time: '3 min',
    excerpt: '',
    sort_order: 0,
    status: 'draft',
    tags: [],
    content: { lead: '', sections: [] },
    translations: {},
  };
}

export function articleToDraft(record: ArticleRecord): ArticleDraft {
  const {
    id: _id,
    created_at: _created,
    updated_at: _updated,
    published_at: _published,
    translation_meta: _meta,
    translations_updated_at: _tUpdated,
    ...fields
  } = record;
  return {
    ...createArticleDraft(),
    ...fields,
    tags: fields.tags || [],
    content: { lead: fields.content?.lead || '', sections: fields.content?.sections || [] },
    translations: normalizeArticleTranslations(fields.translations),
  };
}

export function serializeArticleDraft(draft: ArticleDraft, status = draft.status): ArticleDraft {
  validateContentDraft(draft, '文章');

  const en = serializeArticleTranslationEntry(getArticleLanguageFields(draft, 'en'));
  const ja = serializeArticleTranslationEntry(getArticleLanguageFields(draft, 'ja'));
  const translations = {
    ...(en ? { en } : {}),
    ...(ja ? { ja } : {}),
  };

  if (en) validateArticleLanguageFields('en', en);
  if (ja) validateArticleLanguageFields('ja', ja);

  const payload: ArticleDraft = {
    ...draft,
    status,
    title: draft.title.trim(),
    slug: draft.slug.trim(),
    subtitle: draft.subtitle.trim(),
    category: draft.category.trim(),
    date: draft.date.trim(),
    year: draft.year.trim(),
    read_time: draft.read_time.trim(),
    excerpt: draft.excerpt.trim(),
    tags: (draft.tags || []).map(tag => tag.trim()).filter(Boolean),
    content: {
      ...draft.content,
      lead: draft.content.lead.trim(),
      sections: draft.content.sections.map(serializeArticleSection),
    },
    translations,
  };

  validateArticleInput(payload, true);
  return payload;
}

export const articleCategories: { value: ArticleDraft['category_slug']; label: string }[] = [
  { value: 'notes', label: '思考与随笔 (notes)' }, { value: 'development', label: '工程与开发 (development)' },
  { value: 'tools', label: '工具与配置 (tools)' }, { value: 'ai', label: 'AI 与实验 (ai)' },
  { value: 'tutorial', label: '教程指南 (tutorial)' },
];
