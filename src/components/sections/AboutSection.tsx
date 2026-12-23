import { SiteSettingsState, type SiteSettingsProps } from '../SiteSettingsState';
import { SketchIllustration } from '../SketchIllustration';
import { SceneFxOverlay } from '../SceneFxOverlay';
import { AboutTileIcon, SectionDivider, StudioOrb } from '../PublicVectors';
import { ScrollReveal } from '../ScrollReveal';
import { useI18n } from '../../i18n/useI18n';
import { localizeLegacyDefault } from '../../lib/legacyDefaults';

const DEFAULT_WHAT_I_BUILD = {
  zh: [
    { title: 'Android 应用', desc: '看重流畅交互、本地隐私与清晰架构。' },
    { title: '效率小工具', desc: '把重复琐事收进轻量工具和命令行里。' },
    { title: '个人网页', desc: '安静耐看、细节扎实，也兼顾无障碍。' },
  ],
  en: [
    { title: 'Native Mobile Apps', desc: 'Prioritizing fluid micro-interactions, offline privacy, and clean architecture.' },
    { title: 'Productivity Tools', desc: 'Condensing repetitive workflows into single-click utilities and CLI tools.' },
    { title: 'Personal Web Spaces', desc: 'Creating quiet, accessible digital spaces with editorial craft and attention to detail.' },
  ],
  ja: [
    { title: 'Native Mobile Apps', desc: '滑らかな操作感、厳格なローカルプライバシー、美しいアーキテクチャ設計を追求。' },
    { title: 'Productivity Tools', desc: '頻繁で煩雑な日常のタスクを、ワンクリックで完結する軽量ツールやCLIに凝縮。' },
    { title: 'Personal Web Spaces', desc: '静謐な美意識、工芸的なディテール、アクセシビリティを両立したWeb空間の構築。' },
  ],
};

const DEFAULT_PATHS = {
  zh: [
    { year: '2022', event: '考入大学计算机专业，开始系统学习软件工程' },
    { year: '2023', event: '深入 Android 原生开发与现代 Web 前端' },
    { year: '2024', event: '独立完成多款开源项目，构建个人技术沉淀' },
    { year: '2025', event: '探索大模型在端侧与工作流中的智能落地' },
  ],
  en: [
    { year: '2022', event: 'Began CS degree, exploring foundational software engineering' },
    { year: '2023', event: 'Deep dive into Android native development & modern web frontend' },
    { year: '2024', event: 'Shipped independent open-source projects & technical tools' },
    { year: '2025', event: 'Exploring LLMs in edge intelligence and daily workflows' },
  ],
  ja: [
    { year: '2022', event: '大学の情報科学専攻に入学、ソフトウェア工学の探求を開始' },
    { year: '2023', event: 'ネイティブAndroid開発とモダンWebフロントエンドに専念' },
    { year: '2024', event: '複数のオープンソース作品を公開、個人ツールの開発に注力' },
    { year: '2025', event: 'エッジAIと開発ワークフローの知能化を探求中' },
  ],
};

