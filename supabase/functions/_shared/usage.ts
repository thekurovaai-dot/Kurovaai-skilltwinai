import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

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
    throw new HttpError(429, 'limit_reached', `You have used all ${row?.quota ?? 0} ${labels[feature]} for today. The limit resets at midnight UTC.`, {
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

/** Runs `work` with metering: consume first, refund if `work` throws. */
export async function metered<T>(admin: SupabaseClient, userId: string, feature: Feature, work: () => Promise<T>): Promise<T> {
  await consumeUsage(admin, userId, feature);
  try {
    return await work();
  } catch (err) {
    await refundUsage(admin, userId, feature);
    throw err;
  }
}
