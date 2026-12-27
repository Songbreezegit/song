import { ArrowUpRight } from 'lucide-react';
import type { PointerEvent } from 'react';
import { ProjectCover } from './ProjectCover';
import type { Project } from '../data/portfolioData';
import { useI18n } from '../i18n/useI18n';

// Measure the stationary frame so the cover's own tilt cannot move its hit area.
function trackCover(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  const frame = event.currentTarget;
  const bounds = frame.getBoundingClientRect();
  const fraction = (n: number) => String(Math.min(1, Math.max(0, n)));
  frame.style.setProperty('--cover-x', fraction((event.clientX - bounds.left) / bounds.width));
  frame.style.setProperty('--cover-y', fraction((event.clientY - bounds.top) / bounds.height));
}

export function ProjectCard({
  project,
  onSelect,
  variant = '',
}: {
  project: Project;
  onSelect: (p: Project) => void;
  variant?: string;
}) {
  const { t } = useI18n();

  return (
    <article className={`project-card ${variant}`}>
      <button
        className="project-link"
        aria-haspopup="dialog"
        onClick={() => onSelect(project)}
        aria-label={t('work.viewAria', { title: project.title })}
      >
        <div
          className="project-stage"
          onPointerMove={trackCover}
          onPointerLeave={event => {
            event.currentTarget.style.removeProperty('--cover-x');
            event.currentTarget.style.removeProperty('--cover-y');
          }}
        >
          <div className="project-tilt">
            <ProjectCover src={project.coverImage} alt={project.title} defer />
          </div>
        </div>
        <div className="project-copy">
          <div className="project-meta-row">
            <h3>
              <span>{project.title}</span>
            </h3>
            {project.categoryLabel && <span className="studio-meta-pill">{project.categoryLabel}</span>}
            <span className="studio-circle-arrow" aria-hidden="true">
              <ArrowUpRight size={18} />
            </span>
          </div>
          <p>{project.description}</p>
        </div>
      </button>
    </article>
  );
}
