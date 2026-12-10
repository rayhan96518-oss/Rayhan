import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SITE_SETTINGS,
  SAMPLE_BANNERS,
  SAMPLE_FLATS,
  SAMPLE_PROJECTS,
} from '../data/sampleCatalog';
import { translations } from '../lib/i18n';
import type { Banner, Flat, Language, Project, SiteSettings } from '../types/database';

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (typeof translations)['bn'] | (typeof translations)['en'];
  currentPath: string;
  navigate: (path: string) => void;
  mode: 'supabase' | 'sample_preview';
  settings: SiteSettings;
  banners: Banner[];
  projects: Project[];
  flats: Flat[];
  loading: boolean;
  error: string | null;
  refreshCatalog: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('dpbd_lang');
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'bn';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search,
  );
  const [mode, setMode] = useState<'supabase' | 'sample_preview'>('sample_preview');
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [banners, setBanners] = useState<Banner[]>(SAMPLE_BANNERS);
  const [projects, setProjects] = useState<Project[]>(SAMPLE_PROJECTS);
  const [flats, setFlats] = useState<Flat[]>(SAMPLE_FLATS);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem('dpbd_lang', lang);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const navigate = useCallback((path: string) => {
    if (path === currentPath) return;
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPath]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) throw new Error('Failed to load catalog');
      const data = await res.json();
      setMode(data.mode || 'sample_preview');
      if (data.settings) setSettings(data.settings);
      setBanners(data.banners || []);
      setProjects(data.projects || []);
      setFlats(data.flats || []);
    } catch (err) {
      console.error(err);
      setError('Unable to load property catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const t = translations[language];

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        currentPath,
        navigate,
        mode,
        settings,
        banners,
        projects,
        flats,
        loading,
        error,
        refreshCatalog,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useDocumentSeo({
  title,
  description,
  image,
  structuredData,
}: {
  title: string;
  description: string;
  image?: string;
  structuredData?: Record<string, unknown>;
}) {
  useEffect(() => {
    document.title = title;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const canonicalUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    if (image) {
      const absImg = image.startsWith('http') ? image : `${window.location.origin}${image}`;
      setMeta('meta[property="og:image"]', 'property', 'og:image', absImg);
    }
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    const scriptId = 'dpbd-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (structuredData) {
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(structuredData);
    } else if (script) {
      script.remove();
    }
  }, [title, description, image, structuredData]);
}
