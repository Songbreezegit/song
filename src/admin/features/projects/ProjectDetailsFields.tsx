import { Plus, Trash2 } from 'lucide-react';
import type { useProjectEditor } from './useProjectEditor';
import { AdminMotionGroup } from '../../components/AdminMotionGroup';
import { useRowKeys } from '../../hooks/useRowKeys';

export function ProjectDetailsFields({ editor }: { editor: ReturnType<typeof useProjectEditor> }) {
  const { draft, setField, newTechInput, setNewTechInput, newFeatureInput, setNewFeatureInput,
    handleAddTech, handleRemoveTech, handleAddFeature, handleRemoveFeature, handleAddChallenge, handleRemoveChallenge, handleChallengeChange } = editor;
  const features = useRowKeys(draft.features.length);
  const challenges = useRowKeys(draft.challenges_solutions.length);
  const addFeature = () => {
    if (newFeatureInput.trim()) features.insert();
    handleAddFeature();
  };
  return (<>
        <div className="admin-card admin-editor-section" id="project-details">
          <div className="admin-card-header">
            <h3 className="admin-card-title">详细介绍与思考</h3>
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="project-desc">卡片简介</label>
            <textarea
              id="project-desc"
              className="admin-textarea"
              value={draft.description}
              onChange={(e) => setField('description', e.target.value)}
              rows={2}
            />
          </div>

          <div className="admin-form-group">
            <label className="admin-label" htmlFor="project-overview">项目背景与概览</label>
            <textarea
              id="project-overview"
              className="admin-textarea"
              value={draft.overview}
              onChange={(e) => setField('overview', e.target.value)}
              rows={4}
            />
          </div>

          <div className="admin-form-group" style={{ marginBottom: 0 }}>
            <label className="admin-label" htmlFor="project-dev-notes">工程思考与架构</label>
            <textarea
              id="project-dev-notes"
              className="admin-textarea"
              value={draft.development_notes}
              onChange={(e) => setField('development_notes', e.target.value)}
              rows={3}
            />
          </div>
        </div>

        {/* 3. Tech Stack & Features */}
        <div className="admin-grid-2 admin-editor-section" id="project-features">
          <div className="admin-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">技术栈</h3>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              <input
                aria-label="添加技术标签"
                type="text"
                className="admin-input"
                placeholder="例如：TypeScript, React 19"
                value={newTechInput}
                onChange={(e) => setNewTechInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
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

            <AdminMotionGroup className="admin-editor-tag-list" focusTarget="input">
              {draft.tech_stack.map((tech, idx) => (
                <span key={tech} className="admin-tag-pill">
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
            </AdminMotionGroup>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">核心功能</h3>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              <input
                aria-label="添加功能特性"
                type="text"
                className="admin-input"
                value={newFeatureInput}
                onChange={(e) => setNewFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addFeature();
                  }
                }}
              />
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={addFeature}
              >
                <Plus size={14} />
                <span>添加</span>
              </button>
            </div>

            <AdminMotionGroup as="ul" focusTarget="input" style={{ paddingLeft: '20px', margin: 0, fontSize: '13px', lineHeight: '1.8' }}>
              {draft.features.map((feat, idx) => (
                <li key={features.keys[idx]} style={{ marginBottom: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{feat}</span>
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger admin-btn-sm"
                      style={{ padding: '2px 6px', fontSize: '11px' }}
                      onClick={() => { features.remove(idx); handleRemoveFeature(idx); }}
                    >
                      删除
                    </button>
                  </div>
                </li>
              ))}
            </AdminMotionGroup>
          </div>
        </div>

        {/* 4. Challenges & Solutions */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h3 className="admin-card-title">挑战与解决方案</h3>
            <button
              type="button"
              className="admin-btn admin-btn-secondary admin-btn-sm"
              onClick={() => { challenges.insert(); handleAddChallenge(); }}
            >
              <Plus size={14} />
              <span>添加条目</span>
            </button>
          </div>

          <AdminMotionGroup focusTarget=".admin-card-header button">
            {draft.challenges_solutions.map((item, idx) => (
              <div key={challenges.keys[idx]} className="admin-section-block">
                <div className="admin-section-header">
                  <span className="admin-section-title">挑战与解法 #{idx + 1}</span>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger admin-btn-sm"
                    onClick={() => { challenges.remove(idx); handleRemoveChallenge(idx); }}
                    aria-label={`删除挑战与解法 ${idx + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="admin-form-group">
                  <label className="admin-label" htmlFor={`project-challenge-${idx}`}>遇到的难点</label>
                  <input
                    id={`project-challenge-${idx}`}
                    type="text"
                    className="admin-input"
                    value={item.challenge}
                    onChange={(e) => handleChallengeChange(idx, 'challenge', e.target.value)}
                  />
                </div>
                <div className="admin-form-group" style={{ marginBottom: 0 }}>
                  <label className="admin-label" htmlFor={`project-solution-${idx}`}>解法与实践</label>
                  <textarea
                    id={`project-solution-${idx}`}
                    className="admin-textarea"
                    value={item.solution}
                    onChange={(e) => handleChallengeChange(idx, 'solution', e.target.value)}
                    rows={2}
                  />
                </div>
              </div>
            ))}
          </AdminMotionGroup>
        </div>

  </>);
}
