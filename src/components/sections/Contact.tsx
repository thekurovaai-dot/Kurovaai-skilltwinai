import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import { db, supabase, configurationMessage } from '@/lib/supabase';
import { contactSchema, fieldErrors, type ContactInput } from '@/lib/validation';
import { site } from '@/lib/site';
import { errorMessage } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { Notice } from '@/components/ui/States';
import { SplitWords } from '@/components/ui/SplitWords';

const empty: ContactInput = { name: '', email: '', company: '', topic: 'general', message: '' };

export function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState<ContactInput>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: async (input: ContactInput) => {
      const { error } = await db()
        .from('contact_messages')
        .insert({
          name: input.name,
          email: input.email,
          company: input.company || null,
          topic: input.topic,
          message: input.message,
          user_id: user?.id ?? null,
        });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, input) => {
      setSentTo(input.email);
      setForm(empty);
    },
  });

  const set = <K extends keyof ContactInput>(key: K, value: ContactInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (honeypot) return; // bots fill hidden fields
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    send.mutate(parsed.data);
  };

  return (
    <section id="contact" data-stage="6" data-scene-name="Your move" data-scene-tone="52 211 153" className="relative py-28 md:py-40">
      <div data-shot className="container-k grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 data-split className="font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            <SplitWords text="Talk to us" />
          </h2>
          <p data-reveal className="mt-6 max-w-md text-lg leading-relaxed text-white/75">
            Questions about SkillTwin AI, partnerships, press or joining the team. Send a message and the Kurova team will reply by e-mail.
          </p>
          {site.contactEmail && (
            <p data-reveal className="mt-6 text-fog">
              Prefer e-mail?{' '}
              <a className="text-ink underline underline-offset-4 hover:text-ember" href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
            </p>
          )}
        </div>

        <div data-reveal data-wipe className="lg:col-span-6 lg:col-start-7">
          {sentTo ? (
            <div className="rounded-lg border border-success/25 bg-success/[0.06] p-8">
              <CircleCheck className="size-6 text-success" aria-hidden />
              <h3 className="mt-4 font-display text-2xl font-medium">Message sent</h3>
              <p className="mt-2 text-fog">Thanks for writing. We will reply to {sentTo}.</p>
              <Button variant="secondary" className="mt-6" onClick={() => setSentTo(null)}>
                Send another message
              </Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="grid gap-5 rounded-lg border border-line bg-surface/70 p-6 backdrop-blur-md sm:grid-cols-2 sm:p-8">
              <TextField label="Name" name="name" autoComplete="name" required value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} />
              <TextField
                label="E-mail"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                error={errors.email}
                onChange={(e) => set('email', e.target.value)}
              />
              <TextField label="Company" name="company" autoComplete="organization" value={form.company ?? ''} error={errors.company} onChange={(e) => set('company', e.target.value)} />
              <SelectField label="Topic" name="topic" value={form.topic} onChange={(e) => set('topic', e.target.value as ContactInput['topic'])}>
                <option value="general">General question</option>
                <option value="skilltwin">SkillTwin AI</option>
                <option value="partnership">Partnership</option>
                <option value="careers">Careers at Kurova</option>
                <option value="press">Press</option>
              </SelectField>
              <TextArea
                label="Message"
                name="message"
                required
                rows={5}
                wrapperClassName="sm:col-span-2"
                value={form.message}
                error={errors.message}
                onChange={(e) => set('message', e.target.value)}
              />
              <div className="hidden" aria-hidden>
                <label>
                  Leave this empty
                  <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                </label>
              </div>
              {!supabase && (
                <Notice tone="warn" className="sm:col-span-2">
                  {configurationMessage}
                </Notice>
              )}
              {send.isError && (
                <Notice tone="warn" className="sm:col-span-2">
                  The message was not sent: {errorMessage(send.error)}
                </Notice>
              )}
              <div className="flex items-center justify-between gap-4 sm:col-span-2">
                <p className="text-xs text-mist">
                  We use your details only to reply. See our{' '}
                  <Link to="/privacy" className="underline underline-offset-2 hover:text-ink">
                    privacy policy
                  </Link>
                  .
                </p>
                <Button type="submit" loading={send.isPending} disabled={!supabase}>
                  Send message
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

