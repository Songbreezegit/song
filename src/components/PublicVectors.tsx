import { Code2, Compass, FolderOpen, Mail, Mountain, NotebookPen, Sparkles, Sprout } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';

const BADGE_COPY = {
  work: {
    zh: { title: '实用项目', sub: '解决真问题' },
    en: { title: 'Good Projects', sub: 'Useful things' },
    ja: { title: '実用プロジェクト', sub: '日々の小さな解決' },
  },
  notes: {
    zh: { title: '持续学习', sub: '边做边记' },
    en: { title: 'Still learning', sub: 'A little every day' },
    ja: { title: '学びの記録', sub: '少しずつ前進' },
  },
  about: {
    zh: { title: '保持好奇', sub: '认真做东西' },
    en: { title: 'Stay curious', sub: 'Always learning' },
    ja: { title: '好奇心のままに', sub: 'つくり続ける' },
  },
  contact: {
    zh: { title: '欢迎聊聊', sub: '开源与合作' },
    en: { title: 'Open for ideas', sub: 'Say hello' },
    ja: { title: '気軽に連絡を', sub: '対話と協働' },
  },
} as const;

export function VectorFloatingBadge({
  variant,
  className = '',
}: {
  variant: keyof typeof BADGE_COPY;
  className?: string;
}) {
  const { language } = useI18n();
  const copy = BADGE_COPY[variant][language];
  const Icon =
    variant === 'work' ? FolderOpen
      : variant === 'notes' ? NotebookPen
        : variant === 'about' ? Compass
          : Mail;

  return (
    <div className={`floating-badge vector-badge vector-badge-${variant} ${className}`.trim()} aria-hidden="true">
      <span className="vector-badge-icon">
        <Icon size={15} strokeWidth={2.1} />
      </span>
      <span className="vector-badge-text">
        <strong>{copy.title}</strong>
        <small>{copy.sub}</small>
      </span>
    </div>
  );
}

export function WorkOpenSourceBadge() {
  const { language } = useI18n();
  const copy =
    language === 'zh'
      ? { title: '开源项目', sub: '代码公开可查' }
      : language === 'ja'
        ? { title: 'オープンソース', sub: '小さな道具を公開' }
        : { title: 'Open Source', sub: 'Built in the open' };
  return (
    <div className="vector-badge vector-badge-inline work-source" aria-hidden="true">
      <span className="vector-badge-icon">
        <Code2 size={15} strokeWidth={2.1} />
      </span>
      <span className="vector-badge-text">
        <strong>{copy.title}</strong>
        <small>{copy.sub}</small>
      </span>
    </div>
  );
}

export function StudioOrb({ tone = 'coral', size = 28 }: { tone?: 'coral' | 'rose'; size?: number }) {
  return (
    <span
      className={`studio-glass-orb is-${tone}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    />
  );
}

export function NoteEmblem({ className = '' }: { className?: string }) {
  return <span className={`note-emblem studio-glass-orb is-rose ${className}`.trim()} aria-hidden="true" />;
}

export function AboutTileIcon({ kind }: { kind: 'seed' | 'spark' | 'code' | 'mountain' }) {
  const Icon =
    kind === 'seed' ? Sprout
      : kind === 'spark' ? Sparkles
        : kind === 'code' ? Code2
          : Mountain;
  return (
    <span className={`about-tile-icon about-tile-${kind}`} aria-hidden="true">
      <Icon size={22} strokeWidth={1.9} />
    </span>
  );
}

export function EmailIconTile() {
  return (
    <span className="email-icon-tile" aria-hidden="true">
      <Mail size={20} strokeWidth={1.9} />
    </span>
  );
}

export type SocialPlatform =
  | 'github' | 'bilibili' | 'xiaohongshu' | 'douyin'
  | 'youtube' | 'x' | 'instagram' | 'tiktok';

export function SocialIconTile({ platform }: { platform: SocialPlatform }) {
  return (
    <span className={`social-icon-tile social-icon-${platform}`} aria-hidden="true">
      {platform === 'github' && (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.2-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.2 9.2 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.4.1 2.6a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8v2.7c0 .3.2.6.7.5A9.8 9.8 0 0 0 12 2.2Z" />
        </svg>
      )}
      {platform === 'bilibili' && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="m8.2 4.5 2.6 2.8m5-2.8-2.6 2.8" />
          <rect x="3.5" y="7.3" width="17" height="12.2" rx="3.4" />
          <path d="M8.8 12.6v1.6m6.4-1.6v1.6" />
        </svg>
      )}
      {platform === 'xiaohongshu' && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3.5" y="4.5" width="17" height="15" rx="4" />
          <path d="M7.5 15V9.2l2.1 3.1 2.1-3.1V15M15 9.2h2.2m-1.1 0v5.8m-1.6 0h3.2" />
        </svg>
      )}
      {platform === 'youtube' && (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M12 4.5c-2.5 0-6.1.1-7.7.5A3.4 3.4 0 0 0 1.8 7.5a24.4 24.4 0 0 0 0 9A3.4 3.4 0 0 0 4.3 19c1.6.4 5.2.5 7.7.5s6.1-.1 7.7-.5a3.4 3.4 0 0 0 2.5-2.5 24.4 24.4 0 0 0 0-9A3.4 3.4 0 0 0 19.7 5c-1.6-.4-5.2-.5-7.7-.5Zm-2.1 4.1v6.8l5.9-3.4Z" />
        </svg>
      )}
      {platform === 'x' && (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M3 3h5.9l4.5 6.1L18.7 3h2.2l-6.5 7.4L21.9 21H16l-4.9-6.7L5.2 21H3l7.1-8.1L3 3Zm3.2 1.6 10.6 14.8h1.9L8.1 4.6Z" />
        </svg>
      )}
      {platform === 'instagram' && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.6" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      )}
      {(platform === 'douyin' || platform === 'tiktok') && (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M14.3 3.5h2.4c.2 2.1 1.4 3.4 3.4 3.6v2.4c-1.3 0-2.5-.4-3.4-1.1v6.2a5.2 5.2 0 1 1-4.5-5.1v2.5a2.8 2.8 0 1 0 2.1 2.7V3.5Z" />
        </svg>
      )}
    </span>
  );
}

export function HandwrittenSlogan({
  lines,
  className = '',
}: {
  lines: readonly string[];
  className?: string;
}) {
  return (
    <div className={`studio-caption-tag ${className}`.trim()} aria-hidden="true">
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
}

export function SectionDivider({ text }: { text: string }) {
  return (
    <div className="vector-divider" aria-hidden="true">
      <span className="vector-divider-line" />
      <span className="vector-divider-dot" />
      <span className="vector-divider-text">{text}</span>
      <span className="vector-divider-dot is-rose" />
      <span className="vector-divider-line" />
    </div>
  );
}

export function LoaderSpark() {
  return <span className="loader-leaf studio-glass-orb is-coral" aria-hidden="true" />;
}
