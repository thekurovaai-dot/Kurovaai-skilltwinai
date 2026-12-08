import { LinkButton } from '@/components/ui/Button';
import { SplitWords } from '@/components/ui/SplitWords';

const steps = [
  {
    title: 'Tell SkillTwin where you are',
    body: 'Education, the skills you have and how well you know them, what interests you and where you want to go. Five minutes, once.',
  },
  {
    title: 'See an honest assessment',
    body: 'Your strengths, the gaps that matter, and the career paths that fit, written by AI from your profile and explained in plain language.',
  },
  {
    title: 'Simulate careers before you commit',
    body: 'Compare up to three roles. Readiness is measured skill by skill against what each role needs, so you see exactly what stands between you and it.',
  },
  {
    title: 'Follow a roadmap built for you',
    body: 'Milestones in order, with skills, resources and hours. Tick them off, ask the assistant when you are stuck, and watch your readiness move.',
  },
];

const illustration = [
  { skill: 'SQL', need: 4, have: 4 },
  { skill: 'Statistics', need: 3, have: 2 },
  { skill: 'Data visualization', need: 4, have: 2 },
  { skill: 'Communication', need: 4, have: 3 },
];

export function SkillTwinShowcase() {
  return (
    <section id="skilltwin" data-stage="3" data-scene-name="Meet your twin" data-scene-tone="242 166 90" className="relative py-28 md:py-40">
      <div data-shot className="container-k grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-32">
            <h2 data-split className="font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
              <SplitWords text="SkillTwin AI knows your skills like a twin would." />
            </h2>
            <p data-reveal className="mt-6 max-w-md text-lg leading-relaxed text-white/75">
              It keeps a living model of what you can do, compares it with what careers need, and plans the distance between them.
            </p>

            <figure data-reveal data-wipe data-parallax="0.08" className="mt-10 rounded-lg border border-line bg-surface/80 p-6 backdrop-blur-md">
              <figcaption className="flex items-baseline justify-between gap-4">
                <span className="font-display text-base font-medium">Skill gap for Data Analyst</span>
                <span className="text-xs text-mist">Illustration</span>
              </figcaption>
              <ul className="mt-5 space-y-4">
                {illustration.map((row) => (
                  <li key={row.skill}>
                    <div className="flex justify-between text-sm">
                      <span className="text-white/85">{row.skill}</span>
                      <span className={row.have >= row.need ? 'text-lumen-soft' : 'text-ember'}>
                        {row.have >= row.need ? 'Ready' : `${row.need - row.have} level${row.need - row.have > 1 ? 's' : ''} to go`}
                      </span>
                    </div>
                    <div className="relative mt-2 h-1.5 rounded-full bg-white/[0.07]">
                      <div
                        className={row.have >= row.need ? 'absolute inset-y-0 left-0 rounded-full bg-lumen' : 'absolute inset-y-0 left-0 rounded-full bg-ember'}
                        style={{ width: `${(row.have / 5) * 100}%` }}
                      />
                      <div className="absolute -top-1 h-3.5 w-px bg-white/70" style={{ left: `${(row.need / 5) * 100}%` }} aria-hidden />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs leading-relaxed text-mist">The white tick marks the level the role needs. Your own map is built from your profile.</p>
            </figure>
          </div>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <ol className="relative space-y-16 border-l border-line pl-8 md:pl-12" data-spotlight>
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="absolute -left-[calc(2rem+0.5px)] top-1 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-ember/60 bg-void font-display text-sm text-ember md:-left-[calc(3rem+0.5px)]">
                  {i + 1}
                </span>
                <h3 className="font-display text-2xl font-medium md:text-3xl">{s.title}</h3>
                <p className="mt-3 max-w-lg leading-relaxed text-fog">{s.body}</p>
              </li>
            ))}
          </ol>
          <div data-reveal className="mt-16 flex flex-wrap gap-3 pl-8 md:pl-12">
            <LinkButton to="/skilltwin/signup" size="lg">
              Start with SkillTwin AI
            </LinkButton>
            <LinkButton to="/skilltwin" size="lg" variant="secondary">
              See how it works
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}
