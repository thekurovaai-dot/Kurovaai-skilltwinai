import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

function required(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new HttpError(500, 'server_misconfigured', `Missing server configuration: ${name}.`);
  return v;
}

/**
 * Reads a Supabase API key. New projects inject keys as JSON dictionaries
 * (`SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, keyed by name, e.g.
 * "default"); older projects inject the legacy single-value variables, which
 * stop working at the end of 2026. The new form wins when both exist.
 */
export function apiKey(kind: 'publishable' | 'secret', env: (name: string) => string | undefined = (n) => Deno.env.get(n)): string {
  const [dictName, legacyName] =
    kind === 'publishable' ? ['SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'] : ['SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'];
  const preferred = env(kind === 'publishable' ? 'SUPABASE_PUBLISHABLE_KEY_NAME' : 'SUPABASE_SECRET_KEY_NAME') || 'default';

  const dict = env(dictName);
  if (dict) {
    try {
      const keys = JSON.parse(dict) as Record<string, unknown>;
      const value = keys[preferred] ?? Object.values(keys).find((v) => typeof v === 'string' && v);
      if (typeof value === 'string' && value) return value;
    } catch {
      // fall through to the legacy variable
    }
  }
  const legacy = env(legacyName);
  if (legacy) return legacy;
  throw new HttpError(500, 'server_misconfigured', `Missing server configuration: ${dictName} or ${legacyName}.`);
}

/**
 * A client that acts as the calling user: every query is subject to Row Level
 * Security, so a function can never read or write another user's data.
 */
export async function userClient(req: Request): Promise<{ client: SupabaseClient; user: User }> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new HttpError(401, 'unauthenticated', 'Sign in to use this feature.');

  const client = createClient(required('SUPABASE_URL'), apiKey('publishable'), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'unauthenticated', 'Your session has expired. Sign in again.');
  return { client, user: data.user };
}

/** Secret-key client. Used only for usage metering, never for user data. */
export function adminClient(): SupabaseClient {
  return createClient(required('SUPABASE_URL'), apiKey('secret'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function dbError(context: string, error: { message: string } | null): asserts error is null {
  if (error) {
    console.error(context, error);
    throw new HttpError(500, 'database_error', `${context}: ${error.message}`);
  }
}
