import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';
import { newMeter, type UsageMeter } from './openai.ts';

export type Feature = 'ai_assessment' | 'ai_roadmap' | 'ai_assistant_message' | 'ai_resume_analysis' | 'ai_simulation_insight';

const labels: Record<Feature, string> = {
  ai_assessment: 'career assessments',
  ai_roadmap: 'roadmap generations',
  ai_assistant_message: 'assistant messages',
  ai_resume_analysis: 'résumé analyses',
  ai_simulation_insight: 'simulator insights',
};

/** Consumes one unit of a plan limit or throws 429 with the reset time. */
export async function consumeUsage(admin: SupabaseClient, userId: string, feature: Feature) {
  const { data, error } = await admin.rpc('consume_usage', { p_user_id: userId, p_feature: feature });
  if (error) throw new HttpError(500, 'usage_error', `Could not check your plan limits: ${error.message}`);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) {
    throw new HttpError(429, 'limit_reached', `You have used all ${row?.quota ?? 0} ${labels[feature]} on your plan this month. They reset on the 1st of next month, or upgrade your plan for more.`, {
      feature,
      used: row?.used ?? 0,
      quota: row?.quota ?? 0,
      resets_at: row?.resets_at ?? null,
    });
  }
  return { used: row.used as number, quota: row.quota as number, resets_at: row.resets_at as string };
}

/** Returns a unit when the AI call that consumed it failed. */
export async function refundUsage(admin: SupabaseClient, userId: string, feature: Feature) {
  const { error } = await admin.rpc('refund_usage', { p_user_id: userId, p_feature: feature });
  if (error) console.error('refund_usage failed', error);
}

/** Records the tokens one metered request used, so real AI cost per feature can be measured. */
async function logAiUsage(admin: SupabaseClient, userId: string, feature: Feature, meter: UsageMeter, succeeded: boolean) {
  if (!meter.calls) return;
  const { error } = await admin.from('ai_usage_log').insert({
    user_id: userId,
    feature,
    model: meter.model,
    calls: meter.calls,
    input_tokens: meter.inputTokens,
    output_tokens: meter.outputTokens,
    succeeded,
  });
  if (error) console.error('ai_usage_log insert failed', error);
}

/**
 * Runs `work` with metering: consume one credit first, refund it if `work`
 * throws. Pass `meter` to the model calls so their token use is logged.
 */
export async function metered<T>(admin: SupabaseClient, userId: string, feature: Feature, work: (meter: UsageMeter) => Promise<T>): Promise<T> {
  await consumeUsage(admin, userId, feature);
  const meter = newMeter();
  try {
    const result = await work(meter);
    await logAiUsage(admin, userId, feature, meter, true);
    return result;
  } catch (err) {
    await Promise.all([refundUsage(admin, userId, feature), logAiUsage(admin, userId, feature, meter, false)]);
    throw err;
  }
}
