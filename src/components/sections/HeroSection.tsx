import { MapPin } from 'lucide-react';
import { Asset } from '../Asset';
import { CTAButton } from '../CTAButton';
import { SiteSettingsState, type SiteSettingsProps } from '../SiteSettingsState';
import { usePointerShift } from '../../hooks/usePointerShift';
import { useI18n } from '../../i18n/useI18n';

export function HeroSection(props: SiteSettingsProps) {
  const { settings } = props;
  const { language, t } = useI18n();
  const pointer = usePointerShift({ maxOffset: 4, dampening: 0.018 });

  const introText =
    language === 'zh'
      ? settings?.site_intro || t('home.hero.defaultIntro')
      : t('home.hero.defaultIntro');

  const currentlyText = (language === 'zh' && settings?.currently?.text) || t('home.hero.defaultCurrently');
  const basedInText = (language === 'zh' && settings?.based_in) || t('home.hero.defaultLocation');

  return (
    <section id="home" className="home-section">
      <Asset name="home-background-grid" className="hero-grid-texture" eager />
      <div className="container home-grid">
        <div className="hero-copy">
          <p className="eyebrow">{t('home.hero.eyebrow')}</p>
          <h1>
            <span className="hero-name">
              {t('home.hero.name')}
              <svg className="hero-rays" viewBox="0 0 70 70" aria-hidden="true">
                <path
                  d="M12 38 21 7M31 48 52 26M40 62 65 51"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span>{t('home.hero.verb')}</span>
            <span className="hero-last">{t('home.hero.suffix')}</span>
          </h1>
          <SiteSettingsState {...props} />
          <p className="hero-description">{introText}</p>
          <div className="cta-row">
            <CTAButton href={`/${language}/work`}>{t('actions.viewWork')}</CTAButton>
            <CTAButton href={`/${language}/contact`} secondary>
              {t('actions.letsTalk')}
            </CTAButton>
          </div>
          <div className="hero-meta">
            <p><span className="sr-only">{t('home.hero.currently')} </span>{currentlyText}</p>
            <p><MapPin size={16} aria-hidden="true" /><span className="sr-only">{t('home.hero.basedIn')} </span>{basedInText}</p>
          </div>
        </div>

        <div
          className="hero-art"
          onMouseMove={pointer.handleMouseMove}
          onMouseLeave={pointer.handleMouseLeave}
        >
          <div className="hero-person" style={pointer.style}>
            <Asset
              name="home-hero-illustration"
              alt={t('home.hero.illustrationAlt')}
              eager
            />
          </div>
        </div>
      </div>
      <Asset name="home-decoration-leaves" className="home-leaves" />
    </section>
  );
}
