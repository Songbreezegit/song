import { useMemo, useState } from 'react';
import { getArticleById, createArticle, updateArticle } from '../../../services/articleService';
import type { ArticleRecord, ContentLanguage, ContentStatus } from '../../../types/database';
import { useAdminEditor, type EditorConfig } from '../../hooks/useAdminEditor';
import { generateContentSlug } from '../../lib/content';
import { getArticleLanguageFields, type ArticleEditableFields } from '../../../lib/contentI18n';
import { evaluateArticlePublishChecks } from '../../../lib/contentPublishCheck';
import { createArticleDraft, articleToDraft, serializeArticleDraft, type ArticleDraft, type ArticleSection } from './articleForm';

const config: EditorConfig<ArticleRecord, ArticleDraft> = {
  createDraft: createArticleDraft, load: getArticleById, toDraft: articleToDraft, serialize: serializeArticleDraft,
  create: createArticle, update: updateArticle, listPath: '/admin/articles', missingMessage: '未找到指定文章',
  loadError: '加载文章失败', saveError: '保存文章失败', createSuccess: '文章已成功创建！', updateSuccess: '文章保存更新成功！',
};

function detectErrorLanguage(message: string): ContentLanguage | null {
  if (message.includes('[English]')) return 'en';
  if (message.includes('[日本語]')) return 'ja';
  if (message.includes('[中文]') || message.includes('请输入文章标题')) return 'zh';
  return null;
}

export function useArticleEditor(id?: string) {
  const editor = useAdminEditor(id, config);
  const { draft, savedRecord, setField } = editor;
  const [activeLang, setActiveLang] = useState<ContentLanguage>('zh');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<ContentLanguage>('zh');
  const [newTagInput, setNewTagInput] = useState('');

  const activeFields = useMemo(
    () => getArticleLanguageFields(draft, activeLang),
    [draft, activeLang]
  );

  const publishReport = useMemo(
    () => evaluateArticlePublishChecks(draft, savedRecord, current => serializeArticleDraft(current)),
    [draft, savedRecord]
  );

  const setActiveLangField = <K extends keyof ArticleEditableFields>(field: K, value: ArticleEditableFields[K]) => {
    if (activeLang === 'zh') {
      setField(field, value as ArticleDraft[K]);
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

  const setActiveContent = (updater: (current: ArticleDraft['content']) => ArticleDraft['content']) => {
    if (activeLang === 'zh') {
      setField('content', updater);
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      const currentContent = current.content || { lead: '', sections: [] };
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          content: updater(currentContent),
        },
      };
    });
  };

  const handleAddTag = () => {
    const tag = newTagInput.trim();
    if (!tag) return;
    if (activeLang === 'zh') {
      setField('tags', current => current.includes(tag) ? current : [...current, tag]);
    } else {
      setField('translations', prev => {
        const current = prev?.[activeLang] || {};
        const existing = current.tags || [];
        return {
          ...(prev || {}),
          [activeLang]: {
            ...current,
            tags: existing.includes(tag) ? existing : [...existing, tag],
          },
        };
      });
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (index: number) => {
    if (activeLang === 'zh') {
      setField('tags', current => current.filter((_, i) => i !== index));
      return;
    }
    setField('translations', prev => {
      const current = prev?.[activeLang] || {};
      return {
        ...(prev || {}),
        [activeLang]: {
          ...current,
          tags: (current.tags || []).filter((_, i) => i !== index),
        },
      };
    });
  };

  const handleCopyStructureFromZh = () => {
    if (activeLang === 'zh' || !draft.content.sections.length) return;
    const skeleton: ArticleSection[] = draft.content.sections.map(sec => ({
      heading: '',
      body: [''],
      ...(sec.quote !== undefined ? { quote: '' } : {}),
      ...(sec.code ? { code: { language: sec.code.language, filename: sec.code.filename || '', snippet: sec.code.snippet } } : {}),
      ...(sec.table ? { table: { headers: sec.table.headers.map(() => ''), rows: sec.table.rows.map(r => r.map(() => '')) } } : {}),
      ...(sec.callout ? { callout: { type: sec.callout.type, text: '' } } : {}),
    }));
    setActiveContent(current => ({ ...current, sections: skeleton }));
  };

  const handleSelectLang = (lang: ContentLanguage) => {
    setActiveLang(lang);
    setNewTagInput('');
  };

  const openPreview = (lang: ContentLanguage = activeLang) => {
    setPreviewLang(lang);
    setPreviewOpen(true);
  };

  const handleSubmit = async (status?: ContentStatus) => {
    try {
      serializeArticleDraft(draft, status ?? draft.status);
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
    setActiveContent,
    languageStates: publishReport.languages,
    publishReport,
    previewOpen,
    setPreviewOpen,
    previewLang,
    setPreviewLang,
    openPreview,
    handleSubmit,
    handleAutoSlug: () => setField('slug', generateContentSlug(draft.title)),
    newTagInput,
    setNewTagInput,
    handleAddTag,
    handleRemoveTag,
    handleCopyStructureFromZh,
  };
}
