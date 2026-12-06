import { useEffect, useState } from 'react';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/utils';

type State = { status: 'working' } | { status: 'ready' } | { status: 'error'; message: string };

// One-time tokens must be redeemed once, even if React runs effects twice.
const inflight = new Map<string, Promise<void>>();

function readParams(): URLSearchParams {
  const merged = new URLSearchParams(window.location.search);
  // Hash routing (#/path?x=y) and implicit-flow fragments (#error=...)
  const hash = window.location.hash.replace(/^#\/?[^?]*\??/, '');
  new URLSearchParams(hash).forEach((v, k) => merged.set(k, v));
  new URLSearchParams(window.location.hash.slice(1)).forEach((v, k) => {
    if (!merged.has(k)) merged.set(k, v);
  });
  return merged;
}

/**
 * Completes an e-mail link (verification or password recovery).
 * Supports the PKCE `?code=` flow (exchanged automatically by supabase-js)
 * and the `?token_hash=&type=` flow (works across devices).
 */
export function useUrlAuth(): State {
  const [state, setState] = useState<State>({ status: 'working' });

  useEffect(() => {
    if (!supabase) {
      setState({ status: 'error', message: 'Authentication is not configured.' });
      return;
    }
    const client = supabase;
    let cancelled = false;
    const params = readParams();

    const run = async () => {
      const errorDescription = params.get('error_description');
      if (errorDescription) throw new Error(errorDescription.replace(/\+/g, ' '));

      const tokenHash = params.get('token_hash');
      const type = params.get('type') as EmailOtpType | null;
      if (tokenHash && type) {
        const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
        if (error) throw error;
      }

      const { data } = await client.auth.getSession();
      if (!data.session) {
        if (params.get('code')) {
          throw new Error('This link could not be completed in this browser. Open it on the device where you started, or request a new one.');
        }
        throw new Error('This link is invalid or has expired. Request a new one.');
      }
      // Remove tokens from the address bar.
      window.history.replaceState(null, '', window.location.pathname + (window.location.hash.startsWith('#/') ? window.location.hash.split('?')[0] : ''));
    };

    const key = window.location.href;
    let promise = inflight.get(key);
    if (!promise) {
      promise = run();
      inflight.set(key, promise);
    }
    promise
      .then(() => !cancelled && setState({ status: 'ready' }))
      .catch((err) => !cancelled && setState({ status: 'error', message: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
