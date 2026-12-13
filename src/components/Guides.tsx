import React, { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import Footer from './Footer';
import { useNoindex } from './NotFound';
import guides from '../content/guides.json';
import categories from '../content/guide-categories.json';

// Guides are written in English only; scripts/prerender.js renders the same
// JSON to static HTML for crawlers, so keep the block types in step with it.
type Block =
  | { p: string }
  | { ul: string[] }
  | { ol: string[] }
  | { code: string }
  | { examples: { context: string; bad: string; good: string }[] }
  | { figure: Figure };

export type Figure = { src: string; width: number; height: number; alt: string; caption: string };

export type GuideCategory = {
  id: string;
  title: string;
  description: string;
  intro: string;
  image: { src: string; width: number; height: number };
};

export type Guide = {
  slug: string;
  title: string;
  description: string;
  category: string;
  published: string;
  updated: string;
  summary: string;
  sections: { heading: string; blocks: Block[] }[];
  faq: { q: string; a: string }[];
};

export const GUIDES = guides as Guide[];
export const CATEGORIES = categories as GuideCategory[];

const categoryOf = (guide: Guide) => CATEGORIES.find((c) => c.id === guide.category);
export const categoryUrl = (category: GuideCategory) => `/en/guides/${category.id}/`;

// The first illustration in a guide, used as its thumbnail
const firstFigure = (guide: Guide) => {
  for (const section of guide.sections) {
    for (const block of section.blocks) if ('figure' in block) return block.figure;
  }
  return undefined;
};

// Section anchors: "Empty alt vs missing alt" → "empty-alt-vs-missing-alt"
export const sectionId = (heading: string) =>
  heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const blockText = (b: Block): string => {
  if ('p' in b) return b.p;
  if ('ul' in b) return b.ul.join(' ');
  if ('ol' in b) return b.ol.join(' ');
  if ('code' in b) return b.code;
  if ('figure' in b) return b.figure.caption;
  return b.examples.map((e) => `${e.context} ${e.bad} ${e.good}`).join(' ');
};

// About 220 words a minute, counting the text a reader sees
export const readingMinutes = (guide: Guide) => {
  const text = [
    guide.summary,
    ...guide.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]),
    ...guide.faq.map((f) => `${f.q} ${f.a}`),
  ].join(' ');
  return Math.max(1, Math.round(text.split(/\s+/).length / 220));
};

const plain = (text: string) =>
  text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').toLowerCase();

// Searchable text per guide, weighted: a match in the title counts most
const SEARCH_INDEX = GUIDES.map((guide) => ({
  guide,
  fields: [
    { text: plain(guide.title), weight: 4 },
    { text: plain(`${guide.description} ${categoryOf(guide)?.title ?? ''}`), weight: 2 },
    { text: plain(guide.sections.map((s) => s.heading).join(' ')), weight: 1.5 },
    {
      text: plain([guide.summary, ...guide.sections.flatMap((s) => s.blocks.map(blockText)), ...guide.faq.map((f) => `${f.q} ${f.a}`)].join(' ')),
      weight: 1,
    },
  ],
}));

// Guides containing every word of the query, best matches first
export const searchGuides = (query: string) => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return SEARCH_INDEX.map(({ guide, fields }) => {
    let score = 0;
    for (const term of terms) {
      const termScore = fields.reduce((sum, f) => sum + (f.text.includes(term) ? f.weight : 0), 0);
      if (!termScore) return { guide, score: 0 };
      score += termScore;
    }
    return { guide, score };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.guide);
};

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// **bold**, `code` and [text](url) — the only inline markup the guides use
const Inline = ({ text }: { text: string }) => {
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
            <Link key={i} to={link[2]} className={cls}>{link[1]}</Link>
          ) : (
            <a key={i} href={link[2]} rel="noopener noreferrer" className={cls}>{link[1]}</a>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
};

