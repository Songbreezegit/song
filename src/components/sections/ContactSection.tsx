import { useState } from 'react';
import { ArrowUpRight, Copy, Check } from 'lucide-react';
import { SiteSettingsState, type SiteSettingsProps } from '../SiteSettingsState';
import { SketchIllustration } from '../SketchIllustration';
import { SceneFxOverlay } from '../SceneFxOverlay';
import { EmailIconTile, SocialIconTile, StudioOrb } from '../PublicVectors';
import { CTAButton } from '../CTAButton';
import { ScrollReveal } from '../ScrollReveal';
import { useI18n } from '../../i18n/useI18n';
import { localizeLegacyDefault } from '../../lib/legacyDefaults';
import { safeExternalUrl, safeMailto } from '../../lib/safeUrl';
import { CONTACT_DATA, SOCIAL_PROFILES } from '../../data/portfolioData';

export function ContactSection(props: SiteSettingsProps) {
  const { language, t } = useI18n();
  const contact = props.settings?.contact;
  const emailAddress = contact?.email || 'dogfishgcordialf@gmail.com';
  const emailUrl = safeMailto(emailAddress);
  const githubUrl = safeExternalUrl(contact?.github || 'https://github.com/Songbreezegit');

  const socials: {
    label: string;
    user: string | undefined;
    href: string;
    platform: 'github' | 'bilibili' | 'xiaohongshu' | 'douyin';
  }[] = [
    { label: 'GitHub', user: contact?.githubUser || 'Songbreezegit', href: contact?.github || 'https://github.com/Songbreezegit', platform: 'github' },
    { label: 'Bilibili', user: CONTACT_DATA.bilibiliUser, href: contact?.bilibili || CONTACT_DATA.bilibili, platform: 'bilibili' },
    { label: '小红书', ...SOCIAL_PROFILES.xiaohongshu, platform: 'xiaohongshu' },
    { label: '抖音', ...SOCIAL_PROFILES.douyin, platform: 'douyin' },
  ];

  const [copy, setCopy] = useState('');
  const isCopied = copy === t('contact.emailCopied');

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(emailAddress);
      setCopy(t('contact.emailCopied'));
    } catch {
      setCopy(t('contact.copyFailed'));
    }
  };

  const statusText = language === 'zh'
    ? localizeLegacyDefault(contact?.status, language, t, 'contact.statusDefault')
    : t('contact.statusDefault');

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
              {t('contact.titleMain')}
              <span className="sage-text">{t('contact.titleSub1')}</span>
              {t('contact.titleSub2')}
            </h2>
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
                  <a href={safeMailto(emailAddress)}>{emailAddress}</a>
                  <button
                    type="button"
                    className="email-copy-btn"
                    onClick={copyEmail}
                    aria-label={t('contact.copyEmailAria')}
                  >
                    {isCopied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{isCopied ? t('common.actions.copied') : t('common.actions.copy')}</span>
                  </button>
                </div>
                <span className="copy-status" role="status">
                  {copy}
                </span>
              </div>
            </div>

            <div className="socials">
              {socials
                .filter((s) => safeExternalUrl(s.href))
                .map((s) => (
                  <a
                    key={s.label}
                    href={safeExternalUrl(s.href)}
                    target="_blank"
                    rel="noreferrer"
                    className="social-link"
                  >
                    <SocialIconTile platform={s.platform} />
                    <span>
                      <strong>{s.label}</strong>
                      <small>{s.user}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </a>
                ))}
            </div>

            <p className="contact-signoff-line">
              <strong>{t('contact.signoff')}</strong> · <span>{statusText}</span>
            </p>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
