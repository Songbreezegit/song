import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { validateSiteSettingsInput } from '../lib/contentValidation';
import { normalizeSiteSettings, fallbackSettings } from '../lib/siteSettings';
import type { SiteSettingsRecord } from '../types/database';

export async function fetchSiteSettings(): Promise<SiteSettingsRecord | null> {
  if (!isSupabaseConfigured) return fallbackSettings();

  const { data, error } = await supabase.from('site_settings')
    .select('*').eq('id', 'default').maybeSingle();
  if (error) throw error;
  return data ? normalizeSiteSettings(data as SiteSettingsRecord) : null;
}

export async function updateSiteSettings(
  settings: Partial<Omit<SiteSettingsRecord, 'id' | 'updated_at'>>
): Promise<SiteSettingsRecord> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase 未配置，无法保存站点设置。');
  }

  validateSiteSettingsInput(settings);
  const { data, error } = await supabase
    .from('site_settings')
    .upsert(
      {
        id: 'default',
        ...settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data as SiteSettingsRecord;
}
