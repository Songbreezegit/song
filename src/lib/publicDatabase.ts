import { PostgrestClient } from '@supabase/postgrest-js';
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from './supabaseConfig';

// The portfolio only reads published data and records anonymous events.
// Session management, storage and realtime belong to the lazy admin bundle.
function createPublicDatabase() {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return null;
  const headers: Record<string, string> = { apikey: supabaseAnonKey };
  // Legacy anon JWTs also serve as bearer tokens. Publishable keys do not.
  if (!supabaseAnonKey.startsWith('sb_')) headers.Authorization = `Bearer ${supabaseAnonKey}`;
  return new PostgrestClient(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1`, { headers });
}

export const publicDatabase = createPublicDatabase();
