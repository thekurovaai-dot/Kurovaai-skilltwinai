// OpenAI Responses API client for SkillTwin AI.
//
// - Structured outputs use `text.format` with a strict JSON Schema.
// - Tool calling uses function tools; the loop is stateless (`store: false`)
//   and replays encrypted reasoning items so context is preserved.
// - System instructions are sent as the first `developer` message, which is
//   what GPT-6.2+ models expect for cacheable instructions.
import { HttpError } from './http.ts';

const API_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_MODEL = 'gpt-6.2-sol';
const TIMEOUT_MS = 110_000;

export type JsonSchema = Record<string, unknown>;

export type InputItem =
  | { role: 'developer' | 'user' | 'assistant'; content: string }
  | { type: 'function_call_output'; call_id: string; output: string }
  | Record<string, unknown>;

export type FunctionTool = {
  name: string;
  description: string;
  parameters: JsonSchema;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
};

type OutputItem = {
  type: string;
  id?: string;
  role?: string;
  name?: string;
  call_id?: string;
  arguments?: string;
  content?: { type: string; text?: string; refusal?: string }[];
};

type ResponseBody = {
  id: string;
  status: 'completed' | 'incomplete' | 'failed' | 'in_progress' | string;
  model: string;
  output: OutputItem[];
  incomplete_details?: { reason?: string } | null;
  error?: { message?: string } | null;
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
};

export function model(): string {
  return Deno.env.get('OPENAI_MODEL') || DEFAULT_MODEL;
}

function apiKey(): string {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) {
    throw new HttpError(
      503,
      'ai_not_configured',
      'AI is not configured on the server. Set the OPENAI_API_KEY secret for Edge Functions (supabase secrets set OPENAI_API_KEY=...).',
    );
  }
  return key;
}

/** Collects token counts across the model calls of one metered request. */
export type UsageMeter = { calls: number; inputTokens: number; outputTokens: number; model: string | null };
export const newMeter = (): UsageMeter => ({ calls: 0, inputTokens: 0, outputTokens: 0, model: null });

async function callResponses(payload: Record<string, unknown>, fetchImpl: typeof fetch = fetch, meter?: UsageMeter): Promise<ResponseBody> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetchImpl(API_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    throw new HttpError(504, 'ai_timeout', aborted ? 'The AI took too long to respond. Try again.' : 'Could not reach the AI provider. Try again.');
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body?.error?.message ?? '';
    } catch {
      /* ignore */
    }
    console.error('OpenAI error', res.status, detail);
    if (res.status === 401 || res.status === 403) {
      throw new HttpError(503, 'ai_auth_failed', 'The AI provider rejected the server API key. Check the OPENAI_API_KEY secret.');
    }
    if (res.status === 404 || (res.status === 400 && /model/i.test(detail))) {
      throw new HttpError(503, 'ai_model_unavailable', `The configured AI model "${model()}" is not available. Set OPENAI_MODEL to a model your key can use.`);
    }
    if (res.status === 429) throw new HttpError(503, 'ai_busy', 'The AI provider is busy right now. Try again in a minute.');
    throw new HttpError(502, 'ai_error', 'The AI provider returned an error. Try again.');
  }

  const body = (await res.json()) as ResponseBody;
  if (meter) {
    meter.calls += 1;
    meter.inputTokens += body.usage?.input_tokens ?? 0;
    meter.outputTokens += body.usage?.output_tokens ?? 0;
    meter.model = body.model ?? meter.model;
  }
  if (body.status === 'failed') throw new HttpError(502, 'ai_error', body.error?.message ?? 'The AI could not complete this request.');
  return body;
}

export function outputText(body: ResponseBody): string {
  const parts: string[] = [];
  for (const item of body.output ?? []) {
    if (item.type !== 'message') continue;
    for (const c of item.content ?? []) {
      if (c.type === 'refusal') throw new HttpError(422, 'ai_refused', c.refusal || 'The AI declined this request.');
      if (c.type === 'output_text' && c.text) parts.push(c.text);
    }
  }
  return parts.join('');
}

