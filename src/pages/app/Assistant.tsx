import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { MessageSquare, Plus, SendHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { useConversations, useDeleteConversation, useMessages, useSendMessage, type ApiError } from '@/features/skilltwin/api';
import type { ToolTrace } from '@/features/skilltwin/types';
import { cn, errorMessage, formatRelative } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { PageHeader } from '@/components/skilltwin/Kit';

const Markdown = lazy(() => import('react-markdown'));

const starters = [
  'Which of my skills should I improve first for my target role?',
  'How far along is my roadmap, and what should I do this week?',
  'Compare data analyst and business analyst for someone like me.',
  'How should I describe my experience in an interview?',
];

const toolText: Record<string, string> = {
  get_skill_gaps: 'Checked your skill gaps',
  search_occupations: 'Searched the career catalog',
  get_roadmap_progress: 'Read your roadmap',
  get_latest_assessment: 'Read your latest assessment',
};

export default function Assistant() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const conversations = useConversations();
  const messages = useMessages(conversationId);
  const send = useSendMessage();
  const resetSend = send.reset;
  const remove = useDeleteConversation();
  const [draft, setDraft] = useState('');
  const [pendingText, setPendingText] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const current = conversations.data?.find((c) => c.id === conversationId);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.data?.length, pendingText]);

  useEffect(() => {
    setPendingText(null);
    resetSend();
    inputRef.current?.focus();
  }, [conversationId, resetSend]);

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    if (message.length > 4000) return toast({ tone: 'error', title: 'That message is too long', body: 'Keep it under 4,000 characters.' });
    setPendingText(message);
    setDraft('');
    send.mutate(
      { conversation_id: conversationId, message },
      {
        onSuccess: (res) => {
          setPendingText(null);
          if (res.conversation_id !== conversationId) navigate(`/app/assistant/${res.conversation_id}`, { replace: !conversationId });
        },
        onError: () => setDraft(message),
      },
    );
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit(draft);
    }
  };

  const thread = messages.data ?? [];
  const empty = !conversationId && !pendingText;

  return (
    <>
      <PageHeader title="AI career assistant" description="Ask anything about your career. The assistant knows your profile, skills and roadmap." />

      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <Button variant="secondary" className="w-full" icon={<Plus className="size-4" />} onClick={() => navigate('/app/assistant')}>
            New conversation
          </Button>
          <nav aria-label="Conversations" className="mt-4">
            {conversations.isPending ? (
              <PanelSkeleton rows={4} />
            ) : conversations.isError ? (
              <ErrorState error={conversations.error} onRetry={() => conversations.refetch()} />
            ) : (conversations.data ?? []).length === 0 ? (
              <p className="px-2 text-sm text-mist">Your conversations will appear here.</p>
            ) : (
              <ul className="max-h-[50vh] space-y-0.5 overflow-y-auto scrollbar-thin lg:max-h-[65vh]">
                {(conversations.data ?? []).map((c) => (
                  <li key={c.id} className="group relative">
                    <Link
                      to={`/app/assistant/${c.id}`}
                      aria-current={c.id === conversationId ? 'page' : undefined}
                      className={cn('block rounded-md py-2 pl-3 pr-9 text-sm', c.id === conversationId ? 'bg-white/[0.06] text-ink' : 'text-fog hover:bg-white/[0.03] hover:text-ink')}
                    >
                      <span className="block truncate">{c.title}</span>
                      <span className="text-xs text-mist">{formatRelative(c.last_message_at)}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        remove.mutate(c.id, {
                          onSuccess: () => {
                            toast({ tone: 'info', title: 'Conversation deleted' });
                            if (c.id === conversationId) navigate('/app/assistant');
                          },
                          onError: (e) => toast({ tone: 'error', title: 'Could not delete the conversation', body: errorMessage(e) }),
                        })
                      }
                      className="absolute right-1.5 top-2 rounded-sm p-1.5 text-mist opacity-0 transition-opacity hover:bg-white/5 hover:text-danger focus:opacity-100 group-hover:opacity-100"
                      aria-label={`Delete conversation “${c.title}”`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>
        </aside>

        <section className="flex min-h-[60vh] flex-col rounded-lg border border-line bg-surface/60" aria-label={current?.title ?? 'New conversation'}>
          <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7" aria-live="polite">
            {empty && (
              <div className="flex h-full flex-col justify-center">
                <Sparkles className="size-6 text-lumen" aria-hidden />
                <h2 className="mt-4 font-display text-2xl font-medium">What would you like to work on?</h2>
                <p className="mt-2 max-w-md text-sm text-fog">Try one of these, or ask your own question.</p>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {starters.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => submit(s)}
                        className="h-full w-full rounded-md border border-line-strong px-4 py-3 text-left text-sm text-white/85 transition-colors hover:border-lumen/50 hover:bg-lumen/[0.06]"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {conversationId && messages.isPending && <PanelSkeleton rows={5} />}
            {conversationId && messages.isError && <ErrorState error={messages.error} onRetry={() => messages.refetch()} />}

            {thread.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-lg rounded-br-sm bg-ember/15 px-4 py-2.5 text-sm text-white/90">{m.content}</p>
                </div>
              ) : (
                <div key={m.id} className="flex gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-lumen/15" aria-hidden>
                    <Sparkles className="size-3.5 text-lumen" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {Array.isArray(m.tool_calls) && m.tool_calls.length > 0 && (
                      <p className="mb-2 flex flex-wrap gap-1.5">
                        {[...new Set((m.tool_calls as unknown as ToolTrace[]).map((t) => t.name))].map((n) => (
                          <span key={n} className="rounded-full border border-lumen/25 px-2 py-0.5 text-[11px] text-lumen-soft">
                            {toolText[n] ?? n}
                          </span>
                        ))}
                      </p>
                    )}
                    <div className="prose-ai">
                      <Suspense fallback={<p className="whitespace-pre-wrap">{m.content}</p>}>
                        <Markdown
                          components={{
                            a: ({ href, children }) => (
                              <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                                {children}
                              </a>
                            ),
                          }}
                        >
                          {m.content}
                        </Markdown>
                      </Suspense>
                    </div>
                  </div>
                </div>
              ),
            )}

            {pendingText && (
              <>
                {!thread.some((m) => m.role === 'user' && m.content === pendingText && Date.now() - new Date(m.created_at).getTime() < 60_000) && (
                  <div className="flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-wrap rounded-lg rounded-br-sm bg-ember/15 px-4 py-2.5 text-sm text-white/90">{pendingText}</p>
                  </div>
                )}
                {send.isPending && (
                  <div className="flex items-center gap-3 text-sm text-fog">
                    <span className="flex size-7 items-center justify-center rounded-full bg-lumen/15" aria-hidden>
                      <Sparkles className="size-3.5 animate-pulse text-lumen" />
                    </span>
                    Thinking
                    <span className="inline-block h-4 w-px animate-caret bg-lumen" aria-hidden />
                  </div>
                )}
              </>
            )}
            {send.isError && (
              <Notice tone="warn">
                {(send.error as ApiError).code === 'limit_reached' ? errorMessage(send.error) : `Your message was not answered: ${errorMessage(send.error)}`}
              </Notice>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={onSubmit} className="border-t border-line p-3 sm:p-4">
            <div className="flex items-end gap-2 rounded-md border border-line-strong bg-void/60 p-2 focus-within:border-lumen/60">
              <label htmlFor="assistant-input" className="sr-only">
                Message the assistant
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                maxLength={4000}
                placeholder="Ask about your career…"
                className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-ink placeholder:text-mist focus:outline-none"
              />
              <Button type="submit" variant="ai" size="sm" loading={send.isPending} disabled={!draft.trim()} aria-label="Send message" icon={<SendHorizontal className="size-4" />}>
                Send
              </Button>
            </div>
            <p className="mt-2 px-1 text-[11px] text-mist">
              <MessageSquare className="mr-1 inline size-3" aria-hidden />
              AI answers can be wrong. Check important decisions. Enter to send, Shift+Enter for a new line.
            </p>
          </form>
        </section>
      </div>
    </>
  );
}
