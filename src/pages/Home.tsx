import { useRef } from 'react';
import { CoreStage } from '@/components/three/CoreStage';
import { useScrollStory } from '@/hooks/useScrollStory';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Hero } from '@/components/sections/Hero';
import { Products } from '@/components/sections/Products';
import { SkillTwinShowcase } from '@/components/sections/SkillTwinShowcase';
import { Solutions } from '@/components/sections/Solutions';
import { Technology } from '@/components/sections/Technology';
import { Contact } from '@/components/sections/Contact';
import { AboutExperience } from '@/components/about/AboutExperience';
import { FilmIntro } from '@/components/cinema/FilmIntro';
import { FilmFrame } from '@/components/cinema/FilmFrame';
import { Chapter } from '@/components/cinema/Chapter';
import { Portal } from '@/components/cinema/Portal';
import { WarpField } from '@/components/cinema/WarpField';

export default function Home() {
  const root = useRef<HTMLDivElement>(null);
  useScrollStory(root);
  usePageMeta({
    title: 'Kurova AI — Intelligence beyond limits',
    description:
      'Kurova AI builds intelligent AI systems that help people and businesses learn, work and grow. Meet SkillTwin AI, the AI-powered career operating system.',
  });

  return (
    <>
      <FilmIntro />
      <CoreStage />
      <FilmFrame />
      <WarpField />
      <div ref={root} className="relative">
        <Hero />
        <Portal caption="Entering Kurova" />
        <Chapter number={1} scene="The intelligence" tone="45 212 191" title="The intelligence" line="Who we are, and what we are building toward." />
        <AboutExperience />
        <Chapter number={2} scene="What we build" tone="167 139 250" title="What we build" line="Working systems with their own data, AI and accounts." />
        <Products />
        <Chapter number={3} scene="Meet your twin" tone="242 166 90" title="Meet your twin" line="SkillTwin AI, the career operating system." />
        <SkillTwinShowcase />
        <Chapter number={4} scene="Where it matters" tone="56 189 248" title="Where it matters" line="The moments that shape a career." />
        <Solutions />
        <Chapter number={5} scene="How it works" tone="124 92 230" title="How it works" line="Six disciplines, one system." />
        <Technology />
        <Chapter number={6} scene="Your move" tone="52 211 153" title="Your move" line="Tell us what you want to build." />
        <Contact />
      </div>
    </>
  );
}
