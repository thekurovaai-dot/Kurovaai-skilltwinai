/**
 * Public (browser-safe) configuration. Only values prefixed with VITE_ are
 * ever bundled. Secrets such as OPENAI_API_KEY or the Supabase service-role
 * key live in Supabase Edge Function secrets and are never read here.
 */
export const env = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '',
  // The publishable key (sb_publishable_...) is preferred; the legacy anon key still works.
  supabaseAnonKey: ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined)?.trim() ?? '',
  /** Edge Function region, e.g. ap-south-1. Empty = Supabase routes to the nearest region. */
  functionsRegion: (import.meta.env.VITE_SUPABASE_FUNCTIONS_REGION as string | undefined)?.trim() ?? '',
  routerMode: (import.meta.env.VITE_ROUTER_MODE as string | undefined) === 'hash' ? 'hash' : 'browser',
} as const;

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);

export const missingEnvVars: string[] = [
  !env.supabaseUrl && 'VITE_SUPABASE_URL',
  !env.supabaseAnonKey && 'VITE_SUPABASE_PUBLISHABLE_KEY',
].filter(Boolean) as string[];

/** Absolute URL for auth redirects (email verification, password reset). */
export function appUrl(path: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const base = typeof window !== 'undefined' ? window.location.pathname.replace(/[^/]*$/, '') : '/';
  if (env.routerMode === 'hash') return `${origin}${base}#${path}`;
  return `${origin}${path}`;
}
