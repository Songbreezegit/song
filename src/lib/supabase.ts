import { createClient } from '@supabase/supabase-js';

import { supabaseUrl, supabaseAnonKey, isSupabaseConfigured } from './supabaseConfig';
export { isSupabaseConfigured };

// Fallback dummy credentials when not configured so createClient does not throw synchronously
const safeUrl = isSupabaseConfigured ? supabaseUrl! : 'https://placeholder.supabase.co';
const safeKey = isSupabaseConfigured ? supabaseAnonKey! : 'placeholder-anon-key';

export const supabase = createClient(safeUrl, safeKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
