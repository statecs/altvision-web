import { EN_CONTENT, searchGuides as search, localizeHref, sectionIds } from '../lib/guideContent';

const searchGuides = (q: string) => search(EN_CONTENT, q);
const CATEGORIES = EN_CONTENT.categories;
const GUIDES = EN_CONTENT.guides;

describe('searchGuides', () => {
  it('returns nothing for an empty query', () => {
    expect(searchGuides('   ')).toEqual([]);
  });

  it('ranks a title match first', () => {
    expect(searchGuides('wordpress')[0].slug).toBe('how-to-add-alt-text-in-wordpress');
    expect(searchGuides('chart')[0].slug).toBe('alt-text-for-charts-and-graphs');
  });

  it('requires every word of the query', () => {
    const results = searchGuides('product gallery');
    expect(results.map((g) => g.slug)).toContain('alt-text-for-product-images');
    expect(results.every((g) => /gallery/i.test(JSON.stringify(g)))).toBe(true);
  });

  it('is case-insensitive and finds words in the body', () => {
    expect(searchGuides('WCAG').length).toBeGreaterThan(1);
    expect(searchGuides('ganache').map((g) => g.slug)).toEqual(['alt-text-for-seo']);
  });

  it('returns nothing when no guide matches', () => {
    expect(searchGuides('zebra crossing quantum')).toEqual([]);
  });
});

describe('guide categories', () => {
  it('puts every guide in a known category', () => {
    const ids = CATEGORIES.map((c) => c.id);
    expect(GUIDES.every((g) => ids.includes(g.category))).toBe(true);
  });
});

describe('localized links', () => {
  it('points /en links at the reader language', () => {
    expect(localizeHref('/en/guides/x/', 'sv')).toBe('/sv/guides/x/');
    expect(localizeHref('/en', 'de')).toBe('/de');
    expect(localizeHref('/english/', 'de')).toBe('/english/');
    expect(localizeHref('/en/guides/x/', 'en')).toBe('/en/guides/x/');
  });

  it('gives every section a stable, non-empty anchor', () => {
    for (const g of GUIDES) {
      const ids = sectionIds(g.slug);
      expect(ids).toHaveLength(g.sections.length);
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
