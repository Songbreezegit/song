import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { validateArticleInput } from '../lib/contentValidation';
import { ARTICLES, type Article } from '../data/portfolioData';
import {
  applyOptimisticExpectation,
  hasOptimisticExpectation,
  type OptimisticVersionExpectation,
} from './optimisticConcurrency';
import {
  type ArticleRecord,
  type ContentStatus,
  articleRecordToUiModel,
} from '../types/database';

function stripServerManagedFields<T extends Partial<ArticleRecord>>(input: T): Omit<T, 'translation_meta' | 'translations_updated_at'> {
  const { translation_meta: _meta, translations_updated_at: _ts, ...rest } = input;
  return rest;
}

export async function fetchPublishedArticles(): Promise<Article[]> {
  if (!isSupabaseConfigured) {
    return ARTICLES;
  }

  const { data, error } = await supabase
    .from('articles').select('*').eq('status', 'published')
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  if (error) throw error;
  return ((data || []) as ArticleRecord[]).map(articleRecordToUiModel);
}

export async function fetchAllArticles(): Promise<ArticleRecord[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data as ArticleRecord[]) || [];
}

export async function getArticleById(id: string): Promise<ArticleRecord | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as ArticleRecord | null;
}

export async function getArticleBySlug(slug: string): Promise<ArticleRecord | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('slug', slug.trim())
    .maybeSingle();

  if (error) throw error;
  return data as ArticleRecord | null;
}

export async function checkArticleSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
  if (!isSupabaseConfigured) return true;

  let query = supabase.from('articles').select('id').eq('slug', slug);
  if (excludeId) {
    query = query.neq('id', excludeId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return !data || data.length === 0;
}

export async function createArticle(
  articleData: Omit<ArticleRecord, 'id' | 'created_at' | 'updated_at'>
): Promise<ArticleRecord> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法创建文章。请在 .env.local 中配置环境变量。');
  }

  const cleaned = stripServerManagedFields(articleData);
  validateArticleInput(cleaned, true);
  const isSlugAvailable = await checkArticleSlugAvailable(cleaned.slug);
  if (!isSlugAvailable) {
    throw new Error(`Slug "${cleaned.slug}" 已存在，请更换！`);
  }

  const { data, error } = await supabase
    .from('articles')
    .insert([
      {
        ...cleaned,
        published_at: cleaned.status === 'published' ? new Date().toISOString() : null,
      },
    ])
    .select()
    .single();

  if (error?.code === '23505') throw new Error('Slug 已存在，请更换其他 Slug。');
  if (error) throw error;
  return data as ArticleRecord;
}

export type UpdateArticleOptions = OptimisticVersionExpectation;

export async function updateArticle(
  id: string,
  articleData: Partial<ArticleRecord>,
  options?: UpdateArticleOptions
): Promise<ArticleRecord> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法更新文章。');
  }

  const cleaned = stripServerManagedFields(articleData);
  validateArticleInput(cleaned);
  if (cleaned.slug) {
    const isSlugAvailable = await checkArticleSlugAvailable(cleaned.slug, id);
    if (!isSlugAvailable) {
      throw new Error(`Slug "${cleaned.slug}" 已存在，请更换！`);
    }
  }

  const payload: Partial<ArticleRecord> = {
    ...cleaned,
    updated_at: new Date().toISOString(),
  };

  if (cleaned.status === 'published' && !cleaned.published_at) {
    payload.published_at = new Date().toISOString();
  }

  const guarded = hasOptimisticExpectation(options);
  let query = supabase
    .from('articles')
    .update(payload)
    .eq('id', id);

  query = applyOptimisticExpectation(query, options);

  const { data, error } = guarded
    ? await query.select().maybeSingle()
    : await query.select().single();

  if (error?.code === '23505') throw new Error('Slug 已存在，请更换其他 Slug。');
  if (guarded && error?.code === 'PGRST116') {
    throw new Error('目标记录或其翻译数据在分析后已被其他操作修改，本次保存已中止以防静默覆盖，请重新拉取最新记录并比对差异。');
  }
  if (error) throw error;
  if (!data) {
    throw new Error('目标记录或其翻译数据在分析后已被其他操作修改或删除，本次保存已中止以防静默覆盖，请重新拉取最新记录并比对差异。');
  }
  return data as ArticleRecord;
}

export async function deleteArticle(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法删除文章。');
  }

  const { error } = await supabase
    .from('articles')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function updateArticleStatus(id: string, status: ContentStatus): Promise<void> {
  await updateArticle(id, {
    status,
    published_at: status === 'published' ? new Date().toISOString() : null,
  });
}
