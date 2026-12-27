import { useState, type PointerEvent } from 'react';
import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FlyingProp, SketchIllustration } from '../SketchIllustration';
import { CTAButton } from '../CTAButton';
import { SiteSettingsState, type SiteSettingsProps } from '../SiteSettingsState';
import { useI18n } from '../../i18n/useI18n';
import { localizeLegacyDefault } from '../../lib/legacyDefaults';
import { boxToStyle, SCENE_INTERACTIONS } from '../../data/sceneInteractions';

function trackArtTilt(event: PointerEvent<HTMLDivElement>) {
  if (
    event.pointerType !== 'mouse' ||
    !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches
  ) return;
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const py = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  el.style.setProperty('--stage-rx', `${(-py * 3.5).toFixed(2)}deg`);
  el.style.setProperty('--stage-ry', `${(px * 4.2).toFixed(2)}deg`);
}

function resetArtTilt(event: PointerEvent<HTMLDivElement>) {
  const el = event.currentTarget;
  el.style.setProperty('--stage-rx', '0deg');
  el.style.setProperty('--stage-ry', '0deg');
}

function sparkPath(cx: number, cy: number, r: number) {
  const inner = Math.round(r * 0.2);
  return `M${cx} ${cy - r}Q${cx + inner} ${cy - inner} ${cx + r} ${cy}Q${cx + inner} ${cy + inner} ${cx} ${cy + r}Q${cx - inner} ${cy + inner} ${cx - r} ${cy}Q${cx - inner} ${cy - inner} ${cx} ${cy - r}Z`;
}

