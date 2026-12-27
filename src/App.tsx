import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/sections/HeroSection';
import { WorkSection } from './components/sections/WorkSection';
import { NotesSection } from './components/sections/NotesSection';
import { AboutSection } from './components/sections/AboutSection';
import { ContactSection } from './components/sections/ContactSection';
import { Footer } from './components/Footer';
import { DetailModal } from './components/DetailModal';
import { PublicDotWaveCanvas } from './components/PublicDotWaveCanvas';
import { type Project, type Article } from './data/portfolioData';
import { useProjects } from './hooks/useProjects';
import { useArticles } from './hooks/useArticles';
import { useSiteSettings } from './hooks/useSiteSettings';
import { usePublicAnalytics } from './hooks/usePublicAnalytics';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { SeoHead } from './components/SeoHead';
import { useI18n } from './i18n/useI18n';
import './App.css';

// Scrolling should only update the current navigation link and page metadata.
function SectionNavigation({ detailItem }: { detailItem: Article | Project | null }) {
  const { language } = useI18n();
  const { section } = useParams<{ section?: string }>();
  const [active, setActive] = useState(section || 'home');

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id);
      }
    }, { rootMargin: '-15% 0px -65% 0px' });
    document.querySelectorAll('main > section[id]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return <>
    <SeoHead language={language} section={section || active} detailItem={detailItem} />
    <Navbar activeSection={active} />
  </>;
}

export function App() {
  const { language, t } = useI18n();
  const { section } = useParams<{ section?: string }>();
  const previousSection = useRef(section);
  const anchorInterrupted = useRef(false);
  const previousLanguage = useRef(language);
  const siteRef = useRef<HTMLDivElement>(null);

  const { projects, loading: projectsLoading, error: projectsError, refresh: refreshProjects } = useProjects();
  const { articles, loading: articlesLoading, error: articlesError, refresh: refreshArticles } = useArticles();
  const { settings, loading: settingsLoading, error: settingsError, refresh: refreshSettings } = useSiteSettings();
  const siteProps = { settings: settingsError ? null : settings, loading: settingsLoading, error: settingsError, onRetry: refreshSettings };
  const route = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(route.search);
  const projectSlug = params.get('project');
  const noteSlug = params.get('note');
  const detailRequested = params.has('project') || params.has('note');
  const isProject = params.has('project');
  const detailLoading = isProject ? projectsLoading : articlesLoading;
  const detailError = isProject ? projectsError : articlesError;
  const noteIndex = noteSlug && !isProject && !detailLoading && !detailError
    ? articles.findIndex(a => a.slug === noteSlug)
    : -1;
  const detailItem = detailLoading || detailError ? null : isProject
    ? projects.find(p => p.slug === projectSlug) ?? null
    : noteIndex >= 0 ? articles[noteIndex] : null;
  const prevArticle = noteIndex > 0 ? articles[noteIndex - 1] : null;
  const nextArticle = noteIndex >= 0 && noteIndex < articles.length - 1 ? articles[noteIndex + 1] : null;
  usePublicAnalytics({
    section: section || 'home',
    pageReady: true,
    detailRequest: detailRequested ? `${isProject ? 'project' : 'article'}:${isProject ? projectSlug : noteSlug}` : null,
    detailReady: !detailLoading && !detailError,
    contentType: detailRequested && detailItem ? isProject ? 'project' : 'article' : null,
    contentId: detailRequested && detailItem ? detailItem.id : null,
  });
  const selectDetail = useCallback((item: Project | Article, options?: { replace?: boolean }) => {
    const next = new URLSearchParams(route.search);
    next.delete('project'); next.delete('note');
    next.set('content' in item ? 'note' : 'project', item.slug);
    navigate({ search: next.toString(), hash: route.hash }, { replace: options?.replace });
  }, [navigate, route.search, route.hash]);
  const closeDetail = () => {
    const next = new URLSearchParams(route.search);
    next.delete('project'); next.delete('note');
    navigate({ search: next.toString(), hash: route.hash }, { replace: true });
  };

  // Land on a deep link immediately. Preceding sections can still grow as data arrives.
  const anchorPending = Boolean(section && (settingsLoading ||
    (section !== 'work' && projectsLoading) ||
    ((section === 'about' || section === 'contact') && articlesLoading)));

  useLayoutEffect(() => {
    const translated = previousLanguage.current !== language;
    previousLanguage.current = language;
    const sameSection = previousSection.current === section;
    const target = section || previousSection.current ? document.getElementById(section || 'home') : null;
    previousSection.current = section;
    if (!sameSection || translated) anchorInterrupted.current = false;
    if (!target || anchorInterrupted.current) return;
    if (!translated && !sameSection && !anchorPending) {
      target.scrollIntoView();
      return;
    }
    // The browser can adjust scrollY itself when fonts or earlier content land.
    // Only real user input should cancel the final alignment.
    const settle = new AbortController();
    const interrupt = () => {
      anchorInterrupted.current = true;
      settle.abort();
    };
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(type, interrupt, { passive: true, signal: settle.signal });
    }
    const align = () => target.scrollIntoView({ behavior: 'instant' });
    if (!translated) align();
    if (!anchorPending) {
      void document.fonts.ready.then(() => {
        if (settle.signal.aborted) return;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!settle.signal.aborted) align();
          settle.abort();
        }));
      });
    }
    return () => settle.abort();
  }, [section, anchorPending, language]);

  return (
    <ThemeProvider>
      <div ref={siteRef} className="site is-ready">
        <div className="studio-ambient-stage" aria-hidden="true">
          <span className="studio-aurora is-coral" />
          <span className="studio-aurora is-rose" />
          <PublicDotWaveCanvas hostRef={siteRef} paused={detailRequested} />
        </div>
        <a className="skip-link" href="#main">
          {t('common.skipToContent')}
        </a>
        <SectionNavigation detailItem={detailItem} />
        <main id="main">
          <HeroSection {...siteProps} />
          <WorkSection projects={projects} loading={projectsLoading} error={projectsError} onRetry={refreshProjects} onSelectProject={selectDetail} />
          <NotesSection articles={articles} loading={articlesLoading} error={articlesError} onRetry={refreshArticles} onSelectArticle={selectDetail} />
          <AboutSection {...siteProps} />
          <ContactSection {...siteProps} />
        </main>
        <Footer />
        <DetailModal
          item={detailRequested ? detailItem : null}
          pending={detailRequested}
          loading={detailLoading}
          error={detailError}
          onRetry={isProject ? refreshProjects : refreshArticles}
          onClose={closeDetail}
          prevArticle={prevArticle}
          nextArticle={nextArticle}
          onNavigate={(article) => selectDetail(article, { replace: true })}
        />
      </div>
    </ThemeProvider>
  );
}

export default App;
