import { Link } from 'react-router';
import { SplitWords } from '@/components/ui/SplitWords';

const solutions = [
  {
    verb: 'Learn',
    title: 'Know exactly what to learn next',
    body: 'Skill gap analysis and personalized roadmaps replace guesswork with an ordered plan sized to the hours you actually have.',
    links: [
      { label: 'Learning roadmaps', to: '/skilltwin#roadmaps' },
      { label: 'Skill gap analysis', to: '/skilltwin#gaps' },
    ],
  },
  {
    verb: 'Work',
    title: 'Find the work that fits you',
    body: 'An AI career assessment and a simulator that compares roles side by side show which paths suit you and how ready you are for each.',
    links: [
      { label: 'Career assessment', to: '/skilltwin#assessment' },
      { label: 'Career simulator', to: '/skilltwin#simulator' },
    ],
  },
  {
    verb: 'Grow',
    title: 'Keep moving, with help on hand',
    body: 'Progress tracking, résumé intelligence and an assistant that knows your profile keep momentum going long after day one.',
    links: [
      { label: 'AI career assistant', to: '/skilltwin#assistant' },
      { label: 'Résumé intelligence', to: '/skilltwin#resume' },
    ],
  },
];

export function Solutions() {
  return (
    <section id="solutions" data-stage="4" data-scene-name="Where it matters" data-scene-tone="56 189 248" className="relative py-28 md:py-36">
      <div data-shot className="container-k">
        <h2 data-split className="max-w-3xl font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
          <SplitWords text="Built for the moments that shape a career." />
        </h2>

        <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3" data-track>
          {solutions.map((s) => (
            <div key={s.verb} className="flex flex-col bg-void/85 p-8 backdrop-blur-sm md:p-10">
              <p className="font-display text-5xl font-semibold tracking-[-0.04em] text-white/15 md:text-6xl">{s.verb}</p>
              <h3 className="mt-8 font-display text-xl font-medium">{s.title}</h3>
              <p className="mt-3 flex-1 leading-relaxed text-fog">{s.body}</p>
              <ul className="mt-8 space-y-2 text-sm">
                {s.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-lumen-soft underline decoration-lumen/30 underline-offset-4 hover:decoration-lumen">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p data-reveal className="mt-10 max-w-2xl text-fog">
          Working with students, employees or job seekers at scale?{' '}
          <Link to="/#contact" className="text-ink underline underline-offset-4 hover:text-ember">
            Tell us what you need
          </Link>{' '}
          and we will talk about bringing SkillTwin AI to your organisation.
        </p>
      </div>
    </section>
  );
}
