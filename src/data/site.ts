export interface ProjectItem {
  name: string;
  tagline: string;
  description: string;
  status: string;
  href?: string;
  domainLabel: string;
  tags: string[];
}

export interface ExperienceItem {
  company: string;
  role: string;
  summary: string;
  period: string;
}

export interface SocialLink {
  label: string;
  handle: string;
  href: string;
  external?: boolean;
}

export const SITE = {
  name: 'Amec',
  brand: 'amec.dev',
  role: 'Indie Builder & Full-Stack Developer',
  description:
    'Personal home of Amec — indie builder behind httpixels (Entries, Moonbeam, Pushpin) and full-stack developer.',
  url: 'https://amec.dev',
  httpixelsUrl: 'https://httpixels.com',
  blogUrl: 'https://blog.amec.dev',
  timezone: 'America/Chicago',
  locationLabel: 'US Central',
} as const;

export const PROJECTS: ProjectItem[] = [
  {
    name: 'Entries',
    tagline: 'Local-first Markdown notes & bookmarks',
    description:
      'An offline-first, end-to-end encrypted workspace where plain Markdown stays the source of truth. Nearing public launch.',
    status: 'nearing launch',
    href: 'https://about.entries.cc',
    domainLabel: 'about.entries.cc',
    tags: ['markdown', 'local-first', 'e2ee'],
  },
  {
    name: 'Moonbeam',
    tagline: 'Tactile, hardware-inspired Android browser',
    description:
      'A one-handed mobile browser with physical rocker switches, a modular 16-bit widget canvas, and native ad-blocking. Early build — daily driving it now.',
    status: 'early build · daily driving',
    href: 'https://httpixels.com/moonbeam',
    domainLabel: 'httpixels.com/moonbeam',
    tags: ['android', 'kotlin', 'tactile ui'],
  },
  {
    name: 'Pushpin',
    tagline: 'API-first minimal Markdown blog',
    description:
      'Publish titled articles, short notes, and static pages with a single HTTP POST on Cloudflare Workers, D1, and R2. Open source and self-hostable.',
    status: 'open source',
    href: 'https://github.com/amecv/pushpin',
    domainLabel: 'github.com/amecv/pushpin',
    tags: ['cloudflare', 'markdown', 'api'],
  },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    company: 'National Services Group',
    role: 'Full-Stack Developer',
    summary: 'Connecting HubSpot with internal tools and building custom apps for the technical team.',
    period: 'Present',
  },
  {
    company: 'Kalungi',
    role: 'Web Development',
    summary: 'Built HubSpot CMS themes, interactive modules, and marketing sites for B2B SaaS teams.',
    period: 'Previously',
  },
  {
    company: 'BentoBox',
    role: 'Lead Web Designer',
    summary: 'Designed and launched custom web experiences for restaurants and hospitality brands.',
    period: 'Earlier',
  },
];

export const LINKS: SocialLink[] = [
  {
    label: 'Blog',
    handle: 'blog.amec.dev',
    href: SITE.blogUrl,
    external: true,
  },
  {
    label: 'httpixels',
    handle: 'httpixels.com',
    href: 'https://httpixels.com',
    external: true,
  },
  {
    label: 'GitHub',
    handle: '@amecv',
    href: 'https://github.com/amecv',
    external: true,
  },
  {
    label: 'LinkedIn',
    handle: 'in/amecv',
    href: 'https://www.linkedin.com/in/amecv/',
    external: true,
  },
  {
    label: 'X',
    handle: '@amecweb',
    href: 'https://x.com/amecweb',
    external: true,
  },
];
