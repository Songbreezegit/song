export interface Article {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  date: string;
  year: string;
  category: string;
  categorySlug: 'tutorial' | 'ai' | 'tools' | 'development' | 'notes';
  tags: string[];
  readTime: string;
  excerpt: string;
  content: {
    lead: string;
    sections: {
      heading?: string;
      body: string[];
      code?: {
        language: string;
        filename?: string;
        snippet: string;
      };
      quote?: string;
      table?: {
        headers: string[];
        rows: string[][];
      };
      callout?: {
        type: 'note' | 'tip' | 'warning';
        text: string;
      };
    }[];
  };
  lang?: 'zh' | 'en' | 'ja';
  isFallback?: boolean;
  translations?: Partial<Record<'zh' | 'en' | 'ja', Partial<Article>>>;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: 'android' | 'web' | 'ai' | 'tools' | 'systems' | 'opensource' | 'notes';
  categoryLabel: string;
  year: string;
  featured: boolean;
  tagline: string;
  description: string;
  techStack: string[];
  githubUrl: string;
  liveUrl?: string;
  coverImage?: string;
  imageTheme: {
    bgColor: string;
    accentColor: string;
    type: 'mobile' | 'browser' | 'terminal' | 'grid' | 'ai' | 'photo';
  };
  overview: string;
  features: string[];
  developmentNotes: string;
  challengesSolutions?: {
    challenge: string;
    solution: string;
  }[];
  translations?: Partial<Record<'zh' | 'en' | 'ja', import('./projectTranslations').LocalizedProjectFields>>;
}

export { resolveProject, resolveArticle } from './i18nDataResolvers';


export const PROFILE = {
  name: '松屿',
  englishName: 'SONG ISLE',
  role: 'Developer / Designer / Builder / Open Source',
  tagline: '松屿 builds useful things.',
  siteIntro: '写代码，做产品，探索有趣的技术与设计。喜欢极简、高效和有温度的数字体验。',
  currently: {
    text: '正在开发日常小工具',
    building: 'SONG ISLE (个人技术内容与数字空间系统)',
    learning: 'AI × Application Development (端侧与应用实践)',
    exploring: 'Developer Tools / AI / Web & Android',
    date: '2026.09',
  },
  basedIn: '中国 · 重庆',
  contact: {
    github: 'https://github.com/Songbreezegit',
    x: 'https://x.com/song_breezed',
    email: 'dogfishgcordialf@gmail.com',
    bilibili: 'https://space.bilibili.com/399489276',
  },
};

export const ABOUT_DATA = {
  greeting: '你好，我是松屿',
  role: 'Developer · Designer · Builder',
  bio: '一名专注于现代 Web 与移动端开发的个人开发者。热衷于把复杂的事情理顺，把朴素的功能做精致。喜欢做干净好用的工具，也喜欢生活中的小细节。',
  location: '中国 · 重庆 (Chongqing, China)',
  whatIDo: [
    { title: 'Android & Web Development', desc: '构建高响应、稳定可靠的端侧与全栈现代化应用' },
    { title: 'UI / UX & Interaction Design', desc: '探索克制有温度的排版、微动效与留白美学' },
    { title: 'Open Source & Developer Tools', desc: '写能为开发者解决实际痛点的开源工具与脚本' },
    { title: 'Continuous Writing & Learning', desc: '保持好奇，持续记录技术笔记与生活切片' },
  ],
  techStack: [
    { category: 'Frontend', items: ['TypeScript', 'React 19', 'Next.js', 'Tailwind CSS', 'Vite'] },
    { category: 'Mobile', items: ['Android', 'Kotlin', 'Jetpack Compose', 'Room', 'Material 3'] },
    { category: 'Backend & Systems', items: ['Node.js', 'Python', 'Rust', 'FastAPI', 'SQLite / Redis'] },
    { category: 'Design & Tools', items: ['Figma', 'Git', 'Neovim', 'Ghostty', 'Markdown'] },
  ],
  now: [
    { label: 'Building', value: 'SONG ISLE 数字空间与系列个人开源小工具' },
    { label: 'Learning', value: '端侧 LLM Agent 编排与高性能微动效系统' },
    { label: 'Living', value: '手冲咖啡、富士街头摄影、重庆火锅与慢走' },
  ],
  path: [
    { year: '2022', event: '写下第一行 Hello World，对用代码创造事物产生浓厚兴趣' },
    { year: '2023', event: '深入现代前端与 Android 生态，探索声明式 UI 与系统架构' },
    { year: '2024', event: '开发上线 LIZHANG 礼金记账等多款独立工具，沉淀工程规范' },
    { year: '2026', event: '构建松屿 (SONG ISLE)，持续输出高价值笔记与实用作品' },
  ],
};

export const CONTACT_PROFILE_DEFAULTS = {
  youtube: 'https://www.youtube.com/@dogfishgcordialf',
  youtubeUser: '@dogfishgcordialf',
  x: 'https://x.com/song_breezed',
  xUser: '@song_breezed',
  instagram: 'https://www.instagram.com/song_breezee/',
  instagramUser: '@song_breezee',
  tiktok: 'https://www.tiktok.com/@song_breeze',
  tiktokUser: '@song_breeze',
};

export const CONTACT_DATA = {
  email: 'dogfishgcordialf@gmail.com',
  github: 'https://github.com/Songbreezegit',
  githubUser: '@Songbreezegit',
  bilibili: 'https://space.bilibili.com/399489276',
  bilibiliUser: 'song_breeze',
  ...CONTACT_PROFILE_DEFAULTS,
};

export const SOCIAL_PROFILES = {
  xiaohongshu: {
    href: 'https://www.xiaohongshu.com/user/profile/643ebacf0000000010029af2',
    user: 'song_breeze',
  },
  douyin: {
    href: 'https://www.douyin.com/user/MS4wLjABAAAAcUf3j8atm9g9Fs7TbjuUqWuV_zVTar68kbiTFpadsv0Om-pHKntyNAf7xH6s1m-j',
    user: 'song_breeze',
  },
};
