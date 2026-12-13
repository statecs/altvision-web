import React, { useEffect } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import Footer from './Footer';
import { useNoindex } from './NotFound';
import {
  Block,
  Guide,
  GuideCategory,
  GuideContent,
  categoryOf,
  categoryUrl,
  firstFigure,
  guideLocaleFor,
  guideUrl,
  guidesUrl,
  localizeHref,
  readingMinutes,
  searchGuides,
  sectionIds,
  useGuideContent,
} from '../lib/guideContent';
import { themedSrc, useIsDark } from '../lib/theme';

const formatDate = (iso: string, locale: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const usePageTitle = (title: string | null) => {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
};

// The page's locale and the guide content for it (null while loading)
const usePageContent = () => {
  const { locale } = useParams<{ locale?: string }>();
  return useGuideContent(locale);
};

// A language the guides aren't translated into yet shows the English page
// at its own URL, so the same text never sits at two addresses
const useUntranslatedRedirect = () => {
  const { locale } = useParams<{ locale?: string }>();
  const { pathname, search, hash } = useLocation();
  if (!locale || guideLocaleFor(locale) === locale) return null;
  return <Navigate replace to={`${pathname.replace(`/${locale}/`, '/en/')}${search}${hash}`} />;
};

// Same height as a short page, so the footer doesn't jump while a translation loads
const Loading = () => <div className="min-h-[70vh]" aria-busy="true" />;

// An illustration in the current theme's colours
const Illustration = (props: React.ImgHTMLAttributes<HTMLImageElement> & { src: string }) => {
  const dark = useIsDark();
  // eslint-disable-next-line jsx-a11y/alt-text -- alt is always passed in
  return <img {...props} src={themedSrc(props.src, dark)} />;
};

// **bold**, `code` and [text](url) — the only inline markup the guides use
const Inline = ({ text, locale }: { text: string; locale: string }) => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**')) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
        if (part.startsWith('`')) return <code key={i} className="font-mono text-[0.9em] bg-paper-deep px-1.5 py-0.5 rounded">{part.slice(1, -1)}</code>;
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          const cls = 'text-azure underline underline-offset-4 hover:text-azure-deep transition-colors';
          return link[2].startsWith('/') ? (
            <Link key={i} to={localizeHref(link[2], locale)} className={cls}>{link[1]}</Link>
          ) : (
            <a key={i} href={link[2]} rel="noopener noreferrer" className={cls}>{link[1]}</a>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
};

const BlockView = ({ block, locale }: { block: Block; locale: string }) => {
  const { t } = useTranslation();
  if ('p' in block) return <p className="mb-5"><Inline text={block.p} locale={locale} /></p>;
  if ('ul' in block || 'ol' in block) {
    const ordered = 'ol' in block;
    const items = ordered ? block.ol : block.ul;
    const List = ordered ? 'ol' : 'ul';
    return (
      <List className={`mb-6 ps-6 space-y-3 ${ordered ? 'list-decimal' : 'list-disc'} marker:text-azure`}>
        {items.map((item, i) => <li key={i} className="ps-1"><Inline text={item} locale={locale} /></li>)}
      </List>
    );
  }
  if ('figure' in block) {
    const { src, width, height, alt, caption } = block.figure;
    return (
      <figure className="my-8 -mx-2 md:-mx-8">
        <Illustration src={src} width={width} height={height} alt={alt} loading="lazy" className="w-full h-auto rounded-xl" />
        <figcaption className="mt-3 px-2 md:px-8 text-sm text-ink/60">{caption}</figcaption>
      </figure>
    );
  }
  if ('code' in block) {
    return (
      <pre dir="ltr" className="mb-6 overflow-x-auto keep-dark rounded-md bg-ink text-paper p-4 font-mono text-sm">
        <code>{block.code}</code>
      </pre>
    );
  }
  return (
    <div className="mb-6 border-t border-ink/15">
      {block.examples.map((ex, i) => (
        <div key={i} className="py-5 border-b border-ink/15">
          <p className="font-mono text-xs uppercase tracking-[0.15em] text-ink/50 mb-3">{ex.context}</p>
          <p className="mb-1.5 text-ink/60"><span className="font-mono text-xs me-2 text-ink/40">{t('guides.weak', 'Weak')}</span><s className="decoration-ink/30">{ex.bad}</s></p>
          <p><span className="font-mono text-xs me-2 text-azure">{t('guides.better', 'Better')}</span>{ex.good}</p>
        </div>
      ))}
    </div>
  );
};

const GuideCard = ({ guide, locale, level = 2 }: { guide: Guide; locale: string; level?: 2 | 3 }) => {
  const { t } = useTranslation();
  const Heading = level === 2 ? 'h2' : 'h3';
  const figure = firstFigure(guide);
  return (
    <li className="border-b border-ink/15">
      <Link to={guideUrl(locale, guide.slug)} className="group flex items-start gap-6 py-6">
        <div className="flex-1 min-w-0">
          <Heading className="font-display text-2xl font-medium tracking-tight group-hover:text-azure transition-colors">{guide.title}</Heading>
          <p className="text-ink/70 mt-2 leading-relaxed">{guide.description}</p>
          <p className="font-mono text-xs text-ink/50 mt-3">{t('guides.minRead', '{{count}} min read', { count: readingMinutes(guide.slug) })}</p>
        </div>
        {figure && (
          // Decorative here: the card's title and description say what the guide is about
          <Illustration
            src={figure.src}
            width={figure.width}
            height={figure.height}
            alt=""
            loading="lazy"
            className="hidden sm:block w-40 shrink-0 h-auto rounded-lg border border-ink/10 group-hover:border-ink/30 transition-colors"
          />
        )}
      </Link>
    </li>
  );
};

const CategoryCard = ({ category, content }: { category: GuideCategory; content: GuideContent }) => {
  const { t } = useTranslation();
  const count = content.guides.filter((g) => g.category === category.id).length;
  return (
    <li>
      <Link to={categoryUrl(content.locale, category.id)} className="group flex flex-col h-full rounded-xl border border-ink/15 bg-surface/60 hover:border-ink/40 hover:shadow-[4px_4px_0_rgb(var(--shade)/0.12)] transition-[border-color,box-shadow] duration-200 overflow-hidden">
        <Illustration
          src={category.image.src}
          width={category.image.width}
          height={category.image.height}
          alt=""
          className="w-full h-auto border-b border-ink/10 transition-transform duration-300 ease-out-strong group-hover:scale-[1.02]"
        />
        <div className="flex flex-col flex-1 p-6">
          <h2 className="font-display text-2xl font-medium tracking-tight group-hover:text-azure transition-colors">{category.title}</h2>
          <p className="text-ink/70 mt-2 leading-relaxed flex-1">{category.description}</p>
          <p className="font-mono text-xs uppercase tracking-[0.15em] text-azure mt-5">
            {t('guides.guideCount', 'Guides: {{count}}', { count })} <span aria-hidden="true" className="rtl:inline-block rtl:-scale-x-100">→</span>
          </p>
        </div>
      </Link>
    </li>
  );
};

const GuideSearch = ({ query, onChange }: { query: string; onChange: (q: string) => void }) => {
  const { t } = useTranslation();
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="relative max-w-xl">
      <label htmlFor="guide-search" className="sr-only">{t('guides.searchLabel', 'Search the guides')}</label>
      <Search size={18} aria-hidden="true" className="absolute start-4 top-1/2 -translate-y-1/2 text-ink/40 pointer-events-none" />
      <input
        id="guide-search"
        type="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('guides.searchPlaceholder', 'Search guides — try “WordPress”, “chart” or “WCAG”')}
        autoComplete="off"
        className="w-full rounded-full border border-ink/25 bg-surface ps-11 pe-11 py-3 text-[16px] text-ink placeholder:text-ink/40 focus:outline-none focus:border-ink focus:ring-2 focus:ring-azure-bright/40 transition-[border-color,box-shadow] [&::-webkit-search-cancel-button]:appearance-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('guides.clearSearch', 'Clear search')}
          className="absolute end-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-ink/50 hover:text-ink hover:bg-ink/5"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </form>
  );
};

