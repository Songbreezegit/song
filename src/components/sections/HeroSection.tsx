import { useState } from 'react';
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
  const [pets, setPets] = useState(0);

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
                <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round">
                  <path pathLength="1" d="M12 38 21 7" />
                  <path pathLength="1" d="M31 48 52 26" />
                  <path pathLength="1" d="M40 62 65 51" />
                </g>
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
            {/* Keep the two visible arcs in the illustration's own coordinate system. */}
            <button className="hero-cat" type="button" aria-label={t('home.hero.petCat')}
              onClick={() => setPets(n => n + 1)} />
            <svg key={pets} className={pets ? 'hero-ink is-petted' : 'hero-ink'} viewBox="0 0 1083 1198" fill="none" stroke="currentColor"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path className="orbit-trace" pathLength="100" d="M111 581C162 496 320 382 459 314" />
              <path className="orbit-trace orbit-far" pathLength="100" d="M610 251Q661 230 715 213" />
              <circle className="orbit-ripple" cx="754" cy="161" r="64" strokeWidth="4" />
              <g className="sky-sparks" fill="currentColor" stroke="none">
                <path d="M321 158Q324 185 345 187Q323 190 321 216Q318 190 297 187Q318 184 321 158Z" />
                <path d="M368 132Q370 148 384 150Q370 152 368 168Q366 152 352 150Q366 148 368 132Z" />
                <path d="M960 331Q963 355 983 358Q963 361 960 385Q957 361 937 358Q957 355 960 331Z" />
              </g>
              {pets > 0 && <g className="cat-hearts" strokeWidth="4">
                <path d="M602 468C553 447 578 415 597 436C612 408 643 431 602 468Z" />
                <path d="M654 446C629 416 655 408 659 425C680 410 682 438 654 446Z" />
                <path d="M595 409C562 385 589 372 597 391C613 374 623 398 595 409Z" />
              </g>}
              <g className="cat-nap" strokeWidth="5">
                <path d="M627 474l17-4-12 20 17-4" />
                <path d="M654 415l26 3-29 23 26 3" />
              </g>
            </svg>
          </div>
        </div>
      </div>
      <Asset name="home-decoration-leaves" className="home-leaves" />
    </section>
  );
}
