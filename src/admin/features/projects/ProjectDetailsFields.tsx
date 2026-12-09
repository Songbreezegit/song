import { Plus, Trash2 } from 'lucide-react';
import type { useProjectEditor } from './useProjectEditor';
import { CONTENT_LANGUAGE_INFO } from '../../../lib/contentI18n';

export function ProjectDetailsFields({ editor }: { editor: ReturnType<typeof useProjectEditor> }) {
  const {
    draft,
    activeLang,
    activeFields,
    setActiveLangField,
    newTechInput,
    setNewTechInput,
    newFeatureInput,
    setNewFeatureInput,
    handleAddTech,
    handleRemoveTech,
    handleAddFeature,
    handleUpdateFeature,
    handleRemoveFeature,
    handleAddChallenge,
    handleRemoveChallenge,
    handleChallengeChange,
  } = editor;

  const idPrefix = activeLang === 'zh' ? 'project' : `project-${activeLang}`;
  const langLabel = CONTENT_LANGUAGE_INFO[activeLang].nativeLabel;
  const isZh = activeLang === 'zh';

  return (<>
    <div className="admin-card admin-editor-section" id="project-details">
      <div className="admin-card-header">
        <h3 className="admin-card-title">详细介绍与思考 · {langLabel}</h3>
      </div>

      <div className="admin-form-group">
        <label className="admin-label" htmlFor={`${idPrefix}-desc`}>卡片简介 (Description)</label>
        <textarea
          id={`${idPrefix}-desc`}
          className="admin-textarea"
          placeholder={isZh ? '在作品卡片上展示的简短描述...' : `输入 ${langLabel} 卡片简介...`}
          value={activeFields.description}
          onChange={e => setActiveLangField('description', e.target.value)}
          rows={2}
        />
        {!isZh && draft.description && (
          <p className="admin-i18n-ref">中文参考：{draft.description}</p>
        )}
      </div>

      <div className="admin-form-group">
        <label className="admin-label" htmlFor={`${idPrefix}-overview`}>项目背景与概览 (Overview)</label>
        <textarea
          id={`${idPrefix}-overview`}
          className="admin-textarea"
          placeholder={isZh ? '项目起因、所解决的核心痛点...' : `输入 ${langLabel} 项目背景与概览...`}
          value={activeFields.overview}
          onChange={e => setActiveLangField('overview', e.target.value)}
          rows={4}
        />
        {!isZh && draft.overview && (
          <p className="admin-i18n-ref">中文参考：{draft.overview}</p>
        )}
      </div>

      <div className="admin-form-group" style={{ marginBottom: 0 }}>
        <label className="admin-label" htmlFor={`${idPrefix}-dev-notes`}>工程思考与架构 (Development Notes)</label>
        <textarea
          id={`${idPrefix}-dev-notes`}
          className="admin-textarea"
          placeholder={isZh ? '技术选型、架构思路与实现考量...' : `输入 ${langLabel} 工程思考与架构...`}
          value={activeFields.development_notes}
          onChange={e => setActiveLangField('development_notes', e.target.value)}
          rows={3}
        />
        {!isZh && draft.development_notes && (
          <p className="admin-i18n-ref">中文参考：{draft.development_notes}</p>
        )}
      </div>
    </div>

    <div className="admin-grid-2 admin-editor-section" id="project-features">
      <div className="admin-card">
        <div className="admin-card-header">
          <h3 className="admin-card-title">技术栈 (Tech Stack · 全语言共享)</h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <input
            aria-label="添加技术标签"
            type="text"
            className="admin-input"
            placeholder="例如：TypeScript, React 19"
            value={newTechInput}
            onChange={e => setNewTechInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTech();
              }
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={handleAddTech}
          >
            <Plus size={14} />
            <span>添加</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {draft.tech_stack.map((tech, idx) => (
            <span key={idx} className="admin-tag-pill">
              {tech}
              <button
                aria-label={`移除技术标签 ${tech}`}
                type="button"
                className="admin-tag-remove"
                onClick={() => handleRemoveTech(idx)}
              >
                ×
              </button>
            </span>
          ))}
          {draft.tech_stack.length === 0 && (
            <span style={{ fontSize: '13px', color: 'var(--admin-text-muted)' }}>尚未添加技术标签</span>
          )}
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card-header">
          <h3 className="admin-card-title">核心功能特性 · {langLabel}</h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <input
            aria-label={`添加 ${langLabel} 功能特性`}
            type="text"
            className="admin-input"
            placeholder={isZh ? '添加一行功能点特性...' : `添加 ${langLabel} 功能特性...`}
            value={newFeatureInput}
            onChange={e => setNewFeatureInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddFeature();
              }
            }}
          />
          <button
            type="button"
            className="admin-btn admin-btn-secondary admin-btn-sm"
            onClick={handleAddFeature}
          >
            <Plus size={14} />
            <span>添加</span>
          </button>
        </div>

        <ul style={{ paddingLeft: 0, listStyle: 'none', margin: 0, fontSize: '13px' }}>
          {activeFields.features.map((feat, idx) => (
            <li key={idx} style={{ marginBottom: '8px' }}>
              <div className="admin-editor-inline">
                <input
                  type="text"
                  aria-label={`${langLabel} 功能特性 ${idx + 1}`}
                  className="admin-input"
                  value={feat}
                  onChange={e => handleUpdateFeature(idx, e.target.value)}
                />
                <button
                  type="button"
                  className="admin-btn admin-btn-danger admin-btn-sm"
                  onClick={() => handleRemoveFeature(idx)}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
        {!isZh && draft.features.length > 0 && (
          <p className="admin-i18n-ref">中文共有 {draft.features.length} 条功能特性供参考</p>
        )}
      </div>
    </div>

    <div className="admin-card">
      <div className="admin-card-header">
        <h3 className="admin-card-title">挑战与解决方案 · {langLabel}</h3>
        <button
          type="button"
          className="admin-btn admin-btn-secondary admin-btn-sm"
          onClick={handleAddChallenge}
        >
          <Plus size={14} />
          <span>添加条目</span>
        </button>
      </div>

      {activeFields.challenges_solutions.length === 0 ? (
        <p style={{ color: 'var(--admin-text-muted)', fontSize: '13px', margin: 0 }}>
          暂未记录{langLabel}攻坚挑战。点击上方“添加条目”记录关键难点与解法。
        </p>
      ) : (
        activeFields.challenges_solutions.map((item, idx) => (
          <div key={idx} className="admin-section-block">
            <div className="admin-section-header">
              <span className="admin-section-title">挑战与解法 #{idx + 1}</span>
              <button
                type="button"
                className="admin-btn admin-btn-danger admin-btn-sm"
                onClick={() => handleRemoveChallenge(idx)}
                aria-label={`删除挑战与解法 ${idx + 1}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
            <div className="admin-form-group">
              <label className="admin-label" htmlFor={`${idPrefix}-challenge-${idx}`}>遇到的难点 (Challenge)</label>
              <input
                id={`${idPrefix}-challenge-${idx}`}
                type="text"
                className="admin-input"
                placeholder="描述当时遇到的技术阻碍或架构权衡..."
                value={item.challenge}
                onChange={e => handleChallengeChange(idx, 'challenge', e.target.value)}
              />
            </div>
            <div className="admin-form-group" style={{ marginBottom: 0 }}>
              <label className="admin-label" htmlFor={`${idPrefix}-solution-${idx}`}>解法与实践 (Solution)</label>
              <textarea
                id={`${idPrefix}-solution-${idx}`}
                className="admin-textarea"
                placeholder="详细记录如何解决以及最终方案..."
                value={item.solution}
                onChange={e => handleChallengeChange(idx, 'solution', e.target.value)}
                rows={2}
              />
            </div>
          </div>
        ))
      )}
    </div>
  </>);
}
