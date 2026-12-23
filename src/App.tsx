import { useCallback, useEffect, useRef, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/sections/HeroSection';
import { WorkSection } from './components/sections/WorkSection';
import { NotesSection } from './components/sections/NotesSection';
import { AboutSection } from './components/sections/AboutSection';
import { ContactSection } from './components/sections/ContactSection';
import { Footer } from './components/Footer';
import { DetailModal } from './components/DetailModal';
import { SiteLoader } from './components/SiteLoader';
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

export function App() {
  const { language, t } = useI18n();
  const { section } = useParams<{ section?: string }>();
  const [ready, setReady] = useState(false);
  const [activeSection, setActiveSection] = useState(() => section || 'home');
  const previousSection = useRef(section);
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
  const noteIndex = !isProject && !detailLoading && !detailError
    ? articles.findIndex(a => a.slug === noteSlug)
    : -1;
  const detailItem = detailLoading || detailError ? null : isProject
    ? projects.find(p => p.slug === projectSlug) ?? null
    : noteIndex >= 0 ? articles[noteIndex] : null;
  const prevArticle = noteIndex > 0 ? articles[noteIndex - 1] : null;
  const nextArticle = noteIndex >= 0 && noteIndex < articles.length - 1 ? articles[noteIndex + 1] : null;
  usePublicAnalytics({
    section: section || 'home',
    pageReady: ready,
    detailRequest: detailRequested ? `${isProject ? 'project' : 'article'}:${isProject ? projectSlug : noteSlug}` : null,
    detailReady: ready && !detailLoading && !detailError,
    contentType: detailRequested && detailItem ? isProject ? 'project' : 'article' : null,
    contentId: detailRequested && detailItem ? detailItem.id : null,
  });
  const onReady = useCallback(() => setReady(true), []);
  const selectDetail = (item: Project | Article, options?: { replace?: boolean }) => {
    const next = new URLSearchParams(route.search);
    next.delete('project'); next.delete('note');
    next.set('content' in item ? 'note' : 'project', item.slug);
    navigate({ search: next.toString(), hash: route.hash }, { replace: options?.replace });
  };
  const closeDetail = () => {
    const next = new URLSearchParams(route.search);
    next.delete('project'); next.delete('note');
    navigate({ search: next.toString(), hash: route.hash }, { replace: true });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActiveSection(e.target.id);
        }
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 }
    );
    document.querySelectorAll('main > section[id]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const translated = previousLanguage.current !== language;
    previousLanguage.current = language;
    const target = section || previousSection.current ? document.getElementById(section || 'home') : null;
    previousSection.current = section;
    if (!target) return;
    if (!translated) {
      target.scrollIntoView();
      return;
    }
    // Let the new :lang() metrics and browser scroll anchoring settle for one paint.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant' }));
    });
    return () => cancelAnimationFrame(frame);
  }, [section, ready, language]);

  return (
    <ThemeProvider>
      <SeoHead language={language} section={section || activeSection} detailItem={detailItem} />
      <div ref={siteRef} className={`site ${ready ? 'is-ready' : 'is-entering'}`}>
        <div className="studio-ambient-stage" aria-hidden="true">
          <span className="studio-aurora is-coral" />
          <span className="studio-aurora is-rose" />
          <PublicDotWaveCanvas hostRef={siteRef} />
        </div>
        <SiteLoader onReady={onReady} />
        <a className="skip-link" href="#main">
          {t('common.skipToContent')}
        </a>
        <Navbar activeSection={activeSection} />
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
