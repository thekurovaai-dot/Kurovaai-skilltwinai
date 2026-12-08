/**
 * Site-wide configuration. Content that belongs to the business (social
 * handles, contact address, products) lives here so it can be changed without
 * touching components.
 */

export const site = {
  name: 'Kurova AI',
  tagline: 'Intelligence beyond limits.',
  url: import.meta.env.VITE_SITE_URL || '',
  /**
   * Social profiles. Leave a value empty to hide that link — nothing is shown
   * for networks Kurova does not have a profile on.
   */
  social: {
    linkedin: import.meta.env.VITE_SOCIAL_LINKEDIN || '',
    x: import.meta.env.VITE_SOCIAL_X || '',
    github: import.meta.env.VITE_SOCIAL_GITHUB || '',
    instagram: import.meta.env.VITE_SOCIAL_INSTAGRAM || '',
  },
  /** Public contact e-mail. Optional; the contact form works without it. */
  contactEmail: import.meta.env.VITE_CONTACT_EMAIL || '',
} as const;

export type NavItem = { label: string; to: string };

export const primaryNav: NavItem[] = [
  { label: 'Home', to: '/#top' },
  { label: 'Products', to: '/#products' },
  { label: 'Solutions', to: '/#solutions' },
  { label: 'Technology', to: '/#technology' },
  { label: 'About', to: '/#about' },
  { label: 'Contact', to: '/#contact' },
];

export type ProductStatus = 'live' | 'in-research';

export type Product = {
  slug: string;
  name: string;
  positioning: string;
  description: string;
  status: ProductStatus;
  href: string;
  features: { title: string; detail: string }[];
};

/**
 * Product registry. Kurova's homepage and footer render from this list, so a
 * new product is added by appending an entry here. Only real, working products
 * belong in this list.
 */
export const products: Product[] = [
  {
    slug: 'skilltwin',
    name: 'SkillTwin AI',
    positioning: 'Your AI-powered career operating system.',
    description:
      'Discover your potential, understand your skills, simulate career possibilities and build your future with intelligent AI.',
    status: 'live',
    href: '/skilltwin',
    features: [
      {
        title: 'AI career assessment',
        detail: 'Reads your education, skills, experience and goals, then names your strengths, gaps and the paths that suit you.',
      },
      {
        title: 'Skill intelligence',
        detail: 'Keeps a living map of what you know and how well, grouped by category and updated as you learn.',
      },
      {
        title: 'Career simulation',
        detail: 'Puts up to three careers side by side and measures how ready you are for each, skill by skill.',
      },
      {
        title: 'Personalized learning roadmaps',
        detail: 'Turns a target role into ordered milestones with skills to acquire, resources to look up and hours to plan for.',
      },
      {
        title: 'AI career assistant',
        detail: 'A chat assistant that already knows your profile, skills and roadmap, so its answers are about you.',
      },
      {
        title: 'Resume intelligence',
        detail: 'Upload a PDF or Word résumé to extract skills, see what reads well and get concrete fixes, section by section.',
      },
      {
        title: 'Skill gap analysis',
        detail: 'Shows exactly which skills a role needs that you do not have yet, and how far each one is from the bar.',
      },
      {
        title: 'Career progress tracking',
        detail: 'Every milestone you finish moves your readiness. The dashboard shows where you stand and what is next.',
      },
    ],
  },
];

export const team = [
  { name: 'Harshovardhan Bhardwaj', role: 'Founder & CEO', photo: '/team/harshovardhan-bhardwaj' },
  { name: 'Madhav Sharma', role: 'CPO' },
  { name: 'Rajat Shandilya', role: 'CTO' },
] as const;

/** The founder's profile, opened from his card in "The people building Kurova". Text as supplied by the founder. */
export const founder = {
  name: 'Harshovardhan Bhardwaj',
  title: 'Founder & CEO, KUROVA AI',
  photo: '/team/harshovardhan-bhardwaj',
  about: [
    'Harshovardhan Bhardwaj is the Founder and CEO of KUROVA AI, driven by a vision to build intelligent technologies that create meaningful real-world impact.',
    'With a strong interest in Artificial Intelligence, Machine Learning, and next-generation technology, he focuses on developing innovative AI solutions that simplify complex challenges, empower businesses, and unlock new possibilities.',
    'His vision is to make advanced AI more accessible, practical, and impactful — building technology that doesn\'t just follow the future but helps create it.',
  ],
  focus: [
    'Artificial Intelligence & Machine Learning',
    'AI Product Development',
    'Technology & Innovation',
    'Entrepreneurship & Leadership',
    'Problem Solving',
  ],
  education: { degree: 'B.Tech – Computer Science & Engineering (AI & ML)', school: 'Mangalayatan University, Aligarh' },
  basedIn: 'Mathura, Uttar Pradesh, India',
  vision: 'Building intelligent systems. Empowering human potential. Engineering tomorrow.',
} as const;
