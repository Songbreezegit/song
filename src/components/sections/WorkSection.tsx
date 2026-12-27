import { useMemo } from 'react';
import { useArchivePresence } from '../../hooks/useArchivePresence';
import { ArrowRight } from 'lucide-react';
import { DataState, type DataStateProps } from '../DataState';
import { type Project, resolveProject } from '../../data/portfolioData';
import { SketchIllustration } from '../SketchIllustration';
import { SceneFxOverlay } from '../SceneFxOverlay';
import { SectionDivider, StudioOrb, WorkOpenSourceBadge } from '../PublicVectors';
import { ProjectCard } from '../ProjectCard';
import { ScrollReveal } from '../ScrollReveal';
import { useI18n } from '../../i18n/useI18n';

const selectedIds = ['lizhang', 'fuji-photo', 'online-exam', 'dev-tools'];

export function WorkSection({
  onSelectProject,
  projects,
  loading,
  error,
  onRetry,
}: {
  onSelectProject: (p: Project) => void;
  projects: Project[];
} & Omit<DataStateProps, 'empty'>) {
  const { language, t } = useI18n();

  const resolvedProjects = useMemo(() => {
    return projects.map((p) => resolveProject(p, language));
  }, [projects, language]);

  const dataList = loading || error ? [] : resolvedProjects;
  const matched = dataList.filter((p) => selectedIds.includes(p.id) || p.featured).slice(0, 4);
  const selected = matched.length > 0 ? matched : dataList.slice(0, 4);
  const other = dataList.filter((p) => !selected.some((s) => s.id === p.id));
  const { expanded, mounted, toggle, archiveRef } = useArchivePresence(other.length > 0);

  const dividerText = language === 'zh'
    ? '更多在路上'
    : language === 'ja'
      ? 'さらに探索する…'
      : 'More to explore…';

  return (
    <section id="work" className="section work-section">
      <div className="container">
        <ScrollReveal className="studio-section-bar work-heading">
          <div className="studio-section-copy">
            <div className="studio-section-eyebrow">
              <StudioOrb tone="coral" size={20} />
              <p className="eyebrow">{t('work.eyebrow')}</p>
            </div>
            <h2>
              {t('work.titleMain')}
              <br />
              <span className="sage-text">{t('work.titleSub')}</span>
            </h2>
            <p className="section-intro">{t('work.intro')}</p>
          </div>
          <div className="work-illustration studio-sketch-open">
            <SketchIllustration
              name="work-studio"
              alt={t('work.illustrationAlt')}
              overlay={(geometry) => (
                <SceneFxOverlay
                  scene="work-studio"
                  geometry={geometry}
                  label={t('work.interactLabel')}
                />
              )}
            />
          </div>
        </ScrollReveal>

        <DataState
          loading={loading}
          error={error}
          empty={!projects.length}
          onRetry={onRetry}
          emptyMessage={t('work.emptyMessage')}
        />

        <div className="project-grid">
          {selected.map((p, i) => (
            <ScrollReveal key={p.id} className="project-slot" delayMs={(i % 2) * 55}>
              <ProjectCard
                project={p}
                onSelect={onSelectProject}
                variant={i === 0 ? 'featured-project' : ''}
              />
            </ScrollReveal>
          ))}
        </div>

        {other.length > 0 && (
          <div className="work-tail">
            <WorkOpenSourceBadge />
            <div className="work-more">
              <button
                className="studio-pill-btn text-link"
                aria-expanded={expanded}
                aria-controls="more-projects"
                onClick={toggle}
              >
                {expanded ? t('work.collapse') : t('work.moreCount', { count: other.length })}
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}

        <div ref={archiveRef} id="more-projects" hidden={!expanded} inert={!expanded} className="project-archive">
          {mounted && other.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onSelect={onSelectProject}
              variant="compact-project"
            />
          ))}
        </div>

        <SectionDivider text={dividerText} />
      </div>
    </section>
  );
}
