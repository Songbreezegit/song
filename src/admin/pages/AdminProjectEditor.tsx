import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Save, CheckCircle, Eye } from 'lucide-react';
import type { Project } from '../../data/portfolioData';
import { CONTENT_LANGUAGE_INFO } from '../../lib/contentI18n';
import { AdminFeedback } from '../components/AdminFeedback';
import { AdminLoading } from '../components/AdminLoading';
import { AdminQueryError } from '../components/AdminQueryError';
import { AdminEditorHeader, AdminEditorNavigation } from '../components/AdminEditorChrome';
import { AdminEditorPublishPanel } from '../components/AdminEditorPublishPanel';
import { MultilingualTabs } from '../components/MultilingualTabs';
import { ContentPreviewModal } from '../components/ContentPreviewModal';
import { getEditorSubmitStatus } from '../lib/editor';
import { projectCategories } from '../features/projects/projectForm';
import { useProjectEditor } from '../features/projects/useProjectEditor';
import { ProjectDetailsFields } from '../features/projects/ProjectDetailsFields';
import { ProjectCoverFields } from '../features/projects/ProjectCoverFields';

const sections = [
  { id: 'project-basics', label: '共享配置' },
  { id: 'project-i18n', label: '多语言内容' },
  { id: 'project-details', label: '介绍与功能' },
  { id: 'project-cover', label: '封面与链接' },
  { id: 'project-publishing', label: '发布设置' },
];

export function AdminProjectEditor() {
  const { id } = useParams<{ id: string }>();
  return <ProjectEditor key={id || 'new'} id={id} />;
}

