import { useEffect, useState } from 'react';
import { ArrowUpRight, Copy, Check } from 'lucide-react';
import { SiteSettingsState, type SiteSettingsProps } from '../SiteSettingsState';
import { SketchIllustration } from '../SketchIllustration';
import { SceneFxOverlay } from '../SceneFxOverlay';
import { EmailIconTile, SocialIconTile, StudioOrb, type SocialPlatform } from '../PublicVectors';
import { CTAButton } from '../CTAButton';
import { ScrollReveal } from '../ScrollReveal';
import { useI18n } from '../../i18n/useI18n';
import { safeExternalUrl, safeMailto } from '../../lib/safeUrl';
import { CONTACT_DATA, SOCIAL_PROFILES } from '../../data/portfolioData';

export function ContactSection(props: SiteSettingsProps) {
  const { t } = useI18n();
  const contact = props.settings?.contact ?? CONTACT_DATA;
  const emailAddress = contact.email || CONTACT_DATA.email;
  const emailUrl = safeMailto(emailAddress);
  const githubUrl = safeExternalUrl(contact.github || CONTACT_DATA.github);

  const socials: {
    label: string;
    user: string | undefined;
    href: string | undefined;
    platform: SocialPlatform;
  }[] = [
    { label: 'GitHub', user: contact.githubUser || CONTACT_DATA.githubUser, href: githubUrl, platform: 'github' },
    { label: 'Bilibili', user: CONTACT_DATA.bilibiliUser, href: contact.bilibili || CONTACT_DATA.bilibili, platform: 'bilibili' },
    { label: '小红书', ...SOCIAL_PROFILES.xiaohongshu, platform: 'xiaohongshu' },
    { label: '抖音', ...SOCIAL_PROFILES.douyin, platform: 'douyin' },
    { label: 'YouTube', user: contact.youtubeUser, href: contact.youtube, platform: 'youtube' },
    { label: 'X', user: contact.xUser, href: contact.x, platform: 'x' },
    { label: 'Instagram', user: contact.instagramUser, href: contact.instagram, platform: 'instagram' },
    { label: 'TikTok', user: contact.tiktokUser, href: contact.tiktok, platform: 'tiktok' },
  ];

  const [copy, setCopy] = useState<{ ok: boolean } | null>(null);
  useEffect(() => {
    if (!copy) return;
    const reset = window.setTimeout(() => setCopy(null), copy.ok ? 1800 : 4000);
    return () => clearTimeout(reset);
  }, [copy]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(emailAddress);
      setCopy({ ok: true });
    } catch {
      setCopy({ ok: false });
    }
  };

  return (
    <section id="contact" className="section contact-section">
      <div className="container">
        <SiteSettingsState {...props} />
        <div className="contact-split">
          <ScrollReveal className="contact-illustration studio-sketch-open">
            <SketchIllustration
              name="contact-studio"
              alt={t('contact.illustrationAlt')}
              overlay={(geometry) => (
                <SceneFxOverlay
                  scene="contact-studio"
                  geometry={geometry}
                  label={t('contact.interactLabel')}
                />
              )}
            />
          </ScrollReveal>

          <ScrollReveal className="contact-console" delayMs={60}>
            <div className="studio-section-eyebrow">
              <StudioOrb tone="coral" size={20} />
              <p className="eyebrow">{t('contact.eyebrow')}</p>
            </div>
            <h2>
              {t('contact.titleMain')}<br className="contact-break" />
              <span className="sage-text">{t('contact.titleSub1')}</span>
              {t('contact.titleSub2')}
            </h2>
          </ScrollReveal>
          <ScrollReveal className="contact-channels" delayMs={95}>
            <p className="section-intro">{t('contact.intro')}</p>
            <div className="cta-row">
              {emailUrl && <CTAButton href={emailUrl}>{t('contact.ctaEmail')}</CTAButton>}
              {githubUrl && (
                <CTAButton href={githubUrl} external secondary>
                  {t('contact.ctaGithub')}
                </CTAButton>
              )}
            </div>

            <div className="email-card">
              <EmailIconTile />
              <div className="email-card-body">
                <span className="small-label">{t('contact.dropLine')}</span>
                <div className="email-inline">
                  <a href={emailUrl}>{emailAddress}</a>
                  <button
                    type="button"
                    className="email-copy-btn"
                    data-copied={Boolean(copy?.ok)}
                    onClick={copyEmail}
                    aria-label={t('contact.copyEmailAria')}
                  >
                    <span aria-hidden="true"><Copy size={15} />{t('common.actions.copy')}</span>
                    <span aria-hidden="true"><Check size={15} />{t('common.actions.copied')}</span>
                  </button>
                </div>
                <span className={copy && !copy.ok ? 'copy-status' : 'sr-only'} role="status">
                  {copy && (copy.ok ? t('contact.emailCopied') : t('contact.copyFailed'))}
                </span>
              </div>
            </div>

            <div className="socials">
              {socials.map((s) => {
                const href = safeExternalUrl(s.href);
                return href && (
                  <a
                    key={s.platform}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="social-link"
                  >
                    <SocialIconTile platform={s.platform} />
                    <span>
                      <strong>{s.label}</strong>
                      {s.user && <small>{s.user}</small>}
                    </span>
                    <ArrowUpRight size={16} />
                  </a>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
