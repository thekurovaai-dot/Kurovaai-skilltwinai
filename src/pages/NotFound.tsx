import { LinkButton } from '@/components/ui/Button';
import { usePageMeta } from '@/hooks/usePageMeta';

export default function NotFound() {
  usePageMeta({ title: 'Page not found', noindex: true });
  return (
    <section className="container-k flex min-h-[80svh] flex-col justify-center py-32">
      <p className="font-display text-[clamp(5rem,18vw,12rem)] font-semibold leading-none tracking-[-0.06em] text-white/10">404</p>
      <h1 className="mt-4 font-display text-3xl font-medium md:text-4xl">This page does not exist.</h1>
      <p className="mt-3 max-w-md text-fog">The link may be old or mistyped. Head back to the homepage or open SkillTwin AI.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton to="/">Go to the homepage</LinkButton>
        <LinkButton to="/skilltwin" variant="secondary">
          Open SkillTwin AI
        </LinkButton>
      </div>
    </section>
  );
}
