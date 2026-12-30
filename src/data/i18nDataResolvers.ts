import type { SupportedLanguage } from '../i18n/types';
import type { Project, Article } from './portfolioData';
import { LIZHANG_RELEASE } from './projectReleases';
import { PROJECT_TRANSLATIONS } from './projectTranslations';

export function resolveProject(project: Project, lang: SupportedLanguage): Project {
  if (lang === 'zh') {
    if (project.slug !== 'lizhang') return project;
    const release = LIZHANG_RELEASE;

    // 后台中文介绍仍有首发版本号，只更新原有发行句，保留其余编辑内容。
    return {
      ...project,
      description: project.description.replace(
        '礼账 v1.0.0 已正式公开发行。',
        `礼账 v${release.versionName} 已正式公开发行。`,
      ),
      overview: project.overview.replace(
        '礼账 v1.0.0（25）已正式公开发行，适用于 Android 8.0 及以上。',
        `礼账 v${release.versionName}（${release.versionCode}）已正式公开发行，适用于 Android ${release.minAndroidVersion} 及以上。`,
      ),
    };
  }

  const translation = PROJECT_TRANSLATIONS[project.slug] || PROJECT_TRANSLATIONS[project.id];
  if (!translation) return project;

  const target = translation[lang] || (lang === 'ja' ? translation.en : undefined);
  if (!target) return project;

  return {
    ...project,
    title: target.title || project.title,
    subtitle: target.subtitle || project.subtitle,
    tagline: target.tagline || project.tagline,
    categoryLabel: target.categoryLabel || project.categoryLabel,
    description: target.description || project.description,
    overview: target.overview || project.overview,
    features: target.features || project.features,
    developmentNotes: target.developmentNotes || project.developmentNotes,
    challengesSolutions: target.challengesSolutions || project.challengesSolutions,
  };
}

export function resolveArticle(article: Article, lang: SupportedLanguage): Article & { isFallback: boolean } {
  if (article.lang === lang || lang === 'zh') {
    return { ...article, isFallback: false };
  }

  if (article.translations) {
    const direct = article.translations[lang];
    if (direct) {
      return {
        ...article,
        ...direct,
        content: direct.content || article.content,
        isFallback: false,
      };
    }
    if (lang === 'ja' && article.translations.en) {
      const enTrans = article.translations.en;
      return {
        ...article,
        ...enTrans,
        content: enTrans.content || article.content,
        isFallback: false,
      };
    }
  }

  return {
    ...article,
    isFallback: true,
  };
}