const BlockView = ({ block }: { block: Block }) => {
  if ('p' in block) return <p className="mb-5"><Inline text={block.p} /></p>;
  if ('ul' in block || 'ol' in block) {
    const ordered = 'ol' in block;
    const items = ordered ? block.ol : block.ul;
    const List = ordered ? 'ol' : 'ul';
    return (
      <List className={`mb-6 pl-6 space-y-3 ${ordered ? 'list-decimal' : 'list-disc'} marker:text-azure`}>
        {items.map((item, i) => <li key={i} className="pl-1"><Inline text={item} /></li>)}
      </List>
    );
  }
  if ('figure' in block) {
    const { src, width, height, alt, caption } = block.figure;
    return (
      <figure className="my-8 -mx-2 md:-mx-8">
        <img src={src} width={width} height={height} alt={alt} loading="lazy" className="w-full h-auto rounded-xl" />
        <figcaption className="mt-3 px-2 md:px-8 text-sm text-ink/60">{caption}</figcaption>
      </figure>
    );
  }
  if ('code' in block) {
    return (
      <pre className="mb-6 overflow-x-auto rounded-md bg-ink text-paper p-4 font-mono text-sm">
        <code>{block.code}</code>
      </pre>
    );
  }
  return (
    <div className="mb-6 border-t border-ink/15">
      {block.examples.map((ex, i) => (
        <div key={i} className="py-5 border-b border-ink/15">
          <p className="font-mono text-xs uppercase tracking-[0.15em] text-ink/50 mb-3">{ex.context}</p>
          <p className="mb-1.5 text-ink/60"><span className="font-mono text-xs mr-2 text-ink/40">Weak</span><s className="decoration-ink/30">{ex.bad}</s></p>
          <p><span className="font-mono text-xs mr-2 text-azure">Better</span>{ex.good}</p>
        </div>
      ))}
    </div>
  );
};

const usePageTitle = (title: string) => {
  useEffect(() => {
    document.title = title;
  }, [title]);
};