function ProjectEditor({ id }: { id?: string }) {
  const editor = useProjectEditor(id);
  const {
    draft,
    setField,
    activeLang,
    setActiveLang,
    activeFields,
    setActiveLangField,
    languageStates,
    publishReport,
    previewOpen,
    setPreviewOpen,
    previewLang,
    setPreviewLang,
    openPreview,
    isNew,
    loading,
    saving,
    loadFailed,
    loadError,
    reload,
    feedback,
    uploadingCover,
    handleSubmit,
    handleAutoSlug,
    returnTo,
  } = editor;

  if (loading) return <AdminLoading message="正在加载项目数据..." />;
  if (loadError) {
    return (
      <>
        <Link to={returnTo} className="admin-btn admin-btn-secondary">返回列表</Link>
        <AdminQueryError error={loadError} onRetry={reload} />
      </>
    );
  }

  const disabled = saving || uploadingCover || loadFailed;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void handleSubmit(getEditorSubmitStatus(event));
  };

  const isZh = activeLang === 'zh';
  const idPrefix = isZh ? 'project' : `project-${activeLang}`;
  const langLabel = CONTENT_LANGUAGE_INFO[activeLang].nativeLabel;

  return (
    <div className="admin-editor-workspace">
      <AdminEditorHeader
        title={isNew ? '新建项目' : draft.title || '编辑项目'}
        description="共享配置仅需维护一次；中文、English、日本語在各自选项卡中独立编辑与验证。"
        backTo={returnTo}
        isDirty={editor.isDirty}
        saving={saving}
        lastSavedAt={editor.lastSavedAt}
        actions={
          <>
            {/* Enter in a single-line field must save the selected status, never default to the explicit draft action. */}
            <button type="submit" form="project-editor-form" className="admin-visually-hidden" tabIndex={-1} aria-hidden="true" disabled={disabled}>保存当前发布状态</button>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => openPreview(activeLang)}>
              <Eye size={15} />预览效果
            </button>
            <button type="submit" form="project-editor-form" name="save-status" value="draft" className="admin-btn admin-btn-secondary" disabled={disabled}><Save size={15} />存为草稿</button>
            <button type="submit" form="project-editor-form" name="save-status" value="published" className="admin-btn admin-btn-primary" disabled={disabled}><CheckCircle size={15} />保存并发布</button>
          </>
        }
      />
      <AdminFeedback feedback={feedback} />
      <AdminEditorNavigation sections={sections} />

      <form id="project-editor-form" noValidate onSubmit={submit}>
        <fieldset className="admin-editor-fields" disabled={saving || uploadingCover}>
          <div className="admin-editor-layout">
            <div className="admin-editor-main">
              <section className="admin-card admin-editor-section" id="project-basics">
                <div className="admin-card-header">
                  <h3 className="admin-card-title">共享基础配置（全语言共用，维护一次）</h3>
                  <span className="admin-label-desc">Slug、分类、年份与精选设置</span>
                </div>
                <div className="admin-grid-2">
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="project-slug">网址标识 (URL Slug) *</label>
                    <div className="admin-editor-inline">
                      <input
                        id="project-slug"
                        type="text"
                        className="admin-input"
                        placeholder="例如：lizhang"
                        value={draft.slug}
                        onChange={event => setField('slug', event.target.value)}
                        aria-describedby="project-slug-help"
                      />
                      <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={handleAutoSlug} title="根据中文标题生成">自动生成</button>
                    </div>
                    <p className="admin-label-desc" id="project-slug-help">公开链接中的唯一名称。切换语言不会改变 Slug。</p>
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="project-year">年份</label>
                    <input id="project-year" type="text" className="admin-input" placeholder="2026" value={draft.year} onChange={event => setField('year', event.target.value)} />
                  </div>
                </div>
                <div className="admin-grid-2">
                  <div className="admin-form-group">
                    <label className="admin-label" htmlFor="project-category">主分类</label>
                    <select id="project-category" className="admin-select" value={draft.category} onChange={event => setField('category', event.target.value as Project['category'])}>
                      {projectCategories.map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
                    </select>
                  </div>
                  <div className="admin-form-group" style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '6px' }}>
                    <label className="admin-editor-checkbox">
                      <input type="checkbox" checked={draft.featured} onChange={event => setField('featured', event.target.checked)} />
                      <span>设为首页精选项目 (Featured)</span>
                    </label>
                  </div>
                </div>
              </section>

              <section className="admin-card admin-editor-section" id="project-i18n">
                <div className="admin-card-header">
                  <h3 className="admin-card-title">多语言文案与介绍</h3>
                  <span className="admin-label-desc">切换语言选项卡仅编辑对应语言，不会互相覆盖</span>
                </div>

                <MultilingualTabs
                  activeLang={activeLang}
                  onSelectLang={setActiveLang}
                  states={languageStates}
                  onOpenPreview={openPreview}
                  panelIdPrefix="project-i18n"
                />

                <div
                  role="tabpanel"
                  id={`project-i18n-panel-${activeLang}`}
                  aria-labelledby={`project-i18n-tab-${activeLang}`}
                >
                  <div className="admin-grid-2">
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-title`}>
                        项目名称 (Title · {langLabel}) {isZh ? '*' : ''}
                      </label>
                      <input
                        id={`${idPrefix}-title`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '例如：LizhangApp' : `输入 ${langLabel} 项目名称...`}
                        value={activeFields.title}
                        onChange={event => setActiveLangField('title', event.target.value)}
                      />
                      {!isZh && draft.title && <p className="admin-i18n-ref">中文参考：{draft.title}</p>}
                    </div>
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-subtitle`}>
                        副标题 (Subtitle · {langLabel})
                      </label>
                      <input
                        id={`${idPrefix}-subtitle`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '例如：礼金记账' : `输入 ${langLabel} 副标题...`}
                        value={activeFields.subtitle}
                        onChange={event => setActiveLangField('subtitle', event.target.value)}
                      />
                      {!isZh && draft.subtitle && <p className="admin-i18n-ref">中文参考：{draft.subtitle}</p>}
                    </div>
                  </div>

                  <div className="admin-grid-2">
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-tagline`}>
                        一句话定位 (Tagline · {langLabel})
                      </label>
                      <input
                        id={`${idPrefix}-tagline`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '用一句话说明产品面向谁、解决什么问题' : `输入 ${langLabel} 一句话定位...`}
                        value={activeFields.tagline}
                        onChange={event => setActiveLangField('tagline', event.target.value)}
                      />
                      {!isZh && draft.tagline && <p className="admin-i18n-ref">中文参考：{draft.tagline}</p>}
                    </div>
                    <div className="admin-form-group">
                      <label className="admin-label" htmlFor={`${idPrefix}-category-label`}>
                        分类展示标签 ({langLabel})
                      </label>
                      <input
                        id={`${idPrefix}-category-label`}
                        type="text"
                        className="admin-input"
                        placeholder={isZh ? '例如：Android / Compose' : `留空则沿用中文标签（${draft.category_label || 'Android / Compose'}）`}
                        value={activeFields.category_label}
                        onChange={event => setActiveLangField('category_label', event.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </section>

              <ProjectDetailsFields editor={editor} />
              <ProjectCoverFields editor={editor} />
            </div>

            <aside className="admin-editor-aside" aria-label="项目发布设置">
              <AdminEditorPublishPanel
                prefix="project"
                formId="project-editor-form"
                status={draft.status}
                sortOrder={draft.sort_order}
                onStatusChange={value => setField('status', value)}
                onSortOrderChange={value => setField('sort_order', value)}
                checks={publishReport.checks}
                languageStates={languageStates}
                onOpenPreview={() => openPreview(activeLang)}
                saving={saving}
                disabled={disabled}
              />
              <div className="admin-editor-note">存为草稿会隐藏已发布的项目。保存当前状态会保留你选择的发布状态。</div>
            </aside>
          </div>
        </fieldset>
      </form>

      <ContentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        language={previewLang}
        onLanguageChange={setPreviewLang}
        payload={{ kind: 'project', draft }}
        languageStates={languageStates}
      />
    </div>
  );
}
