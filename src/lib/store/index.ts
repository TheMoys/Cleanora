import { LocalJsonStore } from '@/lib/store/local-store';
import { SupabaseStore } from '@/lib/store/supabase-store';
import type { DataStore } from '@/lib/store/types';

let cachedStore: DataStore | null = null;

export function getStore(): DataStore {
  if (cachedStore) return cachedStore;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey) {
    cachedStore = new SupabaseStore(supabaseUrl, serviceKey);
  } else {
    cachedStore = new LocalJsonStore();
  }
  return cachedStore;
}

export function getStorageMode(): 'supabase' | 'local' {
  return getStore().getMode();
}
