import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { supportedLocales } from './LocaleRouter';
import { ThemeChoice, useTheme } from '../lib/theme';
import { EN_CONTENT, categoryUrl, guideLocaleFor, guidesUrl } from '../lib/guideContent';

// The AltVision eye — same lockup as the Chrome extension icon
const Logomark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="12" fill="#5B8FDC" />
    <path
      d="M0.4 12C4 6.6 8 4.6 12 4.6s8 2 11.6 7.4C20 17.4 16 19.4 12 19.4S4 17.4 0.4 12Z"
      fill="#FFFFFF"
    />
    <circle cx="12" cy="12" r="4.1" fill="#5B8FDC" />
  </svg>
);

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    className={`w-3.5 h-3.5 transition-transform duration-200 ease-in-out-strong ${open ? 'rotate-180' : ''}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

// Closes a menu on Escape and on a click outside `ref`
const useDismiss = (open: boolean, close: () => void, ref: React.RefObject<HTMLElement>) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open, close, ref]);
};

// One button that steps through system → light → dark; the icon shows the
// current setting
const NEXT_THEME: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon };

const ThemeToggle = () => {
  const { t } = useTranslation();
  const { choice, choose } = useTheme();
  const Icon = THEME_ICON[choice];
  const names = {
    system: t('nav.themeSystem', 'System'),
    light: t('nav.themeLight', 'Light'),
    dark: t('nav.themeDark', 'Dark'),
  };
  const label = t('nav.themeLabel', 'Theme: {{current}}. Switch to {{next}}', { current: names[choice], next: names[NEXT_THEME[choice]] });
  return (
    <button
      type="button"
      onClick={() => choose(NEXT_THEME[choice])}
      aria-label={label}
      title={label}
      className="p-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-ink/5 active:scale-[0.97] transition-[color,background-color,transform] duration-150 ease-out-strong"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
};

const linkClass = (active = false) =>
  `px-3 py-1.5 rounded-md text-sm hover:text-ink hover:bg-ink/5 transition-colors duration-150 ${active ? 'text-ink' : 'text-ink-soft'}`;

const Navigation = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const locale = supportedLocales.includes(i18n.language) ? i18n.language : 'en';
  const home = `/${locale}/`;
  const onGuides = location.pathname.includes('/guides');
  // Guide topics in the reader's language when the guides are translated into
  // it; the titles come from translation.json so the menu needs no guide data
  const guideLocale = guideLocaleFor(locale);
  const guideT = i18n.getFixedT(guideLocale);
  const topics = EN_CONTENT.categories.map((c) => ({
    id: c.id,
    url: categoryUrl(guideLocale, c.id),
    title: guideT(`guides.topics.${c.id}.title`, c.title),
    description: guideT(`guides.topics.${c.id}.description`, c.description),
  }));

  const [guidesOpen, setGuidesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const guidesRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeGuides = React.useCallback(() => setGuidesOpen(false), []);
  const closeMobile = React.useCallback(() => setMobileOpen(false), []);
  useDismiss(guidesOpen, closeGuides, guidesRef);
  useDismiss(mobileOpen, closeMobile, headerRef);

  // Any navigation closes both menus
  useEffect(() => {
    setGuidesOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const sections = [
    { to: `${home}#wordpress`, label: t('nav.wordpressPlugin') },
    { to: `${home}#extension`, label: t('nav.browserExtension') },
    { to: `${home}#faq`, label: t('home.faq.label', 'FAQ') },
  ];

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 bg-paper/90 backdrop-blur-md border-b border-ink/10"
    >
      <div className="flex items-center gap-4 px-6 py-3.5">
        <Link to={home} className="flex items-center gap-2.5 text-ink mr-auto md:mr-4">
          <Logomark />
          <span className="font-display font-semibold text-lg tracking-tight">AltVision</span>
        </Link>

        <nav aria-label={t('nav.main', 'Main')} className="hidden md:flex items-center gap-1 mr-auto">
          {sections.slice(0, 2).map((s) => (
            <Link key={s.to} to={s.to} className={linkClass()}>{s.label}</Link>
          ))}
          <div ref={guidesRef} className="relative">
            <button
              type="button"
              onClick={() => setGuidesOpen((v) => !v)}
              aria-expanded={guidesOpen}
              aria-controls="guides-menu"
              className={`${linkClass(onGuides)} flex items-center gap-1`}
            >
              {t('nav.guides', 'Guides')}
              <Chevron open={guidesOpen} />
            </button>
            {guidesOpen && (
              <div
                id="guides-menu"
                lang={guideLocale}
                className="absolute left-0 mt-2 w-80 bg-surface border border-ink/20 rounded-md shadow-[4px_4px_0_rgb(var(--shade)/0.15)] enter-pop origin-top-left py-2"
              >
                <ul>
                  {topics.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={c.url}
                        aria-current={location.pathname === c.url ? 'page' : undefined}
                        className="group block px-4 py-2.5 hover:bg-paper"
                      >
                        <span className="block text-sm font-medium text-ink group-hover:text-azure group-aria-[current=page]:text-azure">{c.title}</span>
                        <span className="block text-xs text-ink/55 mt-0.5 leading-snug">{c.description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  to={guidesUrl(guideLocale)}
                  className="block mt-1 mx-2 px-2 pt-2 border-t border-ink/10 font-mono text-xs uppercase tracking-[0.15em] text-azure hover:text-azure-deep"
                >
                  {t('nav.allGuides', 'All guides')} →
                </Link>
              </div>
            )}
          </div>
          <Link to={sections[2].to} className={linkClass()}>{sections[2].label}</Link>
        </nav>

        <ThemeToggle />
        <LanguageSelector />

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={t('nav.menu', 'Menu')}
          className="md:hidden p-1.5 -mr-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-ink/5 active:scale-[0.97] transition-[color,background-color,transform] duration-150 ease-out-strong"
        >
          {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-menu"
          aria-label={t('nav.main', 'Main')}
          className="md:hidden border-t border-ink/10 px-6 pb-6 pt-2 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain enter-pop origin-top"
        >
          <ul>
            {sections.map((s) => (
              <li key={s.to} className="border-b border-ink/10">
                <Link to={s.to} className="block py-3 text-ink">{s.label}</Link>
              </li>
            ))}
          </ul>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-azure mt-5 mb-1">
            {t('nav.guides', 'Guides')}
          </p>
          <ul lang={guideLocale}>
            {topics.map((c) => (
              <li key={c.id}>
                <Link to={c.url} className="block py-2.5">
                  <span className="block text-ink">{c.title}</span>
                  <span className="block text-xs text-ink/55 mt-0.5">{c.description}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link to={guidesUrl(guideLocale)} className="block mt-1 py-2 text-sm text-azure">{t('nav.allGuides', 'All guides')} →</Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
};

export default Navigation;
