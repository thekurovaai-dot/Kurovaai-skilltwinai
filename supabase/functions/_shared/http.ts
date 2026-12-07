// Shared HTTP helpers for SkillTwin AI Edge Functions.

export class HttpError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function allowedOrigin(req: Request): string {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') ?? '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.includes('*')) return '*';
  const origin = req.headers.get('origin') ?? '';
  return configured.includes(origin) ? origin : configured[0] ?? '';
}

/**
 * Headers supabase-js sends with functions.invoke. `x-region` is added when a
 * function region is pinned (the site pins ap-south-1); without it here the
 * browser blocks every call after the preflight.
 */
const DEFAULT_ALLOWED_HEADERS = 'authorization, x-client-info, apikey, content-type, x-region, x-supabase-api-version';

export function corsHeaders(req: Request): Record<string, string> {
  // Echo the headers a preflight asks for, so a newer client header never
  // breaks the site again. Access is still decided by the user's session.
  const requested = req.headers.get('access-control-request-headers');
  const allowHeaders = requested && /^[a-z0-9\-_, ]+$/i.test(requested) ? requested : DEFAULT_ALLOWED_HEADERS;
  return {
    'Access-Control-Allow-Origin': allowedOrigin(req),
    'Access-Control-Allow-Headers': allowHeaders,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin, Access-Control-Request-Headers',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/**
 * Wraps a handler with CORS preflight, method checks, JSON parsing and
 * consistent error responses: { error: { code, message, ...details } }.
 */
export function serve(handler: (req: Request, body: unknown) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
    if (req.method !== 'POST') return json(req, { error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

    let body: unknown = {};
    try {
      const text = await req.text();
      body = text ? JSON.parse(text) : {};
    } catch {
      return json(req, { error: { code: 'invalid_json', message: 'Request body must be valid JSON.' } }, 400);
    }

    try {
      const result = await handler(req, body);
      return json(req, result);
    } catch (err) {
      if (err instanceof HttpError) {
        return json(req, { error: { code: err.code, message: err.message, ...(err.details ?? {}) } }, err.status);
      }
      console.error('Unhandled error', err);
      return json(req, { error: { code: 'internal_error', message: 'Something went wrong on our side. Try again.' } }, 500);
    }
  });
}

export function badRequest(message: string, details?: Record<string, unknown>): never {
  throw new HttpError(400, 'invalid_request', message, details);
}
