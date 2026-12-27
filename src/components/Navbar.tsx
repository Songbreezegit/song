import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useResponsiveMenu } from '../hooks/useResponsiveMenu';
import { Menu, X, Moon, Sun } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Asset } from './Asset';
import { useTheme } from '../context/useTheme';
import { useI18n } from '../i18n/useI18n';
import { LanguageSwitcher } from './LanguageSwitcher';

const SECTION_KEYS = [
  { id: 'home', key: 'nav.home' },
  { id: 'work', key: 'nav.work' },
  { id: 'notes', key: 'nav.notes' },
  { id: 'about', key: 'nav.about' },
  { id: 'contact', key: 'nav.contact' },
] as const;

function watchScroll(notify: () => void) {
  window.addEventListener('scroll', notify, { passive: true });
  return () => window.removeEventListener('scroll', notify);
}

const pastHeader = () => window.scrollY > 12;

export function Navbar({ activeSection }: { activeSection: string }) {
  const scrolled = useSyncExternalStore(watchScroll, pastHeader, () => false);
  const { open, setOpen, inert } = useResponsiveMenu('(max-width: 860px)');
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const { section = 'home' } = useParams();
  const activeLink = useRef<HTMLAnchorElement>(null);
  const previousLink = useRef<HTMLAnchorElement | null>(null);
  const { theme, toggleTheme } = useTheme();
  const { language, t } = useI18n();

  useLayoutEffect(() => {
    const current = activeLink.current;
    const previous = previousLink.current;
    previousLink.current = current;
    if (!current || !previous || current === previous) return;
    // Measure the rendered labels, whose widths vary between languages.
    const from = previous.getBoundingClientRect();
    const to = current.getBoundingClientRect();
    const distance = from.left + from.width / 2 - (to.left + to.width / 2);
    current.style.setProperty('--dot-offset', `${distance}px`);
  }, [activeSection]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const dismiss = (e: Event) => {
      if (e.target instanceof Node && !nav.current?.contains(e.target) && !toggle.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      removeEventListener('keydown', key);
    };
  }, [open, setOpen]);

  const handleNavClick = (id: string) => {
    setOpen(false);
    // The route effect handles different sections once their layout has settled.
    if (id === section) document.getElementById(id)?.scrollIntoView();
  };

  return (
    <header className={`site-header ${scrolled || open ? 'scrolled' : ''}`}>
      <div className="container header-inner">
        <Link
          to={`/${language}/`}
          className="brand"
          aria-label={t('nav.ariaBrand')}
          onClick={() => handleNavClick('home')}
        >
          <Asset name="home-logo-wordmark" eager />
        </Link>

        <nav ref={nav} id="main-nav" inert={inert} aria-label={t('nav.ariaNav')} className={open ? 'nav-open' : ''}>
          {SECTION_KEYS.map(({ id, key }) => (
            <Link
              key={id}
              ref={activeSection === id ? activeLink : undefined}
              to={id === 'home' ? `/${language}/` : `/${language}/${id}`}
              aria-current={activeSection === id ? 'location' : undefined}
              onClick={() => handleNavClick(id)}
            >
              {t(key)}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <LanguageSwitcher variant="desktop" />
          <button
            className="icon-button"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
            }}
            aria-label={theme === 'dark' ? t('nav.ariaThemeLight') : t('nav.ariaThemeDark')}
          >
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            ref={toggle}
            className="icon-button menu-toggle"
            aria-label={open ? t('nav.ariaCloseMenu') : t('nav.ariaOpenMenu')}
            aria-expanded={open}
            aria-controls="main-nav"
            onClick={event => {
              setOpen(!open);
              if (!open && !event.detail) {
                requestAnimationFrame(() => activeLink.current?.focus({ preventScroll: true }));
              }
            }}
          >
            <Menu size={23} aria-hidden="true" />
            <X size={23} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
