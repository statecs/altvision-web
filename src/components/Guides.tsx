import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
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

export type GuideCategory = { id: string; title: string; description: string };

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

// Guides grouped by category, in the order the categories are listed
export const GUIDES_BY_CATEGORY = CATEGORIES.map((category) => ({
  category,
  guides: GUIDES.filter((g) => g.category === category.id),
}));

const categoryOf = (guide: Guide) => CATEGORIES.find((c) => c.id === guide.category);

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

export const GuidesIndex = () => {
  usePageTitle('Alt text guides – AltVision');
  return (
    <div className="container mx-auto px-6">
      <main className="max-w-3xl mx-auto pt-16 md:pt-24" lang="en">
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-azure block mb-3">Guides</span>
        <h1 className="font-display text-4xl md:text-5xl font-medium tracking-tight mb-6">Alt text guides</h1>
        <p className="text-lg text-ink/75 leading-relaxed mb-8">
          Practical guides to writing, checking and generating alt text — for WordPress sites, WCAG compliance and everyday web work.
        </p>
        <nav aria-label="Guide topics" className="flex flex-wrap gap-2 mb-14">
          {CATEGORIES.map((c) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              className="font-mono text-xs uppercase tracking-[0.12em] px-3 py-1.5 rounded-full border border-ink/20 text-ink-soft hover:border-ink hover:text-ink transition-colors"
            >
              {c.title}
            </a>
          ))}
        </nav>
        {GUIDES_BY_CATEGORY.map(({ category, guides: list }) => (
          <section key={category.id} id={category.id} className="mb-16 scroll-mt-24" aria-labelledby={`${category.id}-heading`}>
            <h2 id={`${category.id}-heading`} className="font-display text-3xl font-medium tracking-tight">{category.title}</h2>
            <p className="text-ink/60 mt-2 mb-4">{category.description}</p>
            <ul className="border-t border-ink">
              {list.map((g) => <GuideCard key={g.slug} guide={g} level={3} />)}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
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
              <Link to={`/en/guides/#${category.id}`} className="hover:text-azure transition-colors">{category.title}</Link>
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
