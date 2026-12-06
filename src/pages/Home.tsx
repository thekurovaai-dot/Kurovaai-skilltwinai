import { useRef } from 'react';
import { CoreStage } from '@/components/three/CoreStage';
import { useScrollStory } from '@/hooks/useScrollStory';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Hero } from '@/components/sections/Hero';
import { About } from '@/components/sections/About';
import { Products } from '@/components/sections/Products';
import { SkillTwinShowcase } from '@/components/sections/SkillTwinShowcase';
import { Solutions } from '@/components/sections/Solutions';
import { Technology } from '@/components/sections/Technology';
import { Vision } from '@/components/sections/Vision';
import { Team } from '@/components/sections/Team';
import { Contact } from '@/components/sections/Contact';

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
      <CoreStage />
      <div ref={root} className="relative">
        <Hero />
        <About />
        <Products />
        <SkillTwinShowcase />
        <Solutions />
        <Technology />
        <Vision />
        <Team />
        <Contact />
      </div>
    </>
  );
}
