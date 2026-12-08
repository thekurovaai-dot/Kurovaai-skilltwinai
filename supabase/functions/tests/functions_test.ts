// Unit tests for shared Edge Function logic.
//   cd supabase/functions && deno test --allow-read --allow-env tests/
import nodeAssert from 'node:assert/strict';

const assert = (cond: unknown, msg?: string) => nodeAssert.ok(cond, msg);
const assertEquals = (actual: unknown, expected: unknown, msg?: string) => nodeAssert.deepStrictEqual(actual, expected, msg);
const assertStringIncludes = (actual: string, expected: string) => nodeAssert.ok(actual.includes(expected), `expected "${actual.slice(0, 200)}" to include "${expected}"`);
// deno-lint-ignore no-explicit-any
async function assertRejects<E = Error>(fn: () => Promise<unknown>, ErrorClass?: new (...args: any[]) => E): Promise<E> {
  try {
    await fn();
  } catch (e) {
    if (ErrorClass) nodeAssert.ok(e instanceof ErrorClass, `expected ${ErrorClass.name}, got ${e}`);
    return e as E;
  }
  throw new Error('Expected promise to reject');
}
import { extractResumeText, normalizeText } from '../_shared/resume-text.ts';
import { generateStructured, runWithTools } from '../_shared/openai.ts';
import { HttpError } from '../_shared/http.ts';
import { apiKey } from '../_shared/supabase.ts';
import { assessmentSchema, resumeSchema, roadmapSchema, simulationSchema } from '../_shared/schemas.ts';

const fixture = (name: string) => Deno.readFile(new URL(`./fixtures/${name}`, import.meta.url));

Deno.test('extracts text from a PDF résumé, all pages', async () => {
  const text = await extractResumeText(await fixture('resume.pdf'), 'application/pdf');
  assertStringIncludes(text, 'Priya Raman');
  assertStringIncludes(text, 'Power BI');
  assertStringIncludes(text, 'cohort retention');
});

Deno.test('extracts text from a DOCX résumé and decodes entities', async () => {
  const text = await extractResumeText(
    await fixture('resume.docx'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
  assertStringIncludes(text, 'Arjun Mehta');
  assertStringIncludes(text, 'React & TypeScript');
  assertStringIncludes(text, '<fast>');
});

Deno.test('normalises plain text', async () => {
  const text = await extractResumeText(await fixture('resume.txt'), 'text/plain');
  assertEquals(text.includes('\r'), false);
  assertEquals(text.includes('\n\n\n'), false);
  assertEquals(normalizeText('a  \t b\n\n\n\nc'), 'a b\n\nc');
});

Deno.test('rejects unsupported file types', async () => {
  await assertRejects(() => extractResumeText(new Uint8Array([1, 2]), 'image/png'));
});

// Strict structured-output schemas: every object lists all keys as required
function assertStrict(schema: Record<string, unknown>, path = '$') {
  if (schema.type === 'object') {
    const props = Object.keys((schema.properties ?? {}) as Record<string, unknown>);
    assertEquals(schema.additionalProperties, false, `${path} must set additionalProperties: false`);
    assertEquals([...(schema.required as string[])].sort(), props.sort(), `${path} must require every property`);
    for (const [k, v] of Object.entries(schema.properties as Record<string, Record<string, unknown>>)) assertStrict(v, `${path}.${k}`);
  }
  if (schema.type === 'array') assertStrict(schema.items as Record<string, unknown>, `${path}[]`);
}
Deno.test('structured output schemas are strict-mode compatible', () => {
  for (const s of [assessmentSchema, simulationSchema, roadmapSchema, resumeSchema]) assertStrict(s);
});

// ---------------------------------------------------------------------------
// Responses API client, against a stubbed fetch
// ---------------------------------------------------------------------------
type Captured = { url: string; body: Record<string, unknown> };

function stubFetch(responses: Array<{ status?: number; body: unknown }>, captured: Captured[]): typeof fetch {
  let i = 0;
  return ((url: string, init?: RequestInit) => {
    captured.push({ url, body: JSON.parse(String(init?.body ?? '{}')) });
    const r = responses[Math.min(i++, responses.length - 1)]!;
    return Promise.resolve(new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'Content-Type': 'application/json' } }));
  }) as typeof fetch;
}

const message = (text: string) => ({ type: 'message', id: 'msg_1', role: 'assistant', content: [{ type: 'output_text', text, annotations: [] }] });

