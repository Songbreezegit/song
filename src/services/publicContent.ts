import { publicDatabase } from '../lib/publicDatabase';
import { fallbackSettings, normalizeSiteSettings } from '../lib/siteSettings';
import type { Article, Project } from '../data/portfolioData';
import {
  articleRecordToUiModel, projectRecordToUiModel,
  type ArticleRecord, type ProjectRecord, type SiteSettingsRecord,
} from '../types/database';

export async function fetchPublishedProjects(): Promise<Project[]> {
  if (!publicDatabase) return (await import('../data/samplePortfolio')).PROJECTS;
  const { data, error } = await publicDatabase
    .from('projects').select('*').eq('status', 'published')
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  if (error) throw error;
  return ((data || []) as ProjectRecord[]).map(projectRecordToUiModel);
}

export async function fetchPublishedArticles(): Promise<Article[]> {
  if (!publicDatabase) return (await import('../data/samplePortfolio')).ARTICLES;
  const { data, error } = await publicDatabase
    .from('articles').select('*').eq('status', 'published')
    .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
  if (error) throw error;
  return ((data || []) as ArticleRecord[]).map(articleRecordToUiModel);
}

export async function fetchSiteSettings(): Promise<SiteSettingsRecord | null> {
  if (!publicDatabase) return fallbackSettings();
  const { data, error } = await publicDatabase.from('site_settings')
    .select('*').eq('id', 'default').maybeSingle();
  if (error) throw error;
  return data ? normalizeSiteSettings(data as SiteSettingsRecord) : null;
}
