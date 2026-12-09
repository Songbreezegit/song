import { useMemo, useState, type ChangeEvent } from 'react';
import { getProjectById, createProject, updateProject } from '../../../services/projectService';
import { uploadMedia } from '../../../services/mediaService';
import { useAdminEditor, type EditorConfig } from '../../hooks/useAdminEditor';
import { generateContentSlug } from '../../lib/content';
import { getProjectLanguageFields, type ProjectEditableFields } from '../../../lib/contentI18n';
import { evaluateProjectPublishChecks } from '../../../lib/contentPublishCheck';
import type { ContentLanguage, ContentStatus, ProjectRecord } from '../../../types/database';
import { createProjectDraft, projectToDraft, serializeProjectDraft, type ProjectDraft } from './projectForm';

const config: EditorConfig<ProjectRecord, ProjectDraft> = {
  createDraft: createProjectDraft, load: getProjectById, toDraft: projectToDraft, serialize: serializeProjectDraft,
  create: createProject, update: updateProject, listPath: '/admin/projects', missingMessage: '未找到指定项目',
  loadError: '加载项目失败', saveError: '保存项目失败', createSuccess: '项目创建成功！', updateSuccess: '项目保存更新成功！',
};

function detectErrorLanguage(message: string): ContentLanguage | null {
  if (message.includes('[English]')) return 'en';
  if (message.includes('[日本語]')) return 'ja';
  if (message.includes('[中文]') || message.includes('请输入项目标题')) return 'zh';
  return null;
}

export function useProjectEditor(id?: string) {
  const editor = useAdminEditor(id, config);
  const { draft, savedRecord, setField } = editor;
  const [activeLang, setActiveLang] = useState<ContentLanguage>('zh');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<ContentLanguage>('zh');
  const [newTechInput, setNewTechInput] = useState('');
  const [newFeatureInput, setNewFeatureInput] = useState('');

  const activeFields = useMemo(
    () => getProjectLanguageFields(draft, activeLang),
    [draft, activeLang]
  );

  const publishReport = useMemo(
    () => evaluateProjectPublishChecks(draft, savedRecord, current => serializeProjectDraft(current)),
    [draft, savedRecord]
  );

  const setActiveLangField = <K extends keyof ProjectEditableFields>(field: K, value: ProjectEditableFields[K]) => {
    if (activeLang === 'zh') {
      setField(field, value as ProjectDraft[K]);
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleAddTech = () => {
    const tech = newTechInput.trim();
    if (tech) setField('tech_stack', current => current.includes(tech) ? current : [...current, tech]);
    setNewTechInput('');
  };

  const handleAddFeature = () => {
    const feature = newFeatureInput.trim();
    if (!feature) return;
    if (activeLang === 'zh') {
      setField('features', current => [...current, feature]);
    } else {
      setField('translations', prev => {
        const current = prev?.[activeLang] || {};
        return {
          ...(prev || {}),
          [activeLang]: {
            ...current,
            features: [...(current.features || []), feature],
          },
        };
      });
    }
    setNewFeatureInput('');
  };

  const handleUpdateFeature = (index: number, value: string) => {
    if (activeLang === 'zh') {
      setField('features', current => current.map((item, idx) => idx === index ? value : item));
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          features: (current.features || []).map((item, idx) => idx === index ? value : item),
        },
      };
    });
  };

  const handleRemoveFeature = (index: number) => {
    if (activeLang === 'zh') {
      setField('features', current => current.filter((_, i) => i !== index));
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          features: (current.features || []).filter((_, i) => i !== index),
        },
      };
    });
  };

  const handleAddChallenge = () => {
    if (activeLang === 'zh') {
      setField('challenges_solutions', current => [...current, { challenge: '', solution: '' }]);
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          challenges_solutions: [...(current.challenges_solutions || []), { challenge: '', solution: '' }],
        },
      };
    });
  };

  const handleRemoveChallenge = (index: number) => {
    if (activeLang === 'zh') {
      setField('challenges_solutions', current => current.filter((_, i) => i !== index));
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          challenges_solutions: (current.challenges_solutions || []).filter((_, i) => i !== index),
        },
      };
    });
  };

  const handleChallengeChange = (index: number, field: 'challenge' | 'solution', value: string) => {
    if (activeLang === 'zh') {
      setField('challenges_solutions', current =>
        current.map((item, i) => i === index ? { ...item, [field]: value } : item)
      );
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          challenges_solutions: (current.challenges_solutions || []).map((item, i) =>
            i === index ? { ...item, [field]: value } : item
          ),
        },
      };
    });
  };

  const handleCoverUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await editor.run('cover', () => uploadMedia(file, 'projects'), {
      successMessage: '封面图片已上传，请保存项目以关联',
      onSuccess: ({ url }) => setField('cover_image', url),
    });
    input.value = '';
  };

  const handleSelectLang = (lang: ContentLanguage) => {
    setActiveLang(lang);
    setNewFeatureInput('');
  };

  const openPreview = (lang: ContentLanguage = activeLang) => {
    setPreviewLang(lang);
    setPreviewOpen(true);
  };

  const handleSubmit = async (status?: ContentStatus) => {
    try {
      serializeProjectDraft(draft, status ?? draft.status);
    } catch (error) {
      const targetLang = detectErrorLanguage(error instanceof Error ? error.message : '');
      if (targetLang) setActiveLang(targetLang);
    }
    return editor.save(status);
  };

  return {
    ...editor,
    activeLang,
    setActiveLang: handleSelectLang,
    activeFields,
    setActiveLangField,
    languageStates: publishReport.languages,
    publishReport,
    previewOpen,
    setPreviewOpen,
    previewLang,
    setPreviewLang,
    openPreview,
    uploadingCover: editor.pendingKey === 'cover',
    handleSubmit,
    handleAutoSlug: () => setField('slug', generateContentSlug(draft.title)),
    newTechInput,
    setNewTechInput,
    newFeatureInput,
    setNewFeatureInput,
    handleAddTech,
    handleRemoveTech: (index: number) => setField('tech_stack', current => current.filter((_, i) => i !== index)),
    handleAddFeature,
    handleUpdateFeature,
    handleRemoveFeature,
    handleAddChallenge,
    handleRemoveChallenge,
    handleChallengeChange,
    handleCoverUpload,
  };
}
