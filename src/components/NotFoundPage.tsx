import { Link } from 'react-router-dom';
import { Asset } from './Asset';
import { LanguageSwitcher } from './LanguageSwitcher';
import { FooterRegistration } from './Footer';
import { useI18n } from '../i18n/useI18n';
import { useTheme } from '../context/useTheme';
import { Moon, Sun, ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { LANGUAGE_METAS } from '../i18n/config';

export function NotFoundPage() {
  const { language, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const meta = LANGUAGE_METAS[language] || LANGUAGE_METAS.zh;
    document.documentElement.lang = meta.htmlLang;
    const brand = language === 'zh' ? '松屿 · SONG ISLE' : 'SONG ISLE';
    document.title = `404 · ${brand}`;
  }, [language]);

  return (
    <div className="not-found-page">
      <header className="site-header scrolled">
        <div className="container header-inner">
          <Link to={`/${language}/`} className="brand" aria-label={t('common.nav.ariaBrand')}>
            <Asset name="home-logo-wordmark" eager />
          </Link>
          <div className="header-actions">
            <LanguageSwitcher variant="desktop" />
            <button
              className="icon-button"
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
              }}
              aria-label={theme === 'dark' ? t('common.nav.ariaThemeLight') : t('common.nav.ariaThemeDark')}
            >
              {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="not-found-main container">
        <div className="not-found-content">
          <p className="not-found-badge">{t('common.notFound.badge')}</p>
          <h1 className="not-found-title">{t('common.notFound.title')}</h1>
          <p className="not-found-desc">{t('common.notFound.description')}</p>
          <div className="not-found-actions">
            <Link to={`/${language}/`} className="cta">
              <ArrowLeft size={16} />
              {t('common.notFound.backHome')}
            </Link>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link to={`/${language}/`} className="footer-brand">
            SONG ISLE<span>{t('common.brandSubtitle')}</span>
          </Link>
          <div className="footer-meta">
            <span>{t('common.copyright', { year: new Date().getFullYear() })}</span>
            <FooterRegistration />
          </div>
          <div className="footer-actions">
            <Link to="/admin/login" className="footer-admin-link">
              {t('common.nav.adminLogin')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
