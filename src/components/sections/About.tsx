import { SplitWords } from '@/components/ui/SplitWords';

const pillars = [
  {
    title: 'Our vision',
    body: 'A world where everyone has an intelligent partner for their growth: one that understands what they know, sees where they could go, and helps them get there.',
  },
  {
    title: 'Our mission',
    body: 'Build AI products that turn a person’s own context into practical guidance, and make that guidance available to anyone with a browser.',
  },
  {
    title: 'Our technology',
    body: 'Reasoning models grounded in structured data. We pair large language models with databases of skills, roles and progress, so every answer is tied to facts about you rather than generic advice.',
  },
  {
    title: 'Our approach to innovation',
    body: 'Start from a real decision someone has to make. Build the smallest system that genuinely helps, check that it did, then expand. Privacy and security are designed in from the first line of code.',
  },
];

export function About() {
  return (
    <section id="about" data-stage="1" className="relative py-28 md:py-40">
      <div className="container-k grid gap-16 md:grid-cols-12">
        <div className="md:col-span-6 md:col-start-7">
          <h2 data-split className="font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            <SplitWords text="A technology company for the way people learn, work and grow." />
          </h2>
          <p data-reveal className="mt-8 text-lg leading-relaxed text-white/75">
            Kurova AI is the parent company behind SkillTwin AI. We design, build and run AI products end to end, models, data and
            software together, and we only ship what does real work for the people using it.
          </p>
        </div>

        <dl className="grid gap-x-12 gap-y-14 sm:grid-cols-2 md:col-span-10 md:col-start-3 md:mt-8" data-reveal-group>
          {pillars.map((p) => (
            <div key={p.title} className="border-l border-ember/40 pl-6">
              <dt className="font-display text-xl font-medium text-ink">{p.title}</dt>
              <dd className="mt-3 text-[0.975rem] leading-relaxed text-fog">{p.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
