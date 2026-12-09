import './storage-polyfill';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** False until real values are put in .env.local (or the EAS environment). */
export const isSupabaseConfigured =
  supabaseUrl.startsWith('https://') && supabaseKey.length > 0 && !supabaseKey.includes('REPLACE_ME');

// While web pages are pre-rendered on the server there is no localStorage.
const hasStorage = typeof localStorage !== 'undefined';

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://not-configured.supabase.co',
  isSupabaseConfigured ? supabaseKey : 'not-configured',
  {
    auth: {
      storage: hasStorage ? localStorage : undefined,
      autoRefreshToken: hasStorage,
      persistSession: hasStorage,
      detectSessionInUrl: false,
    },
  },
);

// Refresh the session only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
