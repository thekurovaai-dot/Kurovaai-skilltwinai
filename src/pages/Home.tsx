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
import { FilmGrain } from '@/components/cinema/FilmGrain';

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
      <FilmGrain />
      <CoreStage />
      <div ref={root} className="relative">
        <Hero />
        <AboutExperience />
        <Products />
        <SkillTwinShowcase />
        <Solutions />
        <Technology />
        <Contact />
      </div>
    </>
  );
}
