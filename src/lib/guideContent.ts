import { useEffect, useState } from 'react';
import guides from '../content/guides.json';
import categories from '../content/guide-categories.json';
import translatedLocales from '../content/guides/locales.json';

// The guides are written in English (src/content/guides.json). Translations
// made by scripts/translate-guides.mjs live in src/content/guides/<locale>.json
// with the same structure, and locales.json lists the complete ones. Each
// translation is its own chunk, loaded only when someone reads that language.
// scripts/prerender.js renders the same data to static HTML, so keep the block
// types in step with it.

export type Figure = { src: string; width: number; height: number; alt: string; caption: string };

export type Block =
  | { p: string }
  | { ul: string[] }
  | { ol: string[] }
  | { code: string }
  | { examples: { context: string; bad: string; good: string }[] }
  | { figure: Figure };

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

export type GuideContent = { locale: string; guides: Guide[]; categories: GuideCategory[] };

export const EN_CONTENT: GuideContent = {
  locale: 'en',
  guides: guides as Guide[],
  categories: categories as GuideCategory[],
};

export const GUIDE_LOCALES: string[] = ['en', ...(translatedLocales as string[])];

// The language the guides are shown in: the page's own, when translated
export const guideLocaleFor = (locale: string | undefined) =>
  locale && GUIDE_LOCALES.includes(locale) ? locale : 'en';

export const guidesUrl = (locale: string) => `/${locale}/guides/`;
export const guideUrl = (locale: string, slug: string) => `/${locale}/guides/${slug}/`;
export const categoryUrl = (locale: string, id: string) => `/${locale}/guides/${id}/`;

// Links inside the guides are written as /en/...; point them at the reader's language
export const localizeHref = (href: string, locale: string) =>
  locale === 'en' ? href : href.replace(/^\/en(?=\/|$)/, `/${locale}`);

// Section anchors come from the English headings, so they stay the same in
// every language (and never end up empty for non-Latin scripts):
// "Empty alt vs missing alt" → "empty-alt-vs-missing-alt"
export const slugify = (heading: string) =>
  heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const sectionIds = (slug: string) =>
  (EN_CONTENT.guides.find((g) => g.slug === slug)?.sections ?? []).map((s) => slugify(s.heading));

const cache = new Map<string, GuideContent>([['en', EN_CONTENT]]);

export const loadGuideContent = async (locale: string): Promise<GuideContent> => {
  const cached = cache.get(locale);
  if (cached) return cached;
  const data = await import(`../content/guides/${locale}.json`);
  const content: GuideContent = { locale, guides: data.guides, categories: data.categories };
  cache.set(locale, content);
  return content;
};

// The guide content for a page locale; null while a translation loads
export const useGuideContent = (pageLocale: string | undefined): GuideContent | null => {
  const locale = guideLocaleFor(pageLocale);
  const [content, setContent] = useState<GuideContent | null>(() => cache.get(locale) ?? null);
  useEffect(() => {
    let live = true;
    const cached = cache.get(locale);
    if (cached) {
      setContent(cached);
      return;
    }
    setContent(null);
    loadGuideContent(locale)
      .then((c) => live && setContent(c))
      // A missing chunk (an old tab after a deploy) falls back to English
      .catch(() => live && setContent(EN_CONTENT));
    return () => {
      live = false;
    };
  }, [locale]);
  return content && content.locale === locale ? content : null;
};

export const categoryOf = (content: GuideContent, guide: Guide) => content.categories.find((c) => c.id === guide.category);

// The first illustration in a guide, used as its thumbnail
export const firstFigure = (guide: Guide) => {
  for (const section of guide.sections) {
    for (const block of section.blocks) if ('figure' in block) return block.figure;
  }
  return undefined;
};

export const blockText = (b: Block): string => {
  if ('p' in b) return b.p;
  if ('ul' in b) return b.ul.join(' ');
  if ('ol' in b) return b.ol.join(' ');
  if ('code' in b) return b.code;
  if ('figure' in b) return b.figure.caption;
  return b.examples.map((e) => `${e.context} ${e.bad} ${e.good}`).join(' ');
};

const guideText = (guide: Guide) =>
  [
    guide.summary,
    ...guide.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]),
    ...guide.faq.map((f) => `${f.q} ${f.a}`),
  ].join(' ');

// From the English text, so every language shows the same reading time:
// about 220 words a minute
export const readingMinutes = (slug: string) => {
  const guide = EN_CONTENT.guides.find((g) => g.slug === slug);
  return guide ? Math.max(1, Math.round(guideText(guide).split(/\s+/).length / 220)) : 1;
};

const plain = (text: string) =>
  text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').toLocaleLowerCase();

type IndexEntry = { guide: Guide; fields: { text: string; weight: number }[] };
const indexes = new WeakMap<GuideContent, IndexEntry[]>();

// Searchable text per guide, weighted: a match in the title counts most
const searchIndex = (content: GuideContent) => {
  let index = indexes.get(content);
  if (!index) {
    index = content.guides.map((guide) => ({
      guide,
      fields: [
        { text: plain(guide.title), weight: 4 },
        { text: plain(`${guide.description} ${categoryOf(content, guide)?.title ?? ''}`), weight: 2 },
        { text: plain(guide.sections.map((s) => s.heading).join(' ')), weight: 1.5 },
        { text: plain(guideText(guide)), weight: 1 },
      ],
    }));
    indexes.set(content, index);
  }
  return index;
};

// Guides containing every word of the query, best matches first
export const searchGuides = (content: GuideContent, query: string) => {
  const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return searchIndex(content)
    .map(({ guide, fields }) => {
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
