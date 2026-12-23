import { useLocation, useNavigate } from 'react-router-dom';
import { SUPPORTED_LANGUAGES, LANGUAGE_METAS } from '../i18n/config';
import type { SupportedLanguage } from '../i18n/types';
import { useI18n } from '../i18n/useI18n';
import { buildLocalizedPath, setStoredLanguage } from '../i18n/utils';

interface LanguageSwitcherProps {
  variant?: 'desktop' | 'mobile';
  className?: string;
  onLanguageSelect?: () => void;
}

export function LanguageSwitcher({
  className = '',
  onLanguageSelect,
}: LanguageSwitcherProps) {
  const { language, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSwitch = (target: SupportedLanguage) => {
    if (target === language) {
      onLanguageSelect?.();
      return;
    }
    // The URL controls the provider. Its setLanguage callback would push a second entry.
    setStoredLanguage(target);
    const targetPath = buildLocalizedPath(location.pathname, target);
    navigate(
      {
        pathname: targetPath,
        search: location.search,
        hash: location.hash,
      },
      { replace: false }
    );
    onLanguageSelect?.();
  };

  return (
    <div
      className={`lang-switcher-desktop ${className}`.trim()}
      role="group"
      aria-label={t('common.nav.ariaLangSwitcher')}
    >
      {SUPPORTED_LANGUAGES.map(lang => {
        const meta = LANGUAGE_METAS[lang];
        const isActive = language === lang;
        return (
          <span key={lang} className="lang-item-wrap">
            <button
              type="button"
              className={`lang-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => handleSwitch(lang)}
              aria-pressed={isActive}
              aria-label={t('common.nav.ariaSwitchLang', { lang: meta.label })}
            >
              {meta.short}
            </button>
          </span>
        );
      })}
    </div>
  );
}
