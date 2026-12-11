import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { validateProjectInput } from '../lib/contentValidation';
import { PROJECTS, type Project } from '../data/portfolioData';
import {
  applyOptimisticExpectation,
  hasOptimisticExpectation,
  type OptimisticVersionExpectation,
} from './optimisticConcurrency';
import {
  type ProjectRecord,
  type ContentStatus,
  projectRecordToUiModel,
} from '../types/database';

function stripServerManagedFields<T extends Partial<ProjectRecord>>(input: T): Omit<T, 'translation_meta' | 'translations_updated_at'> {
  const { translation_meta: _meta, translations_updated_at: _ts, ...rest } = input;
  return rest;
}

export async function fetchPublishedProjects(): Promise<Project[]> {
  if (!isSupabaseConfigured) {
    return PROJECTS;
  }

  const { data, error } = await supabase
    .from('projects').select('*').eq('status', 'published')
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  if (error) throw error;
  return ((data || []) as ProjectRecord[]).map(projectRecordToUiModel);
}

export async function fetchAllProjects(): Promise<ProjectRecord[]> {
  if (!isSupabaseConfigured) {
    return [];
  }

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data as ProjectRecord[]) || [];
}

export async function getProjectById(id: string): Promise<ProjectRecord | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as ProjectRecord | null;
}

export async function getProjectBySlug(slug: string): Promise<ProjectRecord | null> {
  if (!isSupabaseConfigured) return null;

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', slug.trim())
    .maybeSingle();

  if (error) throw error;
  return data as ProjectRecord | null;
}

export async function checkProjectSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
  if (!isSupabaseConfigured) return true;

  let query = supabase.from('projects').select('id').eq('slug', slug);
  if (excludeId) {
    query = query.neq('id', excludeId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return !data || data.length === 0;
}

export async function createProject(
  projectData: Omit<ProjectRecord, 'id' | 'created_at' | 'updated_at'>
): Promise<ProjectRecord> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法创建项目。请在 .env.local 中配置环境变量。');
  }

  const cleaned = stripServerManagedFields(projectData);
  validateProjectInput(cleaned, true);
  const isSlugAvailable = await checkProjectSlugAvailable(cleaned.slug);
  if (!isSlugAvailable) {
    throw new Error(`Slug "${cleaned.slug}" 已存在，请更换！`);
  }

  const { data, error } = await supabase
    .from('projects')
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
  return data as ProjectRecord;
}

export type UpdateProjectOptions = OptimisticVersionExpectation;

export async function updateProject(
  id: string,
  projectData: Partial<ProjectRecord>,
  options?: UpdateProjectOptions
): Promise<ProjectRecord> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法更新项目。');
  }

  const cleaned = stripServerManagedFields(projectData);
  validateProjectInput(cleaned);
  if (cleaned.slug) {
    const isSlugAvailable = await checkProjectSlugAvailable(cleaned.slug, id);
    if (!isSlugAvailable) {
      throw new Error(`Slug "${cleaned.slug}" 已存在，请更换！`);
    }
  }

  const payload: Partial<ProjectRecord> = {
    ...cleaned,
    updated_at: new Date().toISOString(),
  };

  if (cleaned.status === 'published' && !cleaned.published_at) {
    payload.published_at = new Date().toISOString();
  }

  const guarded = hasOptimisticExpectation(options);
  let query = supabase
    .from('projects')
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
  return data as ProjectRecord;
}

export async function deleteProject(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法删除项目。');
  }

  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function updateProjectStatus(id: string, status: ContentStatus): Promise<void> {
  await updateProject(id, {
    status,
    published_at: status === 'published' ? new Date().toISOString() : null,
  });
}