export function AboutSection(props: SiteSettingsProps) {
  const { settings } = props;
  const { language, t } = useI18n();
  const about = settings?.about;

  const greeting = language === 'zh' ? about?.greeting || t('about.introGreeting') : t('about.introGreeting');
  const bio = language === 'zh' ? about?.bio || t('about.whoIAm.bio') : t('about.whoIAm.bio');
  const location = language === 'zh' ? about?.location || t('about.whoIAm.location') : t('about.whoIAm.location');
  const basedIn = language === 'zh'
    ? localizeLegacyDefault(settings?.based_in, language, t, 'home.hero.defaultLocation')
    : language === 'ja' ? '中国・重慶' : 'Chongqing, China';

  const buildingVal =
    language === 'zh'
      ? settings?.currently?.building || '松屿（个人笔记与数字空间）'
      : language === 'ja'
        ? 'SONG ISLE（個人技術アーカイブ＆デジタル空間）'
        : 'SONG ISLE (Personal digital space & technical archive)';

  const learningVal =
    language === 'zh'
      ? settings?.currently?.learning || 'AI 与日常应用结合'
      : language === 'ja'
        ? 'AI × アプリケーション開発（エッジ知能と実践）'
        : 'AI × Application Engineering (Edge intelligence & workflow tooling)';

  const exploringVal =
    language === 'zh'
      ? settings?.currently?.exploring || '开发工具 / AI / Web 与 Android'
      : 'Developer Tools / AI / Web & Android';

  const whatIBuildItems =
    language === 'zh' && about?.whatIDo?.length ? about.whatIDo : DEFAULT_WHAT_I_BUILD[language];

  const pathItems =
    language === 'zh' && about?.path?.length ? about.path : DEFAULT_PATHS[language];

  return (
    <section id="about" className="section about-section">
      <div className="container">
        <SiteSettingsState {...props} />
        <div className="about-open-top">
          <ScrollReveal className="about-bio">
            <div className="studio-section-eyebrow">
              <StudioOrb tone="coral" size={20} />
              <p className="eyebrow">{t('about.eyebrow')}</p>
            </div>
            <h2 className="about-headline">
              {t('about.titleMain')}
              {t('about.titleSub1')}
              <span className="sage-text">{t('about.titleSub2')}</span>
            </h2>
            <p className="about-greeting">{greeting}</p>
            <p className="about-bio-text">{bio}</p>
            <div className="about-meta-pills">
              <span className="studio-meta-pill">{location}</span>
              <span className="studio-meta-pill">{t('about.role')}</span>
            </div>
          </ScrollReveal>

          <ScrollReveal className="about-illustration studio-sketch-open">
            <SketchIllustration
              name="about-studio"
              alt={t('about.illustrationAlt')}
              overlay={(geometry) => (
                <SceneFxOverlay
                  scene="about-studio"
                  geometry={geometry}
                  label={t('about.interactLabel')}
                />
              )}
            />
          </ScrollReveal>
        </div>

        <div className="about-open-columns">
          <ScrollReveal className="about-now">
            <div className="bento-card-head">
              <AboutTileIcon kind="spark" />
              <p className="eyebrow">{t('about.whatLearning.eyebrow')}</p>
            </div>
            <h3>{t('about.whatLearning.title')}</h3>
            <dl className="about-now-list">
              <div>
                <dt>{t('about.whatLearning.building')}</dt>
                <dd>{buildingVal}</dd>
              </div>
              <div>
                <dt>{t('about.whatLearning.learning')}</dt>
                <dd>{learningVal}</dd>
              </div>
              <div>
                <dt>{t('about.whatLearning.exploring')}</dt>
                <dd>{exploringVal}</dd>
              </div>
            </dl>
          </ScrollReveal>

          <ScrollReveal className="about-build" delayMs={55}>
            <div className="bento-card-head">
              <AboutTileIcon kind="code" />
              <p className="eyebrow">{t('about.whatBuild.eyebrow')}</p>
            </div>
            <div className="about-build-list">
              {whatIBuildItems.map((item) => (
                <div key={item.title} className="about-build-item">
                  <h4>{item.title}</h4>
                  <p>{item.desc}</p>
                </div>
              ))}
            </div>
          </ScrollReveal>

          <ScrollReveal className="about-life" delayMs={110}>
            <div className="bento-card-head">
              <AboutTileIcon kind="mountain" />
              <p className="eyebrow">{t('about.awayFromKeyboard.eyebrow')}</p>
            </div>
            <h3>
              {t('about.awayFromKeyboard.title1')}
              <br />
              {t('about.awayFromKeyboard.title2')}
            </h3>
            <p>{t('about.awayFromKeyboard.desc')}</p>
            <span className="studio-meta-pill">{basedIn}</span>
          </ScrollReveal>
        </div>

        <details className="about-details">
          <summary>{t('about.details.summary')}</summary>
          <div className="about-details-grid">
            <div>
              <h3>{t('about.details.toolkit')}</h3>
              {(about?.techStack || []).map((g) => (
                <p key={g.category}>
                  <strong>{g.category}</strong>
                  <br />
                  {g.items.join(' / ')}
                </p>
              ))}
            </div>
            <div>
              <h3>{t('about.details.path')}</h3>
              {pathItems.map((s) => (
                <p key={s.year}>
                  <strong>{s.year}</strong> {s.event}
                </p>
              ))}
            </div>
          </div>
        </details>

        <SectionDivider text={t('about.dividerAlt')} />
      </div>
    </section>
  );
}
