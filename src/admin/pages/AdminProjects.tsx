import { FolderKanban, Image, Star, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchAllProjects, deleteProject, updateProjectStatus } from '../../services/projectService';
import type { ProjectRecord } from '../../types/database';
import { safeImageUrl } from '../../lib/safeUrl';
import { useContentCollection } from '../hooks/useContentCollection';
import { ContentCollection } from '../components/ContentCollection';
import { TranslationBadges } from '../components/TranslationBadges';

const config = { label: '项目', load: fetchAllProjects, remove: deleteProject, updateStatus: updateProjectStatus };

export function AdminProjects() {
  const collection = useContentCollection<ProjectRecord>(config);
  return (
    <ContentCollection
      label="项目"
      description="整理作品与工具，支持中英日三语内容维护与结构化内容包导入。"
      icon={FolderKanban}
      basePath="/admin/projects"
      records={collection.data}
      loading={collection.loading}
      error={collection.error}
      feedback={collection.feedback}
      pendingKey={collection.pendingKey}
      onReload={collection.reload}
      onStatusChange={collection.changeStatus}
      onDelete={collection.remove}
      extraActions={
        <Link to="/admin/import?kind=project" className="admin-btn admin-btn-secondary">
          <Upload size={15} />导入内容包
        </Link>
      }
      getCategoryLabel={project => project.category_label || project.category}
      getSearchText={project => [
        project.title,
        project.subtitle,
        project.slug,
        project.category,
        project.category_label,
        project.year,
        project.translations?.en?.title,
        project.translations?.en?.subtitle,
        project.translations?.ja?.title,
        project.translations?.ja?.subtitle,
        ...(project.tech_stack || []),
      ].filter(Boolean).join(' ')}
      renderLeading={project => {
        const coverUrl = safeImageUrl(project.cover_image);
        return coverUrl
          ? <img className="admin-content-thumb" src={coverUrl} alt="" loading="lazy" />
          : <span className="admin-content-thumb admin-content-thumb-placeholder"><Image size={20} aria-hidden="true" /></span>;
      }}
      detailColumn={{
        label: '年份与语言',
        render: project => (
          <div className="admin-content-meta">
            <span>{project.year || '未设置'}</span>
            {project.featured && <span className="admin-featured-label"><Star size={12} fill="currentColor" />精选</span>}
            <TranslationBadges kind="project" record={project} />
          </div>
        ),
      }}
    />
  );
}
