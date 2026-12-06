import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { env, isSupabaseConfigured, missingEnvVars } from './env';

export type Supa = SupabaseClient<Database>;

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export const supabase: Supa | null = isSupabaseConfigured
  ? createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

export const configurationMessage = `Supabase is not configured. Set ${missingEnvVars.join(' and ')} in your environment and rebuild.`;

/** Returns the client or throws a clear configuration error. */
export function db(): Supa {
  if (!supabase) throw new ConfigurationError(configurationMessage);
  return supabase;
}

/** Unwraps a Supabase response, throwing its error with a readable message. */
export function must<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  if (res.data === null || res.data === undefined) throw new Error('No data returned.');
  return res.data as NonNullable<T>;
}