const GuideCard = ({ guide, level = 2 }: { guide: Guide; level?: 2 | 3 }) => {
  const Heading = level === 2 ? 'h2' : 'h3';
  const figure = firstFigure(guide);
  return (
    <li className="border-b border-ink/15">
      <Link to={`/en/guides/${guide.slug}/`} className="group flex items-start gap-6 py-6">
        <div className="flex-1 min-w-0">
          <Heading className="font-display text-2xl font-medium tracking-tight group-hover:text-azure transition-colors">{guide.title}</Heading>
          <p className="text-ink/70 mt-2 leading-relaxed">{guide.description}</p>
          <p className="font-mono text-xs text-ink/50 mt-3">{readingMinutes(guide)} min read</p>
        </div>
        {figure && (
          // Decorative here: the card's title and description say what the guide is about
          <img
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

const CategoryCard = ({ category }: { category: GuideCategory }) => {
  const count = GUIDES.filter((g) => g.category === category.id).length;
  return (
    <li>
      <Link to={categoryUrl(category)} className="group flex flex-col h-full rounded-xl border border-ink/15 bg-white/60 hover:border-ink/40 hover:shadow-[4px_4px_0_rgba(19,28,43,0.12)] transition-[border-color,box-shadow] duration-200 overflow-hidden">
        <img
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
            {count} {count === 1 ? 'guide' : 'guides'} <span aria-hidden="true">→</span>
          </p>
        </div>
      </Link>
    </li>
  );
};

const GuideSearch = ({ query, onChange }: { query: string; onChange: (q: string) => void }) => (
  <form role="search" onSubmit={(e) => e.preventDefault()} className="relative max-w-xl">
    <label htmlFor="guide-search" className="sr-only">Search the guides</label>
    <Search size={18} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/40 pointer-events-none" />
    <input
      id="guide-search"
      type="search"
      value={query}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search guides — try “WordPress”, “chart” or “WCAG”"
      autoComplete="off"
      className="w-full rounded-full border border-ink/25 bg-white pl-11 pr-11 py-3 text-[16px] text-ink placeholder:text-ink/40 focus:outline-none focus:border-ink focus:ring-2 focus:ring-azure-bright/40 transition-[border-color,box-shadow] [&::-webkit-search-cancel-button]:appearance-none"
    />
    {query && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-ink/50 hover:text-ink hover:bg-ink/5"
      >
        <X size={16} aria-hidden="true" />
      </button>
    )}
  </form>
);

export const GuidesIndex = () => {
  usePageTitle('Alt text guides – AltVision');
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const setQuery = (q: string) => setParams(q ? { q } : {}, { replace: true });
  const results = searchGuides(query);
  const searching = query.trim().length > 0;

  return (
    <div className="container mx-auto px-6">
      <main className="max-w-6xl mx-auto pt-16 md:pt-24" lang="en">
        <div className="max-w-3xl">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-azure block mb-3">Guides</span>
          <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight mb-6">Alt text guides</h1>
          <p className="text-lg text-ink/75 leading-relaxed mb-8">
            Practical guides to writing, checking and generating alt text — for WordPress sites, WCAG compliance and everyday web work.
          </p>
        </div>
        <GuideSearch query={query} onChange={setQuery} />
        <p aria-live="polite" className="font-mono text-xs text-ink/50 mt-3 min-h-[1rem]">
          {searching && (results.length ? `${results.length} ${results.length === 1 ? 'guide matches' : 'guides match'} “${query.trim()}”` : '')}
        </p>

        {searching ? (
          <div className="max-w-3xl mt-6 enter-rise">
            {results.length ? (
              <ul className="border-t border-ink">
                {results.map((g) => <GuideCard key={g.slug} guide={g} />)}
              </ul>
            ) : (
              <p className="text-ink/70 py-8 border-t border-ink">
                No guides match “{query.trim()}”. Try a broader word, or{' '}
                <button type="button" onClick={() => setQuery('')} className="text-azure underline underline-offset-4">browse the topics</button>.
              </p>
            )}
          </div>
        ) : (
          <ul className="grid gap-6 md:grid-cols-3 mt-10">
            {CATEGORIES.map((c) => <CategoryCard key={c.id} category={c} />)}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
};

export const CategoryPage = ({ category }: { category: GuideCategory }) => {
  usePageTitle(`${category.title} – Alt text guides – AltVision`);
  const list = GUIDES.filter((g) => g.category === category.id);
  const otherCategories = CATEGORIES.filter((c) => c.id !== category.id);
  return (
    <div className="container mx-auto px-6">
      <main className="max-w-3xl mx-auto pt-12 md:pt-20" lang="en">
        <nav aria-label="Breadcrumb" className="font-mono text-xs uppercase tracking-[0.15em] text-ink/50 mb-8">
          <Link to="/en/" className="hover:text-azure transition-colors">AltVision</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <Link to="/en/guides/" className="hover:text-azure transition-colors">Guides</Link>
        </nav>
        <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight mb-5">{category.title}</h1>
        <p className="text-lg text-ink/75 leading-relaxed mb-10">{category.intro}</p>
        <img
          src={category.image.src}
          width={category.image.width}
          height={category.image.height}
          alt=""
          className="w-full h-auto rounded-xl mb-12"
        />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">
          {list.length} {list.length === 1 ? 'guide' : 'guides'}
        </p>
        <ul className="border-t border-ink">
          {list.map((g) => <GuideCard key={g.slug} guide={g} />)}
        </ul>
        <aside className="mt-16 pt-8 border-t border-ink">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-4">Other topics</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {otherCategories.map((c) => (
              <li key={c.id}>
                <Link to={categoryUrl(c)} className="group block rounded-lg border border-ink/15 p-5 hover:border-ink/40 transition-colors">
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

// /en/guides/:slug is either a topic page or a guide
export const GuideRoute = () => {
  const { slug } = useParams<{ slug: string }>();
  const category = CATEGORIES.find((c) => c.id === slug);
  return category ? <CategoryPage category={category} /> : <GuidePage />;
};

export const GuidePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const guide = GUIDES.find((g) => g.slug === slug);
  usePageTitle(guide ? `${guide.title} – AltVision` : 'Guide not found – AltVision');
  useNoindex(!guide);

  if (!guide) {
    return (
      <div className="container mx-auto px-6">
        <main className="max-w-3xl mx-auto pt-16 md:pt-24" lang="en">
          <h1 className="font-display text-4xl font-medium tracking-tight mb-6">Guide not found</h1>
          <Link to="/en/guides/" className="text-azure underline underline-offset-4">See all guides</Link>
        </main>
        <Footer />
      </div>
    );
  }

  const category = categoryOf(guide);
  const sameCategory = GUIDES.filter((g) => g.slug !== guide.slug && g.category === guide.category);
  const others = GUIDES.filter((g) => g.category !== guide.category);
  const contents = [
    ...guide.sections.map((s) => ({ id: sectionId(s.heading), label: s.heading })),
    ...(guide.faq.length ? [{ id: 'questions', label: 'Questions' }] : []),
  ];

  return (
    <div className="container mx-auto px-6">
      <article className="max-w-3xl mx-auto pt-12 md:pt-20 text-[17px] leading-relaxed text-ink/85" lang="en">
        <nav aria-label="Breadcrumb" className="font-mono text-xs uppercase tracking-[0.15em] text-ink/50 mb-8">
          <Link to="/en/" className="hover:text-azure transition-colors">AltVision</Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <Link to="/en/guides/" className="hover:text-azure transition-colors">Guides</Link>
          {category && (
            <>
              <span className="mx-2" aria-hidden="true">/</span>
              <Link to={categoryUrl(category)} className="hover:text-azure transition-colors">{category.title}</Link>
            </>
          )}
        </nav>
        <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight leading-[1.1] text-ink mb-4">{guide.title}</h1>
        <p className="font-mono text-xs text-ink/50 mb-10">
          Updated <time dateTime={guide.updated}>{formatDate(guide.updated)}</time>
          <span className="mx-2" aria-hidden="true">·</span>
          {readingMinutes(guide)} min read
        </p>

        <p className="font-display text-xl md:text-2xl leading-relaxed text-ink mb-10 border-l-2 border-azure pl-5">
          <Inline text={guide.summary} />
        </p>

        <nav aria-labelledby="contents-heading" className="mb-14 rounded-lg bg-paper-deep/60 border border-ink/10 px-5 py-4">
          <h2 id="contents-heading" className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">On this page</h2>
          <ol className="space-y-1 text-[15px]">
            {contents.map((c, i) => (
              <li key={c.id} className="flex gap-3">
                <span className="font-mono text-xs text-ink/40 pt-1 w-5">{String(i + 1).padStart(2, '0')}</span>
                <a href={`#${c.id}`} className="text-ink/80 hover:text-azure underline-offset-4 hover:underline">{c.label}</a>
              </li>
            ))}
          </ol>
        </nav>

        {guide.sections.map((section) => (
          <section key={section.heading} id={sectionId(section.heading)} className="mb-12 scroll-mt-24">
            <h2 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-ink mb-5">{section.heading}</h2>
            {section.blocks.map((block, i) => <BlockView key={i} block={block} />)}
          </section>
        ))}

        {guide.faq.length > 0 && (
          <section id="questions" className="mb-10 scroll-mt-24">
            <h2 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-ink mb-5">Questions</h2>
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
              <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">More in {category.title}</h2>
              <ul className="mb-10">{sameCategory.map((g) => <GuideCard key={g.slug} guide={g} level={3} />)}</ul>
            </>
          )}
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-azure mb-2">Other guides</h2>
          <ul>{others.map((g) => <GuideCard key={g.slug} guide={g} level={3} />)}</ul>
        </aside>
      </article>
      <Footer />
    </div>
  );
};