export const GuidesIndex = () => {
  const { t } = useTranslation();
  const content = usePageContent();
  usePageTitle(`${t('guides.title', 'Alt text guides')} – AltVision`);
  const [params, setParams] = useSearchParams();
  const redirect = useUntranslatedRedirect();
  const query = params.get('q') ?? '';
  const setQuery = (q: string) => setParams(q ? { q } : {}, { replace: true });
  if (redirect) return redirect;
  if (!content) return <Loading />;
  const results = searchGuides(content, query);
  const searching = query.trim().length > 0;

  return (
    <div className="container mx-auto px-6">
      <main className="max-w-6xl mx-auto pt-16 md:pt-24" lang={content.locale}>
        <div className="max-w-3xl">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-azure block mb-3">{t('guides.label', 'Guides')}</span>
          <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight mb-6">{t('guides.title', 'Alt text guides')}</h1>
          <p className="text-lg text-ink/75 leading-relaxed mb-8">{t('guides.intro')}</p>
        </div>
        <GuideSearch query={query} onChange={setQuery} />
        <p aria-live="polite" className="font-mono text-xs text-ink/50 mt-3 min-h-[1rem]">
          {searching && results.length > 0 && t('guides.resultCount', 'Results for “{{query}}”: {{count}}', { query: query.trim(), count: results.length })}
        </p>

        {searching ? (
          <div className="max-w-3xl mt-6 enter-rise">
            {results.length ? (
              <ul className="border-t border-ink">
                {results.map((g) => <GuideCard key={g.slug} guide={g} locale={content.locale} />)}
              </ul>
            ) : (
              <p className="text-ink/70 py-8 border-t border-ink">
                {t('guides.noResults', 'No guides match “{{query}}”. Try a broader word, or', { query: query.trim() })}{' '}
                <button type="button" onClick={() => setQuery('')} className="text-azure underline underline-offset-4">
                  {t('guides.browseTopics', 'browse the topics')}
                </button>.
              </p>
            )}
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-3 mt-10">
            {content.categories.map((c) => <CategoryCard key={c.id} category={c} content={content} />)}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
};

const Breadcrumb = ({ locale, children }: { locale: string; children?: React.ReactNode }) => {
  const { t } = useTranslation();
  return (
    <nav aria-label="Breadcrumb" className="font-mono text-xs uppercase tracking-[0.15em] text-ink/50 mb-8">
      <Link to={`/${locale}/`} className="hover:text-azure transition-colors">AltVision</Link>
      <span className="mx-2" aria-hidden="true">/</span>
      <Link to={guidesUrl(locale)} className="hover:text-azure transition-colors">{t('guides.label', 'Guides')}</Link>
      {children}
    </nav>
  );
};

const CategoryPage = ({ category, content }: { category: GuideCategory; content: GuideContent }) => {
  const { t } = useTranslation();
  usePageTitle(`${category.title} – ${t('guides.title', 'Alt text guides')} – AltVision`);
  const { locale } = content;
  const list = content.guides.filter((g) => g.category === category.id);
  const otherCategories = content.categories.filter((c) => c.id !== category.id);
  return (
    <div className="container mx-auto px-6">
      <main className="max-w-3xl mx-auto pt-12 md:pt-20" lang={locale}>
        <Breadcrumb locale={locale} />
        <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight mb-5">{category.title}</h1>
        <p className="text-lg text-ink/75 leading-relaxed mb-10">{category.intro}</p>
        <Illustration
          src={category.image.src}
          width={category.image.width}
          height={category.image.height}
          alt=""
          className="w-full h-auto rounded-xl mb-12"
        />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">
          {t('guides.guideCount', 'Guides: {{count}}', { count: list.length })}
        </p>
        <ul className="border-t border-ink">
          {list.map((g) => <GuideCard key={g.slug} guide={g} locale={locale} />)}
        </ul>
        <aside className="mt-16 pt-8 border-t border-ink">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-4">{t('guides.otherTopics', 'Other topics')}</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {otherCategories.map((c) => (
              <li key={c.id}>
                <Link to={categoryUrl(locale, c.id)} className="group block rounded-lg border border-ink/15 p-5 hover:border-ink/40 transition-colors">
                  <h3 className="font-display text-xl font-medium tracking-tight group-hover:text-azure transition-colors">{c.title}</h3>
                  <p className="text-sm text-ink/65 mt-1">{c.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </main>
      <Footer />
    </div>
  );
};

const GuideNotFound = ({ locale }: { locale: string }) => {
  const { t } = useTranslation();
  usePageTitle(`${t('guides.notFound', 'Guide not found')} – AltVision`);
  useNoindex();
  return (
    <div className="container mx-auto px-6">
      <main className="max-w-3xl mx-auto pt-16 md:pt-24">
        <h1 className="font-display text-4xl font-medium tracking-tight mb-6">{t('guides.notFound', 'Guide not found')}</h1>
        <Link to={guidesUrl(locale)} className="text-azure underline underline-offset-4">{t('guides.seeAll', 'See all guides')}</Link>
      </main>
      <Footer />
    </div>
  );
};

const GuidePage = ({ guide, content }: { guide: Guide; content: GuideContent }) => {
  const { t } = useTranslation();
  usePageTitle(`${guide.title} – AltVision`);
  const { locale } = content;
  const category = categoryOf(content, guide);
  const sameCategory = content.guides.filter((g) => g.slug !== guide.slug && g.category === guide.category);
  const others = content.guides.filter((g) => g.category !== guide.category);
  const ids = sectionIds(guide.slug);
  const sectionId = (i: number) => ids[i] ?? `section-${i + 1}`;
  const contents = [
    ...guide.sections.map((s, i) => ({ id: sectionId(i), label: s.heading })),
    ...(guide.faq.length ? [{ id: 'questions', label: t('guides.questions', 'Questions') }] : []),
  ];

  return (
    <div className="container mx-auto px-6">
      <article className="max-w-3xl mx-auto pt-12 md:pt-20 text-[17px] leading-relaxed text-ink/85" lang={locale}>
        <Breadcrumb locale={locale}>
          {category && (
            <>
              <span className="mx-2" aria-hidden="true">/</span>
              <Link to={categoryUrl(locale, category.id)} className="hover:text-azure transition-colors">{category.title}</Link>
            </>
          )}
        </Breadcrumb>
        <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight leading-[1.1] text-ink mb-4">{guide.title}</h1>
        <p className="font-mono text-xs text-ink/50 mb-10">
          {t('guides.updated', 'Updated')} <time dateTime={guide.updated}>{formatDate(guide.updated, locale)}</time>
          <span className="mx-2" aria-hidden="true">·</span>
          {t('guides.minRead', '{{count}} min read', { count: readingMinutes(guide.slug) })}
        </p>

        {locale !== 'en' && (
          <p className="text-sm text-ink/60 mb-8">
            {t('guides.translatedNotice', 'This guide was translated from English with the help of AI.')}{' '}
            <Link to={guideUrl('en', guide.slug)} hrefLang="en" className="text-azure underline underline-offset-4">
              {t('guides.readOriginal', 'Read the original')}
            </Link>
          </p>
        )}

        <p className="font-display text-xl md:text-2xl leading-relaxed text-ink mb-10 border-s-2 border-azure ps-5">
          <Inline text={guide.summary} locale={locale} />
        </p>

        <nav aria-labelledby="contents-heading" className="mb-14 rounded-lg bg-paper-deep/60 border border-ink/10 px-5 py-4">
          <h2 id="contents-heading" className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">{t('guides.onThisPage', 'On this page')}</h2>
          <ol className="space-y-1 text-[15px]">
            {contents.map((c, i) => (
              <li key={c.id} className="flex gap-3">
                <span className="font-mono text-xs text-ink/40 pt-1 w-5">{String(i + 1).padStart(2, '0')}</span>
                <a href={`#${c.id}`} className="text-ink/80 hover:text-azure underline-offset-4 hover:underline">{c.label}</a>
              </li>
            ))}
          </ol>
        </nav>

        {guide.sections.map((section, i) => (
          <section key={sectionId(i)} id={sectionId(i)} className="mb-12 scroll-mt-24">
            <h2 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-ink mb-5">{section.heading}</h2>
            {section.blocks.map((block, j) => <BlockView key={j} block={block} locale={locale} />)}
          </section>
        ))}

        {guide.faq.length > 0 && (
          <section id="questions" className="mb-10 scroll-mt-24">
            <h2 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-ink mb-5">{t('guides.questions', 'Questions')}</h2>
            {guide.faq.map((item) => (
              <div key={item.q} className="py-5 border-t border-ink/15">
                <h3 className="font-display text-lg font-medium text-ink mb-2">{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </section>
        )}

        <aside className="mt-14 pt-8 border-t border-ink">
          {sameCategory.length > 0 && category && (
            <>
              <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">{t('guides.moreIn', 'More in {{category}}', { category: category.title })}</h2>
              <ul className="mb-10">{sameCategory.map((g) => <GuideCard key={g.slug} guide={g} locale={locale} level={3} />)}</ul>
            </>
          )}
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">{t('guides.otherGuides', 'Other guides')}</h2>
          <ul>{others.map((g) => <GuideCard key={g.slug} guide={g} locale={locale} level={3} />)}</ul>
        </aside>
      </article>
      <Footer />
    </div>
  );
};

// /:locale/guides/:slug is either a topic page or a guide
export const GuideRoute = () => {
  const { slug, locale } = useParams<{ slug: string; locale?: string }>();
  const content = useGuideContent(locale);
  const redirect = useUntranslatedRedirect();
  if (redirect) return redirect;
  if (!content) return <Loading />;
  const category = content.categories.find((c) => c.id === slug);
  if (category) return <CategoryPage category={category} content={content} />;
  const guide = content.guides.find((g) => g.slug === slug);
  return guide ? <GuidePage guide={guide} content={content} /> : <GuideNotFound locale={content.locale} />;
};