export function HeroSection(props: SiteSettingsProps) {
  const { settings } = props;
  const { language, t } = useI18n();
  const [pets, setPets] = useState(0);
  const [launches, setLaunches] = useState(0);
  const greeting = t('home.hero.eyebrow');

  const introText =
    language === 'zh'
      ? settings?.site_intro || t('home.hero.defaultIntro')
      : t('home.hero.defaultIntro');

  const currentlyText = language === 'zh'
    ? localizeLegacyDefault(settings?.currently?.text, language, t, 'home.hero.defaultCurrently')
    : t('home.hero.defaultCurrently');
  const basedInText = language === 'zh'
    ? localizeLegacyDefault(settings?.based_in, language, t, 'home.hero.defaultLocation')
    : t('home.hero.defaultLocation');

  const heroCfg = SCENE_INTERACTIONS['hero-studio'];

  return (
    <section id="home" className="home-section">
      <div className="container studio-hero-stage">
        <div className="hero-copy">
          <div className="hero-badge-row">
            <Link
              to="/admin/login"
              className="eyebrow studio-eyebrow-line"
              aria-label={`${greeting} · ${t('common.nav.adminLogin')}`}
            >
              <i className="studio-pulse-dot" aria-hidden="true" />
              {greeting}
            </Link>
          </div>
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
            <span className="hero-verb">{t('home.hero.verb')} </span>
            <span className="hero-last">{t('home.hero.suffix')}</span>
          </h1>
          <SiteSettingsState {...props} />
          <p className="hero-description">
            {language === 'zh'
              ? introText.split(/(?<=[。！？])/u).map((sentence, index) => (
                <span key={index}>{sentence}</span>
              ))
              : introText}
          </p>
          <div className="cta-row">
            <CTAButton href={`/${language}/notes`}>{t('actions.readNotes')}</CTAButton>
            <CTAButton href={`/${language}/contact`} secondary>
              {t('actions.letsTalk')}
            </CTAButton>
          </div>
          <div className="hero-meta">
            <p className="hero-meta-item">
              <span className="sr-only">{t('home.hero.currently')} </span>
              {currentlyText}
            </p>
            <p className="hero-meta-item">
              <span className="hero-meta-sep" aria-hidden="true" />
              <MapPin size={15} aria-hidden="true" />
              <span className="sr-only">{t('home.hero.basedIn')} </span>
              {basedInText}
            </p>
          </div>
        </div>

        <div
          className="hero-art"
          onPointerMove={trackArtTilt}
          onPointerLeave={resetArtTilt}
        >
          <div className="hero-person">
            <SketchIllustration
              name="hero-studio"
              alt={t('home.hero.illustrationAlt')}
              eager
              launches={launches}
              overlay={(geo) => {
                const orbitCenter = geo.toSvg(heroCfg.orbitCenter);
                const orbitFar = geo.toSvg(heroCfg.orbitFar);
                const ripple = geo.toSvg(heroCfg.catRipple);
                const planeStart = geo.toSvg(heroCfg.planeLaunch);
                const planeEnd = geo.toSvg(heroCfg.planeTarget);
                const hearts = geo.toSvg(heroCfg.heartsAnchor);
                const nap = geo.toSvg(heroCfg.napAnchor);
                const sparks = heroCfg.sparks.map(geo.toSvg);
                return (
                  <>
                    <button
                      className="scene-hotspot scene-hotspot-plane hero-plane"
                      style={boxToStyle(heroCfg.planeHotspot)}
                      type="button"
                      aria-label={t('home.hero.launchPlane')}
                      data-plays={launches}
                      onClick={() => setLaunches((n) => n + 1)}
                    />
                    <button
                      className="hero-cat"
                      style={boxToStyle(heroCfg.catHotspot)}
                      type="button"
                      aria-label={t('home.hero.petCat')}
                      onClick={() => setPets((n) => n + 1)}
                    />
                    <svg
                      key={`pet-${pets}`}
                      className={pets ? 'hero-ink is-petted' : 'hero-ink'}
                      viewBox={geo.viewBox}
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle className="orbit-trace" cx={orbitCenter.x} cy={orbitCenter.y} r={geo.toSvgRadius(0.44)} strokeWidth="4" strokeDasharray="18 24" pathLength="100" />
                      <circle className="orbit-trace orbit-far" cx={orbitFar.x} cy={orbitFar.y} r={geo.toSvgRadius(heroCfg.orbitFar.r)} strokeWidth="5" pathLength="100" />
                      <circle className="orbit-ripple" cx={ripple.x} cy={ripple.y} r={geo.toSvgRadius(heroCfg.catRipple.r)} strokeWidth="5" />
                      <g className="sky-sparks" fill="currentColor" stroke="none">
                        <path d={sparkPath(sparks[0].x, sparks[0].y, 26)} />
                        <path d={sparkPath(sparks[1].x, sparks[1].y, 20)} />
                        <path d={sparkPath(sparks[2].x, sparks[2].y, 16)} />
                      </g>
                      {pets > 0 && (
                        <g className="cat-hearts" strokeWidth="5">
                          <path d={`M${hearts.x - 6} ${hearts.y + 12}C${hearts.x - 52} ${hearts.y - 10} ${hearts.x - 28} ${hearts.y - 42} ${hearts.x - 10} ${hearts.y - 21}C${hearts.x + 6} ${hearts.y - 47} ${hearts.x + 36} ${hearts.y - 25} ${hearts.x - 6} ${hearts.y + 12}Z`} />
                          <path d={`M${hearts.x + 58} ${hearts.y - 18}C${hearts.x + 32} ${hearts.y - 47} ${hearts.x + 59} ${hearts.y - 56} ${hearts.x + 63} ${hearts.y - 38}C${hearts.x + 84} ${hearts.y - 53} ${hearts.x + 88} ${hearts.y - 25} ${hearts.x + 58} ${hearts.y - 18}Z`} />
                          <path d={`M${hearts.x - 50} ${hearts.y - 30}C${hearts.x - 82} ${hearts.y - 54} ${hearts.x - 55} ${hearts.y - 68} ${hearts.x - 46} ${hearts.y - 48}C${hearts.x - 30} ${hearts.y - 65} ${hearts.x - 20} ${hearts.y - 41} ${hearts.x - 50} ${hearts.y - 30}Z`} />
                        </g>
                      )}
                      <g className="cat-nap" strokeWidth="6">
                        <path d={`M${nap.x} ${nap.y}l18-4-13 22 18-4`} />
                        <path d={`M${nap.x + 36} ${nap.y - 58}l24 2-26 22 24 2`} />
                      </g>
                    </svg>
                    <svg
                      key={`flight-${launches}`}
                      className={`scene-fx scene-fx-plane${launches > 0 ? ' is-playing' : ''}`}
                      viewBox={geo.viewBox}
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {launches > 0 && (
                        <>
                          <path
                            className="fx-plane-arc"
                            d={`M${planeStart.x} ${planeStart.y} C ${planeStart.x + 70} ${planeStart.y - 140}, ${planeEnd.x - 110} ${planeEnd.y - 40}, ${planeEnd.x + 38} ${planeEnd.y - 56}`}
                            strokeWidth="4.5"
                            strokeDasharray="14 12"
                          />
                          <path className="fx-spark" d={sparkPath(planeEnd.x - 32, planeEnd.y + 30, 18)} fill="currentColor" stroke="none" />
                          <path className="fx-spark fx-delay-1" d={sparkPath(planeEnd.x + 24, planeEnd.y - 26, 14)} fill="currentColor" stroke="none" />
                        </>
                      )}
                    </svg>
                    <FlyingProp play={launches} />
                  </>
                );
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