Deno.test('generateStructured sends a strict json_schema and parses the answer', async () => {
  Deno.env.set('OPENAI_API_KEY', 'test-key');
  Deno.env.set('OPENAI_MODEL', 'gpt-test');
  const captured: Captured[] = [];
  const fetchImpl = stubFetch([{ body: { id: 'r1', status: 'completed', model: 'gpt-test', output: [message('{"ok":true}')] } }], captured);
  const { data, model } = await generateStructured<{ ok: boolean }>({
    instructions: 'SYSTEM',
    input: [{ role: 'user', content: 'hi' }],
    name: 'test',
    schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    fetchImpl,
  });
  assertEquals(data.ok, true);
  assertEquals(model, 'gpt-test');
  const sent = captured[0]!;
  assertEquals(sent.url, 'https://api.openai.com/v1/responses');
  assertEquals(sent.body.model, 'gpt-test');
  assertEquals(sent.body.store, false);
  const input = sent.body.input as { role: string; content: string }[];
  assertEquals(input[0], { role: 'developer', content: 'SYSTEM' });
  const format = (sent.body.text as { format: Record<string, unknown> }).format;
  assertEquals(format.type, 'json_schema');
  assertEquals(format.strict, true);
  assertEquals('temperature' in sent.body, false);
});

Deno.test('runWithTools executes tool calls and replays them with outputs', async () => {
  Deno.env.set('OPENAI_API_KEY', 'test-key');
  const captured: Captured[] = [];
  const fetchImpl = stubFetch(
    [
      {
        body: {
          id: 'r1',
          status: 'completed',
          model: 'gpt-test',
          output: [
            { type: 'reasoning', id: 'rs_1', encrypted_content: 'enc', summary: [] },
            { type: 'function_call', id: 'fc_1', call_id: 'call_A', name: 'get_skill_gaps', arguments: '{"occupation_slug":"data-analyst"}' },
          ],
        },
      },
      { body: { id: 'r2', status: 'completed', model: 'gpt-test', output: [message('You are 62% ready.')] } },
    ],
    captured,
  );
  let toolArgs: Record<string, unknown> | null = null;
  const result = await runWithTools({
    instructions: 'SYSTEM',
    input: [{ role: 'user', content: 'How ready am I?' }],
    tools: [
      {
        name: 'get_skill_gaps',
        description: 'gaps',
        parameters: { type: 'object', properties: { occupation_slug: { type: 'string' } }, required: ['occupation_slug'], additionalProperties: false },
        handler: (args) => {
          toolArgs = args;
          return Promise.resolve({ readiness_percent: 62 });
        },
      },
    ],
    fetchImpl,
  });
  assertEquals(result.text, 'You are 62% ready.');
  assertEquals(toolArgs, { occupation_slug: 'data-analyst' });
  assertEquals(result.toolCalls.length, 1);
  assertEquals(captured.length, 2);
  const firstTools = captured[0]!.body.tools as { type: string; name: string; strict: boolean }[];
  assertEquals(firstTools[0]!.type, 'function');
  assertEquals(firstTools[0]!.strict, true);
  const replay = captured[1]!.body.input as Record<string, unknown>[];
  assert(replay.some((i) => i.type === 'reasoning' && i.encrypted_content === 'enc'), 'reasoning item replayed');
  assert(replay.some((i) => i.type === 'function_call' && i.call_id === 'call_A'), 'function call replayed');
  const out = replay.find((i) => i.type === 'function_call_output') as { call_id: string; output: string };
  assertEquals(out.call_id, 'call_A');
  assertEquals(JSON.parse(out.output), { readiness_percent: 62 });
});

Deno.test('missing API key produces a clear configuration error', async () => {
  Deno.env.delete('OPENAI_API_KEY');
  const err = await assertRejects(
    () => generateStructured({ instructions: 's', input: [], name: 'x', schema: {}, fetchImpl: stubFetch([{ body: {} }], []) }),
    HttpError,
  );
  assertEquals(err.code, 'ai_not_configured');
  assertStringIncludes(err.message, 'OPENAI_API_KEY');
});

Deno.test('provider errors map to helpful codes', async () => {
  Deno.env.set('OPENAI_API_KEY', 'bad');
  const auth = await assertRejects(
    () => generateStructured({ instructions: 's', input: [], name: 'x', schema: {}, fetchImpl: stubFetch([{ status: 401, body: { error: { message: 'bad key' } } }], []) }),
    HttpError,
  );
  assertEquals(auth.code, 'ai_auth_failed');
  const busy = await assertRejects(
    () => generateStructured({ instructions: 's', input: [], name: 'x', schema: {}, fetchImpl: stubFetch([{ status: 429, body: {} }], []) }),
    HttpError,
  );
  assertEquals(busy.code, 'ai_busy');
  const refusal = await assertRejects(
    () =>
      generateStructured({
        instructions: 's',
        input: [],
        name: 'x',
        schema: {},
        fetchImpl: stubFetch([{ body: { id: 'r', status: 'completed', model: 'm', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] } }], []),
      }),
    HttpError,
  );
  assertEquals(refusal.code, 'ai_refused');
});

// ---------------------------------------------------------------------------
// Supabase API key resolution (new JSON dictionaries vs legacy variables)
// ---------------------------------------------------------------------------

const fakeEnv = (vars: Record<string, string>) => (name: string) => vars[name];