type BaseOptions = {
  instructions: string;
  input: InputItem[];
  maxOutputTokens?: number;
  effort?: 'low' | 'medium' | 'high';
  fetchImpl?: typeof fetch;
  /** Token counts of every model call are added here (for cost tracking). */
  meter?: UsageMeter;
};

function basePayload(opts: BaseOptions) {
  return {
    model: model(),
    input: [{ role: 'developer', content: opts.instructions }, ...opts.input],
    reasoning: { effort: opts.effort ?? (Deno.env.get('OPENAI_REASONING_EFFORT') as 'low' | 'medium' | 'high' | undefined) ?? 'low' },
    max_output_tokens: opts.maxOutputTokens ?? 6000,
    store: false,
    include: ['reasoning.encrypted_content'],
  };
}

/** One request whose answer must match `schema`. Returns the parsed object. */
export async function generateStructured<T>(opts: BaseOptions & { name: string; schema: JsonSchema }): Promise<{ data: T; model: string }> {
  const body = await callResponses(
    {
      ...basePayload(opts),
      text: { format: { type: 'json_schema', name: opts.name, schema: opts.schema, strict: true } },
    },
    opts.fetchImpl,
    opts.meter,
  );
  if (body.status === 'incomplete') {
    throw new HttpError(502, 'ai_incomplete', `The AI response was cut short (${body.incomplete_details?.reason ?? 'unknown reason'}). Try again.`);
  }
  const text = outputText(body);
  try {
    return { data: JSON.parse(text) as T, model: body.model };
  } catch {
    throw new HttpError(502, 'ai_bad_output', 'The AI returned an unreadable answer. Try again.');
  }
}

export type ToolTrace = { name: string; arguments: Record<string, unknown> };

/**
 * Runs a conversation turn with function tools. The model may call tools up
 * to `maxRounds` times before it must answer in text.
 */
export async function runWithTools(
  opts: BaseOptions & { tools: FunctionTool[]; maxRounds?: number },
): Promise<{ text: string; model: string; toolCalls: ToolTrace[] }> {
  const tools = opts.tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: true }));
  const byName = new Map(opts.tools.map((t) => [t.name, t]));
  const input: InputItem[] = [...opts.input];
  const trace: ToolTrace[] = [];
  const maxRounds = opts.maxRounds ?? 4;

  for (let round = 0; round <= maxRounds; round++) {
    const allowTools = round < maxRounds;
    const body = await callResponses(
      {
        ...basePayload({ ...opts, input }),
        ...(allowTools ? { tools, tool_choice: 'auto', parallel_tool_calls: true } : {}),
      },
      opts.fetchImpl,
      opts.meter,
    );

    const calls = (body.output ?? []).filter((o) => o.type === 'function_call');
    if (calls.length === 0 || !allowTools) {
      const text = outputText(body).trim();
      if (!text) throw new HttpError(502, 'ai_empty', 'The AI returned an empty answer. Try again.');
      return { text, model: body.model, toolCalls: trace };
    }

    // Replay everything the model produced (reasoning + calls), then the results.
    input.push(...(body.output as unknown as InputItem[]));
    for (const call of calls) {
      const tool = byName.get(call.name ?? '');
      let args: Record<string, unknown> = {};
      try {
        args = call.arguments ? JSON.parse(call.arguments) : {};
      } catch {
        /* malformed args fall through to the tool's own validation */
      }
      trace.push({ name: call.name ?? 'unknown', arguments: args });
      let result: unknown;
      try {
        result = tool ? await tool.handler(args) : { error: `Unknown tool ${call.name}` };
      } catch (err) {
        result = { error: err instanceof Error ? err.message : 'Tool failed' };
      }
      input.push({ type: 'function_call_output', call_id: call.call_id ?? '', output: JSON.stringify(result) });
    }
  }
  throw new HttpError(502, 'ai_loop', 'The AI could not finish this answer. Try rephrasing.');
}
