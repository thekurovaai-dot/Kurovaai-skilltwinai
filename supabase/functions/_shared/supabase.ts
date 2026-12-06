import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

function env(...names: string[]): string {
  for (const n of names) {
    const v = Deno.env.get(n);
    if (v) return v;
  }
  throw new HttpError(500, 'server_misconfigured', `Missing server configuration: ${names[0]}.`);
}

/**
 * A client that acts as the calling user: every query is subject to Row Level
 * Security, so a function can never read or write another user's data.
 */
export async function userClient(req: Request): Promise<{ client: SupabaseClient; user: User }> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new HttpError(401, 'unauthenticated', 'Sign in to use this feature.');

  const client = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'unauthenticated', 'Your session has expired. Sign in again.');
  return { client, user: data.user };
}

/** Service-role client. Used only for usage metering, never for user data. */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function dbError(context: string, error: { message: string } | null): asserts error is null {
  if (error) {
    console.error(context, error);
    throw new HttpError(500, 'database_error', `${context}: ${error.message}`);
  }
}