Deno.test('prefers the new publishable/secret key dictionaries', () => {
  const env = fakeEnv({
    SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_new' }),
    SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_new' }),
    SUPABASE_ANON_KEY: 'legacy-anon',
    SUPABASE_SERVICE_ROLE_KEY: 'legacy-service',
  });
  assertEquals(apiKey('publishable', env), 'sb_publishable_new');
  assertEquals(apiKey('secret', env), 'sb_secret_new');
});

Deno.test('falls back to legacy keys and to the first named key', () => {
  assertEquals(apiKey('publishable', fakeEnv({ SUPABASE_ANON_KEY: 'legacy-anon' })), 'legacy-anon');
  assertEquals(apiKey('secret', fakeEnv({ SUPABASE_SECRET_KEYS: JSON.stringify({ backend: 'sb_secret_b' }) })), 'sb_secret_b');
  assertEquals(apiKey('secret', fakeEnv({ SUPABASE_SECRET_KEYS: 'not json', SUPABASE_SERVICE_ROLE_KEY: 'legacy' })), 'legacy');
});

Deno.test('missing keys produce a configuration error', async () => {
  const err = await assertRejects(async () => apiKey('secret', fakeEnv({})), HttpError);
  assertEquals(err.code, 'server_misconfigured');
});

Deno.test('CORS allows the x-region header that supabase-js adds for a pinned region', async () => {
  const { corsHeaders } = await import('../_shared/http.ts');
  const preflight = new Request('https://example.test/functions/v1/x', {
    method: 'OPTIONS',
    headers: {
      origin: 'https://deploy-preview-1--kurova-ai.netlify.app',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'apikey,authorization,content-type,x-client-info,x-region',
    },
  });
  const allowed = corsHeaders(preflight)['Access-Control-Allow-Headers']!.toLowerCase();
  for (const h of ['apikey', 'authorization', 'content-type', 'x-client-info', 'x-region']) assert(allowed.includes(h), h);
  // Without a preflight list, the defaults still include x-region.
  const plain = corsHeaders(new Request('https://example.test/'))['Access-Control-Allow-Headers']!;
  assert(plain.includes('x-region'));
  // Malformed header lists are not echoed back.
  const odd = new Request('https://example.test/', { headers: { 'access-control-request-headers': 'x-a;<script>' } });
  assertEquals(corsHeaders(odd)['Access-Control-Allow-Headers'], plain);
});

Deno.test('Razorpay checkout signature: valid passes, tampered fails', async () => {
  const { verifyCheckoutSignature } = await import('../_shared/razorpay.ts');
  const secret = 'test_secret';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const raw = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('pay_123|sub_456'));
  const sig = Array.from(new Uint8Array(raw), (b) => b.toString(16).padStart(2, '0')).join('');
  assert(await verifyCheckoutSignature('pay_123', 'sub_456', sig, secret));
  assert(!(await verifyCheckoutSignature('pay_123', 'sub_999', sig, secret)));
  assert(!(await verifyCheckoutSignature('pay_123', 'sub_456', sig, 'other_secret')));
});

Deno.test('Razorpay webhook signature covers the raw body', async () => {
  const { verifyWebhookSignature } = await import('../_shared/razorpay.ts');
  const body = '{"event":"subscription.charged"}';
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('whsec'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))), (b) => b.toString(16).padStart(2, '0')).join('');
  assert(await verifyWebhookSignature(body, sig, 'whsec'));
  assert(!(await verifyWebhookSignature(body + ' ', sig, 'whsec')));
});

Deno.test('Razorpay status maps to ours; a future start is a trial', async () => {
  const { mapStatus } = await import('../_shared/razorpay.ts');
  const now = 1_800_000_000;
  assertEquals(mapStatus({ status: 'created', start_at: null }, now), 'incomplete');
  assertEquals(mapStatus({ status: 'authenticated', start_at: now + 86400 }, now), 'trialing');
  assertEquals(mapStatus({ status: 'authenticated', start_at: null }, now), 'active');
  assertEquals(mapStatus({ status: 'active', start_at: null }, now), 'active');
  assertEquals(mapStatus({ status: 'halted', start_at: null }, now), 'past_due');
  assertEquals(mapStatus({ status: 'cancelled', start_at: null }, now), 'canceled');
  assertEquals(mapStatus({ status: 'completed', start_at: null }, now), 'expired');
});

Deno.test('Billing reports clearly when Razorpay keys are missing', async () => {
  const { razorpayConfig } = await import('../_shared/razorpay.ts');
  let code = '';
  try {
    razorpayConfig(() => undefined);
  } catch (e) {
    code = (e as { code: string }).code;
  }
  assertEquals(code, 'billing_not_configured');
  assertEquals(razorpayConfig((n) => (n === 'RAZORPAY_KEY_ID' ? 'rzp_live_x' : 'y')).mode, 'live');
  assertEquals(razorpayConfig((n) => (n === 'RAZORPAY_KEY_ID' ? 'rzp_test_x' : 'y')).mode, 'test');
});
