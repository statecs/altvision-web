// Runs after `react-scripts build`. The app is client-rendered, so every URL
// used to return the same empty shell with an English <title> — crawlers that
// don't execute JavaScript (most AI crawlers) saw nothing, and Google saw 31
// identical heads. This writes a real HTML file per locale with its own
// language, title, description, canonical, hreflang, structured data and the
// page's text inside #root (React replaces it on first render), then generates
// sitemap.xml and llms.txt from the same translations.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SITE = 'https://altvision.se';
const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const LOCALES_DIR = path.join(ROOT, 'public', 'locales');
const DEFAULT_LOCALE = 'en';

// Single source for store links and the language list, read from the app code
const storesSrc = fs.readFileSync(path.join(ROOT, 'src/lib/stores.ts'), 'utf8');
const WORDPRESS_URL = storesSrc.match(/WORDPRESS_PLUGIN_URL = '([^']+)'/)[1];
const CHROME_URL = storesSrc.match(/id: 'chrome',\s*url: '([^']+)'/)[1];
const FIREFOX_URL = storesSrc.match(/id: 'firefox',\s*url: '([^']+)'/)[1];
const GITHUB_URL = 'https://github.com/statecs/AltVision-plugin';
const GUIDES = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/guides.json'), 'utf8'));
const CATEGORIES = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/guide-categories.json'), 'utf8'));
// Translations made by scripts/translate-guides.mjs; locales.json lists the complete ones
const GUIDE_LOCALES = [DEFAULT_LOCALE, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/guides/locales.json'), 'utf8'))];
const guideLocaleFor = (locale) => (GUIDE_LOCALES.includes(locale) ? locale : DEFAULT_LOCALE);
const guideContent = (locale) =>
  locale === DEFAULT_LOCALE
    ? { guides: GUIDES, categories: CATEGORIES }
    : JSON.parse(fs.readFileSync(path.join(ROOT, `src/content/guides/${locale}.json`), 'utf8'));
const categoryUrl = (c, locale = DEFAULT_LOCALE) => `${SITE}/${locale}/guides/${c.id}/`;
// Topic pages share /:locale/guides/:slug with the guides
for (const c of CATEGORIES) {
  if (GUIDES.some((g) => g.slug === c.id)) throw new Error(`prerender: guide slug "${c.id}" clashes with a category`);
}
const figuresOf = (g) => g.sections.flatMap((s) => s.blocks.filter((b) => b.figure).map((b) => b.figure));
// Same as slugify and readingMinutes in src/lib/guideContent.ts
const sectionId = (heading) => heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const blockText = (b) =>
  b.p || (b.ul || b.ol || []).join(' ') || b.code || (b.figure && b.figure.caption) ||
  (b.examples || []).map((e) => `${e.context} ${e.bad} ${e.good}`).join(' ');
const readingMinutes = (g) =>
  Math.max(1, Math.round([g.summary, ...g.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]), ...g.faq.map((f) => `${f.q} ${f.a}`)]
    .join(' ').split(/\s+/).length / 220));
const figureImage = (f) => ({ '@type': 'ImageObject', url: `${SITE}${f.src}`, width: f.width, height: f.height, caption: f.caption });
const guideUrl = (slug, locale = DEFAULT_LOCALE) => `${SITE}/${locale}/guides/${slug}/`;
const guidesUrl = (locale = DEFAULT_LOCALE) => `${SITE}/${locale}/guides/`;
const GUIDES_URL = guidesUrl();
// Anchors and reading time come from the English, so they match in every language
const SECTION_IDS = Object.fromEntries(GUIDES.map((g) => [g.slug, g.sections.map((s) => sectionId(s.heading))]));
const READING_MINUTES = Object.fromEntries(GUIDES.map((g) => [g.slug, readingMinutes(g)]));
// Links inside the guides are written as /en/...; point them at the page's language
const localizeHref = (href, locale) => (locale === DEFAULT_LOCALE ? href : href.replace(/^\/en(?=\/|$)/, `/${locale}`));
// {{name}} placeholders in translation strings
const fmt = (text, vars = {}) => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

const dropdownSrc = fs.readFileSync(path.join(ROOT, 'src/components/LanguageDropdown.tsx'), 'utf8');
const LANGUAGES = [...dropdownSrc.matchAll(/code: '([a-z]+)', name: '([^']+)'/g)].map(([, code, name]) => ({ code, name }));
const LOCALES = LANGUAGES.map((l) => l.code).sort();

// Open Graph wants language_TERRITORY
const OG_LOCALES = {
  ar: 'ar_AR', bn: 'bn_IN', cs: 'cs_CZ', da: 'da_DK', de: 'de_DE', el: 'el_GR', en: 'en_US', es: 'es_ES',
  fi: 'fi_FI', fr: 'fr_FR', he: 'he_IL', hi: 'hi_IN', hu: 'hu_HU', id: 'id_ID', it: 'it_IT', ja: 'ja_JP',
  ko: 'ko_KR', nl: 'nl_NL', no: 'nb_NO', pl: 'pl_PL', pt: 'pt_BR', ro: 'ro_RO', ru: 'ru_RU', sv: 'sv_SE',
  ta: 'ta_IN', th: 'th_TH', tr: 'tr_TR', uk: 'uk_UA', ur: 'ur_PK', vi: 'vi_VN', zh: 'zh_CN',
};
const RTL_LOCALES = ['ar', 'he', 'ur'];

const ORG_ID = `${SITE}/#organization`;
const AUTHOR_ID = `${SITE}/#author`;
const WP_ID = `${SITE}/#wordpress-plugin`;
const EXT_ID = `${SITE}/#browser-extension`;
const FIREFOX_ID = `${SITE}/#firefox-addon`;
const LOGO = { '@type': 'ImageObject', '@id': `${SITE}/#logo`, url: `${SITE}/logo512.png`, width: 512, height: 512, caption: 'AltVision' };
const OG_IMAGE = { '@type': 'ImageObject', url: `${SITE}/og-image.png`, width: 1200, height: 630 };
const SCREENSHOTS = {
  wordpress: { '@type': 'ImageObject', url: `${SITE}/screens/wordpress-alt-text-manager.webp`, width: 1100, height: 653 },
  extension: { '@type': 'ImageObject', url: `${SITE}/screens/browser-extension.webp`, width: 1120, height: 860 },
};

// Version and release dates from the public store APIs, so the markup says
// which release is current. A failed request just leaves the fields out.
const getJson = async (url) => {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`prerender: could not fetch ${url} (${e.message}); continuing without it`);
    return null;
  }
};
const isoDate = (s) => {
  const d = s && new Date(String(s).replace(/(\d)(am|pm)/i, '$1 $2'));
  return d && !isNaN(d) ? d.toISOString().slice(0, 10) : undefined;
};
const fetchStoreInfo = async () => {
  if (process.env.SKIP_STORE_FETCH) return { wp: {}, ext: {} };
  const wpSlug = WORDPRESS_URL.match(/plugins\/([^/]+)/)[1];
  const amoSlug = FIREFOX_URL.match(/addon\/([^/]+)/)[1];
  const [wp, amo] = await Promise.all([
    getJson(`https://api.wordpress.org/plugins/info/1.2/?action=plugin_information&request[slug]=${wpSlug}&request[fields][sections]=0`),
    getJson(`https://addons.mozilla.org/api/v5/addons/addon/${amoSlug}/`),
  ]);
  return {
    wp: wp ? { softwareVersion: wp.version, datePublished: isoDate(wp.added), dateModified: isoDate(wp.last_updated) } : {},
    ext: amo ? { softwareVersion: amo.current_version && amo.current_version.version, dateModified: isoDate(amo.last_updated) } : {},
  };
};
let STORE_INFO = { wp: {}, ext: {} };

// Site-wide entities, on every page so each one is self-contained. Pages refer
// to them by @id; `description` lets the home pages describe the apps in the
// page's own language.
const siteGraph = ({ locale = DEFAULT_LOCALE, description, wpFeatures, extFeatures } = {}) => {
  const offers = { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' };
  const app = (fields) =>
    Object.fromEntries(Object.entries({ ...fields }).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));
  return [
    {
      '@type': 'Organization',
      '@id': ORG_ID,
      name: 'AltVision',
      url: `${SITE}/`,
      logo: LOGO,
      image: { '@id': `${SITE}/#logo` },
      description: 'AltVision makes AI alt text tools for websites: a WordPress plugin and a browser extension for Chrome and Firefox.',
      founder: { '@id': AUTHOR_ID },
      // No sameAs: the store listings and the GitHub repository identify the
      // products (they are on the SoftwareApplication nodes), not AltVision.
      contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'support@cstate.se' },
    },
    { '@type': 'Person', '@id': AUTHOR_ID, name: 'Christopher State', url: 'https://cstate.se', worksFor: { '@id': ORG_ID } },
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      url: `${SITE}/`,
      name: 'AltVision',
      alternateName: ['AltVision AI', 'AltVision Alt Text Generator'],
      publisher: { '@id': ORG_ID },
      inLanguage: LOCALES,
    },
    app({
      '@type': 'SoftwareApplication',
      '@id': WP_ID,
      name: 'AltVision – AI Alt Text Generator for WordPress',
      alternateName: ['AltVision WordPress plugin', 'Alt Text Manager'],
      applicationCategory: 'WebApplication',
      applicationSubCategory: 'WordPress plugin',
      operatingSystem: 'WordPress 5.0+',
      description,
      featureList: wpFeatures,
      url: `${SITE}/${locale}/`,
      downloadUrl: WORDPRESS_URL,
      installUrl: WORDPRESS_URL,
      screenshot: SCREENSHOTS.wordpress,
      image: { '@id': `${SITE}/#logo` },
      sameAs: [WORDPRESS_URL, GITHUB_URL],
      license: 'https://www.gnu.org/licenses/gpl-2.0.html',
      isAccessibleForFree: true,
      offers,
      author: { '@id': AUTHOR_ID },
      publisher: { '@id': ORG_ID },
      inLanguage: LOCALES,
      ...STORE_INFO.wp,
    }),
    app({
      '@type': 'SoftwareApplication',
      '@id': EXT_ID,
      name: 'AltVision – AI Alt Text & Accessibility Browser Extension',
      alternateName: ['AltVision Chrome extension', 'AltVision Firefox add-on'],
      applicationCategory: 'BrowserApplication',
      applicationSubCategory: 'Browser extension',
      operatingSystem: 'Chrome, Firefox',
      description,
      featureList: extFeatures,
      url: `${SITE}/${locale}/`,
      downloadUrl: [CHROME_URL, FIREFOX_URL],
      installUrl: CHROME_URL,
      screenshot: SCREENSHOTS.extension,
      image: { '@id': `${SITE}/#logo` },
      sameAs: [CHROME_URL, FIREFOX_URL],
      isAccessibleForFree: true,
      offers,
      author: { '@id': AUTHOR_ID },
      publisher: { '@id': ORG_ID },
      inLanguage: LOCALES,
    }),
    // Version and update date come from addons.mozilla.org, so they describe
    // the Firefox build only; Chrome can lag behind or run ahead of it.
    ...(STORE_INFO.ext.softwareVersion
      ? [app({
          '@type': 'SoftwareApplication',
          '@id': FIREFOX_ID,
          name: 'AltVision for Firefox',
          applicationCategory: 'BrowserApplication',
          operatingSystem: 'Firefox',
          url: FIREFOX_URL,
          downloadUrl: FIREFOX_URL,
          isPartOf: { '@id': EXT_ID },
          publisher: { '@id': ORG_ID },
          offers,
          ...STORE_INFO.ext,
        })]
      : []),
  ];
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const load = (locale) => JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'translation.json'), 'utf8'));
const homeUrl = (locale) => `${SITE}/${locale}/`;

// Last commit touching the given paths, so lastmod reflects real content changes.
// Memoised: the home graph and the sitemap ask for the same paths, and must
// agree even if the fallback date is taken around midnight.
const lastmodCache = new Map();
const lastmod = (...paths) => {
  const key = paths.join(' ');
  if (!lastmodCache.has(key)) {
    let d = '';
    try {
      d = execSync(`git log -1 --format=%cs -- ${key}`, { cwd: ROOT }).toString().trim();
    } catch (e) {}
    lastmodCache.set(key, d || new Date().toISOString().slice(0, 10));
  }
  return lastmodCache.get(key);
};

// Meta descriptions: whole sentences up to ~160 characters
const summarize = (text, max = 160) => {
  const sentences = text.match(/[^.!?。！？।]+[.!?。！？।]+\s*/g) || [text];
  let out = '';
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  out = out.trim();
  if (!out) out = text.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return out;
};

// Strip the "Label: " prefix some feature strings carry, for schema featureList
const featureText = (s) => s.replace(/^[^:：]{1,40}[:：]\s*/, '');

const pageCopy = (t) => {
  const h = t.home;
  return {
    title: `AltVision – ${h.hero.title} ${h.hero.titleHighlight}`,
    description: summarize(h.description),
    wpFeatures: ['oneClick', 'wpReady', 'formatSupport', 'accessibility'].map((k) => h.wordpress[k]),
    extFeatures: ['altTextDetection', 'contextAware', 'multipleLanguages', 'visualTools'].map((k) => h.chrome[k]),
    faq: Array.isArray(h.faq.items) ? h.faq.items : [],
  };
};

const siteCopy = (locale, t, copy) => ({
  locale,
  description: t.home.description,
  wpFeatures: copy.wpFeatures.map(featureText),
  extFeatures: copy.extFeatures.map(featureText),
});

const structuredData = (locale, t, copy) => {
  const url = homeUrl(locale);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...siteGraph(siteCopy(locale, t, copy)),
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: copy.title,
        description: copy.description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE}/#website` },
        publisher: { '@id': ORG_ID },
        primaryImageOfPage: OG_IMAGE,
        about: [{ '@id': WP_ID }, { '@id': EXT_ID }],
        mainEntity: { '@id': `${url}#faq` },
        dateModified: lastmod(`public/locales/${locale}`, 'src'),
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        inLanguage: locale,
        mainEntity: copy.faq.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  };
};

// The site header with the same links as the menu in Navigation.tsx, so
// crawlers that don't run JavaScript can follow them
const siteHeader = (locale, t) => `<header><a href="/${locale}/"><strong>AltVision</strong></a>
<nav aria-label="${esc(t.nav.main)}"><ul><li><a href="/${locale}/#wordpress">${esc(t.nav.wordpressPlugin)}</a></li><li><a href="/${locale}/#extension">${esc(t.nav.browserExtension)}</a></li><li><a href="/${guideLocaleFor(locale)}/guides/">${esc(t.nav.guides)}</a></li><li><a href="/${locale}/#faq">${esc(t.home.faq.label)}</a></li></ul></nav></header>`;

// The guide list on a home page, in its language when the guides are translated
const homeGuides = (locale) => {
  const gl = guideLocaleFor(locale);
  const { guides } = guideContent(gl);
  const ui = guideUi(gl);
  return `<section lang="${gl}"><h2>${esc(ui.title)}</h2><ul>${guides.map((g) => `<li><a href="/${gl}/guides/${g.slug}/">${esc(g.title)}</a></li>`).join('')}</ul></section>`;
};

// The text of the home page as plain semantic HTML, shown until React renders
const staticBody = (locale, t, copy) => {
  const h = t.home;
  const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const faqHref = (href) => (href.startsWith('/') ? `/en${href}/` : href);
  const reviews = (Array.isArray(h.reviews.items) ? h.reviews.items : [])
    .map((r) => `<blockquote>${r.title ? `<p><strong>${esc(r.title)}</strong></p>` : ''}<p>${esc(r.quote)}</p></blockquote>`)
    .join('');
  return `<div class="prerender">
${siteHeader(locale, t)}
<main>
<h1>${esc(h.hero.title)} <em>${esc(h.hero.titleHighlight)}</em></h1>
<p>${esc(h.description)}</p>
<p><a href="${WORDPRESS_URL}">${esc(h.hero.wpButton)}</a> · <a href="${CHROME_URL}">${esc(h.hero.chromeButton)}</a> · <a href="${FIREFOX_URL}">${esc(h.hero.firefoxButton)}</a></p>
<section id="wordpress"><h2>${esc(h.wordpress.title)}</h2>${list(copy.wpFeatures)}<p><a href="${WORDPRESS_URL}">${esc(t.footer.downloadWP)}</a></p></section>
<section id="extension"><h2>${esc(h.chrome.title)}</h2>${list(copy.extFeatures)}<p><a href="${CHROME_URL}">${esc(t.footer.downloadChrome)}</a> · <a href="${FIREFOX_URL}">${esc(t.footer.downloadFirefox)}</a></p></section>
<section><h2>${esc(h.reviews.title)}</h2>${reviews}</section>
<section id="faq"><h2>${esc(h.faq.title)}</h2>${copy.faq
    .map(
      (i) =>
        `<h3>${esc(i.q)}</h3><p>${esc(i.a)}${i.href ? ` <a href="${esc(faqHref(i.href))}">${esc(i.linkText || i.href)}</a>` : ''}</p>`
    )
    .join('')}</section>
</main>
${homeGuides(locale)}
<footer>
<p><a href="/en/terms/">${esc(t.footer.termsOfUse)}</a> · <a href="/en/privacy/">${esc(t.footer.privacyPolicy)}</a> · <a href="${GITHUB_URL}">${esc(t.footer.openSource)}</a></p>
<nav aria-label="Languages"><ul>${LANGUAGES.map((l) => `<li><a href="/${l.code}/" hreflang="${l.code}" lang="${l.code}">${esc(l.name)}</a></li>`).join('')}</ul></nav>
</footer>
</div>`;
};

// Same inline markup as Guides.tsx: **bold**, `code`, [text](url)
const inlineHtml = (text, locale = DEFAULT_LOCALE) =>
  esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, label, href) => `<a href="${localizeHref(href, locale)}">${label}</a>`);
const inlineText = (text) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');

const blockHtml = (b, locale, ui) => {
  if (b.p) return `<p>${inlineHtml(b.p, locale)}</p>`;
  if (b.ul) return `<ul>${b.ul.map((i) => `<li>${inlineHtml(i, locale)}</li>`).join('')}</ul>`;
  if (b.ol) return `<ol>${b.ol.map((i) => `<li>${inlineHtml(i, locale)}</li>`).join('')}</ol>`;
  if (b.code) return `<pre dir="ltr"><code>${esc(b.code)}</code></pre>`;
  if (b.figure)
    return `<figure><img src="${b.figure.src}" width="${b.figure.width}" height="${b.figure.height}" alt="${esc(b.figure.alt)}" loading="lazy"/><figcaption>${esc(b.figure.caption)}</figcaption></figure>`;
  if (b.examples)
    return b.examples
      .map((e) => `<p><strong>${esc(e.context)}</strong><br/>${esc(ui.weak)}: <s>${esc(e.bad)}</s><br/>${esc(ui.better)}: ${esc(e.good)}</p>`)
      .join('');
  return '';
};

// Everything a guide page in one language needs
const guideCtx = (locale) => {
  const t = locale === DEFAULT_LOCALE ? EN : load(locale);
  const content = guideContent(locale);
  return {
    locale,
    t,
    ui: guideUi(locale),
    site: siteCopy(locale, t, pageCopy(t)),
    guides: content.guides,
    categories: content.categories,
    categoryOf: (g) => content.categories.find((c) => c.id === g.category),
  };
};

const crumbs = (ctx, ...extra) =>
  `<nav aria-label="Breadcrumb"><a href="/${ctx.locale}/">AltVision</a> / <a href="/${ctx.locale}/guides/">${esc(ctx.ui.label)}</a>${extra
    .map(([href, label]) => ` / <a href="${href}">${esc(label)}</a>`)
    .join('')}</nav>`;

const guideBody = (ctx, g) => {
  const { locale, ui } = ctx;
  const cat = ctx.categoryOf(g);
  const ids = SECTION_IDS[g.slug];
  const contents = [...g.sections.map((s, i) => [ids[i], s.heading]), ...(g.faq.length ? [['questions', ui.questions]] : [])];
  return `<div class="prerender">
${siteHeader(locale, ctx.t)}
${crumbs(ctx, [`/${locale}/guides/${cat.id}/`, cat.title])}
<article>
<h1>${esc(g.title)}</h1>
<p>${esc(ui.updated)} <time datetime="${g.updated}">${g.updated}</time> · ${esc(fmt(ui.minRead, { count: READING_MINUTES[g.slug] }))}</p>
${locale === DEFAULT_LOCALE ? '' : `<p>${esc(ui.translatedNotice)} <a href="/en/guides/${g.slug}/" hreflang="en">${esc(ui.readOriginal)}</a></p>`}
<p><strong>${inlineHtml(g.summary, locale)}</strong></p>
<nav aria-label="${esc(ui.onThisPage)}"><h2>${esc(ui.onThisPage)}</h2><ol>${contents.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol></nav>
${g.sections.map((s, i) => `<section id="${ids[i]}"><h2>${esc(s.heading)}</h2>${s.blocks.map((b) => blockHtml(b, locale, ui)).join('')}</section>`).join('\n')}
${g.faq.length ? `<section id="questions"><h2>${esc(ui.questions)}</h2>${g.faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>` : ''}
</article>
<aside><h2>${esc(ui.otherGuides)}</h2><ul>${ctx.guides.filter((o) => o.slug !== g.slug).map((o) => `<li><a href="/${locale}/guides/${o.slug}/">${esc(o.title)}</a></li>`).join('')}</ul></aside>
<footer><p><a href="${WORDPRESS_URL}">AltVision for WordPress</a> · <a href="${CHROME_URL}">Chrome</a> · <a href="${FIREFOX_URL}">Firefox</a></p></footer>
</div>`;
};

const guideIndexBody = (ctx) => `<div class="prerender">
${siteHeader(ctx.locale, ctx.t)}
<main><h1>${esc(ctx.ui.title)}</h1><p>${esc(ctx.ui.intro)}</p>
<ul>${ctx.categories.map((c) => `<li><a href="/${ctx.locale}/guides/${c.id}/"><img src="${c.image.src}" width="${c.image.width}" height="${c.image.height}" alt=""/><h2>${esc(c.title)}</h2></a><p>${esc(c.description)}</p><ul>${ctx.guides.filter((g) => g.category === c.id)
  .map((g) => `<li><a href="/${ctx.locale}/guides/${g.slug}/">${esc(g.title)}</a></li>`).join('')}</ul></li>`).join('')}</ul></main>
</div>`;

const categoryBody = (ctx, c) => {
  const list = ctx.guides.filter((g) => g.category === c.id);
  return `<div class="prerender">
${siteHeader(ctx.locale, ctx.t)}
${crumbs(ctx)}
<main><h1>${esc(c.title)}</h1><p>${esc(c.intro)}</p><img src="${c.image.src}" width="${c.image.width}" height="${c.image.height}" alt=""/>
<ul>${list.map((g) => `<li><h2><a href="/${ctx.locale}/guides/${g.slug}/">${esc(g.title)}</a></h2><p>${esc(g.description)}</p></li>`).join('')}</ul>
<aside><h2>${esc(ctx.ui.otherTopics)}</h2><ul>${ctx.categories.filter((o) => o.id !== c.id).map((o) => `<li><a href="/${ctx.locale}/guides/${o.id}/">${esc(o.title)}</a></li>`).join('')}</ul></aside></main>
</div>`;
};

const breadcrumbs = (id, items) => ({
  '@type': 'BreadcrumbList',
  '@id': `${id}#breadcrumb`,
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});

// Site entities described in English, for the English-only pages
let EN_SITE = {};
// English translations, for the header on English-only pages
let EN = {};

const guideData = (ctx, g) => {
  const { locale, ui } = ctx;
  const url = guideUrl(g.slug, locale);
  const cat = ctx.categoryOf(g);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...siteGraph(ctx.site),
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: g.title,
        description: g.description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE}/#website` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        primaryImageOfPage: OG_IMAGE,
        datePublished: g.published,
        dateModified: g.updated,
      },
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: g.title,
        description: g.description,
        abstract: inlineText(g.summary),
        url,
        mainEntityOfPage: { '@id': `${url}#webpage` },
        datePublished: g.published,
        dateModified: g.updated,
        inLanguage: locale,
        image: [OG_IMAGE, ...figuresOf(g).map(figureImage)],
        articleSection: cat.title,
        timeRequired: `PT${READING_MINUTES[g.slug]}M`,
        about: [{ '@type': 'Thing', name: 'Alt text' }, { '@type': 'Thing', name: 'Web accessibility' }],
        mentions: [{ '@id': WP_ID }, { '@id': EXT_ID }],
        wordCount: guideMarkdown(g, ui).split(/\s+/).length,
        author: { '@id': AUTHOR_ID },
        publisher: { '@id': ORG_ID },
        isPartOf: { '@type': 'CollectionPage', '@id': `${categoryUrl(cat, locale)}#webpage`, url: categoryUrl(cat, locale), name: cat.title },
        ...(locale === DEFAULT_LOCALE
          ? GUIDE_LOCALES.length > 1
            ? { workTranslation: GUIDE_LOCALES.slice(1).map((l) => ({ '@id': `${guideUrl(g.slug, l)}#article` })) }
            : {}
          : { translationOfWork: { '@id': `${guideUrl(g.slug)}#article` } }),
      },
      breadcrumbs(url, [['AltVision', homeUrl(locale)], [ui.label, guidesUrl(locale)], [cat.title, categoryUrl(cat, locale)], [g.title, url]]),
      ...(g.faq.length
        ? [{
            '@type': 'FAQPage',
            '@id': `${url}#faq`,
            inLanguage: locale,
            mainEntity: g.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          }]
        : []),
    ],
  };
};

// A guide as Markdown, for llms-full.txt
const blockMarkdown = (b, ui) => {
  if (b.p) return b.p;
  if (b.ul) return b.ul.map((i) => `- ${i}`).join('\n');
  if (b.ol) return b.ol.map((i, n) => `${n + 1}. ${i}`).join('\n');
  if (b.code) return '```\n' + b.code + '\n```';
  if (b.figure) return `![${b.figure.alt}](${SITE}${b.figure.src})\n\n_${b.figure.caption}_`;
  if (b.examples) return b.examples.map((e) => `- ${e.context}\n  - ${ui.weak}: ${e.bad}\n  - ${ui.better}: ${e.good}`).join('\n');
  return '';
};
const guideMarkdown = (g, ui = guideUi(DEFAULT_LOCALE)) =>
  [
    `# ${g.title}`,
    `${ui.updated} ${g.updated}`,
    g.summary,
    ...g.sections.map((sec) => `## ${sec.heading}\n\n${sec.blocks.map((b) => blockMarkdown(b, ui)).join('\n\n')}`),
    ...(g.faq.length ? [`## ${ui.questions}\n\n${g.faq.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}`] : []),
  ].join('\n\n');

const ldScript = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

// Minimal styling so the pre-render reads as a page, not raw HTML, for the
// moment before the bundle runs (in both themes: public/index.html sets
// .dark on <html> before this paints)
const PRERENDER_STYLE = `<style>.prerender{max-width:46rem;margin:0 auto;padding:2rem 1.5rem;font-family:Archivo,system-ui,sans-serif;color:#131C2B;background:#F4F7FC;line-height:1.6}.prerender h1,.prerender h2,.prerender h3{font-family:Fraunces,Georgia,serif;font-weight:500;line-height:1.15}.prerender a{color:#2F64B5}.prerender nav ul{display:flex;flex-wrap:wrap;gap:.25rem 1rem;list-style:none;padding:0}.prerender pre{background:#131C2B;color:#F4F7FC;padding:1rem;overflow-x:auto}.prerender img{max-width:100%;height:auto}.prerender figcaption{font-size:.875rem;color:#5A6B84}.dark .prerender{color:#E4EBF5;background:#0E1522}.dark .prerender a{color:#8DB4EC}.dark .prerender pre{background:#070B13}.dark .prerender figcaption{color:#98A9C0}</style>`;

const hreflangLinks = () =>
  [
    ...LOCALES.map((l) => `<link rel="alternate" hreflang="${l}" href="${homeUrl(l)}"/>`),
    `<link rel="alternate" hreflang="x-default" href="${homeUrl(DEFAULT_LOCALE)}"/>`,
  ].join('');

// The language versions of one guide page (only once a translation exists)
const guideAlternates = (urlFor) =>
  GUIDE_LOCALES.length > 1
    ? [
        ...GUIDE_LOCALES.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlFor(l)}"/>`),
        `<link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT_LOCALE)}"/>`,
      ].join('')
    : '';
const sitemapAlternates = (links) =>
  links.replace(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g, '\n    <xhtml:link rel="alternate" hreflang="$1" href="$2"/>');

// The guides UI strings for a locale, English where a string is missing
const guideUi = (locale) => {
  const own = locale === DEFAULT_LOCALE ? {} : load(locale).guides || {};
  return { ...load(DEFAULT_LOCALE).guides, ...own };
};

const ogLocaleAlternates = (locale) =>
  LOCALES.filter((l) => l !== locale).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALES[l]}"/>`).join('');

const setMeta = (html, attr, key, value) => {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}"/>`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `${tag}</head>`);
};

const renderHead = (template, { locale, title, description, canonical, extraHead = '' }) => {
  const dir = RTL_LOCALES.includes(locale) ? ' dir="rtl"' : '';
  let html = template
    .replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${locale}"${dir}>`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = setMeta(html, 'name', 'description', description);
  html = setMeta(html, 'property', 'og:url', canonical);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:locale', OG_LOCALES[locale]);
  html = setMeta(html, 'property', 'og:site_name', 'AltVision');
  html = setMeta(html, 'property', 'og:image:alt', 'AltVision – AI alt text generator for WordPress, Chrome and Firefox');
  html = setMeta(html, 'name', 'twitter:url', canonical);
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  return html.replace('</head>', `<link rel="canonical" href="${canonical}"/>${extraHead}</head>`);
};

const write = (rel, html) => {
  const file = path.join(BUILD, rel, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};

const main = async () => {
STORE_INFO = await fetchStoreInfo();

const template = fs.readFileSync(path.join(BUILD, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) {
  throw new Error('prerender: build/index.html has no empty #root — was it already prerendered?');
}

const en = load(DEFAULT_LOCALE);
EN = en;
const enCopy = pageCopy(en);
EN_SITE = siteCopy(DEFAULT_LOCALE, en, enCopy);

// Terms and privacy are English-only; every locale's copy points at the English one
const legalPage = (page) => {
  const url = `${SITE}/${DEFAULT_LOCALE}/${page}/`;
  const title = `${en[page].title} – AltVision`;
  return renderHead(template, {
    locale: DEFAULT_LOCALE,
    title,
    description: `${en[page].title} for AltVision, the AI alt text generator for WordPress, Chrome and Firefox.`,
    canonical: url,
    extraHead: ldScript({
      '@context': 'https://schema.org',
      '@graph': [
        ...siteGraph(EN_SITE),
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE}/#website` },
          publisher: { '@id': ORG_ID },
          breadcrumb: { '@id': `${url}#breadcrumb` },
        },
        breadcrumbs(url, [['AltVision', homeUrl(DEFAULT_LOCALE)], [en[page].title, url]]),
      ],
    }),
  });
};

for (const locale of LOCALES) {
  const t = load(locale);
  const copy = pageCopy(t);
  let html = renderHead(template, {
    locale,
    title: copy.title,
    description: copy.description,
    canonical: homeUrl(locale),
    extraHead: hreflangLinks() + ogLocaleAlternates(locale) + PRERENDER_STYLE + ldScript(structuredData(locale, t, copy)),
  });
  html = html.replace('<div id="root"></div>', `<div id="root">${staticBody(locale, t, copy)}</div>`);
  write(locale, html);

  for (const page of ['terms', 'privacy']) write(`${locale}/${page}`, legalPage(page));
}

// Unprefixed /terms and /privacy render the same English page
for (const page of ['terms', 'privacy']) {
  write(page, fs.readFileSync(path.join(BUILD, DEFAULT_LOCALE, page, 'index.html'), 'utf8'));
}

// Guides, in English and every complete translation
for (const locale of GUIDE_LOCALES) {
  const ctx = guideCtx(locale);
  const { ui } = ctx;
  const hubUrl = guidesUrl(locale);
  write(
    `${locale}/guides`,
    renderHead(template, {
      locale,
      title: `${ui.title} – AltVision`,
      description: ui.metaDescription,
      canonical: hubUrl,
      extraHead: guideAlternates((l) => guidesUrl(l)) + PRERENDER_STYLE + ldScript({
        '@context': 'https://schema.org',
        '@graph': [
          ...siteGraph(ctx.site),
          {
            '@type': 'CollectionPage',
            '@id': `${hubUrl}#webpage`,
            url: hubUrl,
            name: ui.title,
            description: ui.metaDescription,
            inLanguage: locale,
            isPartOf: { '@id': `${SITE}/#website` },
            publisher: { '@id': ORG_ID },
            breadcrumb: { '@id': `${hubUrl}#breadcrumb` },
            hasPart: ctx.categories.map((c) => ({ '@type': 'CollectionPage', '@id': `${categoryUrl(c, locale)}#webpage`, url: categoryUrl(c, locale), name: c.title })),
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: ctx.categories.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: categoryUrl(c, locale), name: c.title })),
            },
          },
          breadcrumbs(hubUrl, [['AltVision', homeUrl(locale)], [ui.label, hubUrl]]),
        ],
      }),
    }).replace('<div id="root"></div>', `<div id="root">${guideIndexBody(ctx)}</div>`)
  );

  // Topic pages, one per category
  for (const c of ctx.categories) {
    const url = categoryUrl(c, locale);
    const list = ctx.guides.filter((g) => g.category === c.id);
    const html = renderHead(template, {
      locale,
      title: `${c.title} – ${ui.title} – AltVision`,
      description: fmt(ui.categoryMetaDescription, { description: c.description }),
      canonical: url,
      extraHead: guideAlternates((l) => categoryUrl(c, l)) + PRERENDER_STYLE + ldScript({
        '@context': 'https://schema.org',
        '@graph': [
          ...siteGraph(ctx.site),
          {
            '@type': 'CollectionPage',
            '@id': `${url}#webpage`,
            url,
            name: c.title,
            description: c.intro,
            inLanguage: locale,
            isPartOf: { '@id': `${hubUrl}#webpage` },
            publisher: { '@id': ORG_ID },
            breadcrumb: { '@id': `${url}#breadcrumb` },
            primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}${c.image.src}`, width: c.image.width, height: c.image.height },
            hasPart: list.map((g) => ({ '@type': 'Article', '@id': `${guideUrl(g.slug, locale)}#article`, url: guideUrl(g.slug, locale), headline: g.title })),
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: list.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: guideUrl(g.slug, locale), name: g.title })),
            },
          },
          breadcrumbs(url, [['AltVision', homeUrl(locale)], [ui.label, hubUrl], [c.title, url]]),
        ],
      }),
    });
    write(`${locale}/guides/${c.id}`, html.replace('<div id="root"></div>', `<div id="root">${categoryBody(ctx, c)}</div>`));
  }

  for (const g of ctx.guides) {
    let html = renderHead(template, {
      locale,
      title: `${g.title} – AltVision`,
      description: g.description,
      canonical: guideUrl(g.slug, locale),
      extraHead: guideAlternates((l) => guideUrl(g.slug, l)) + PRERENDER_STYLE + ldScript(guideData(ctx, g)),
    });
    html = setMeta(html, 'property', 'og:type', 'article');
    html = setMeta(html, 'property', 'article:published_time', g.published);
    html = setMeta(html, 'property', 'article:modified_time', g.updated);
    html = setMeta(html, 'property', 'article:author', 'https://cstate.se');
    write(`${locale}/guides/${g.slug}`, html.replace('<div id="root"></div>', `<div id="root">${guideBody(ctx, g)}</div>`));
  }
}

// The root shell (also nginx's fallback for unknown paths) carries English
// metadata and points search engines at /en/; an inline script in
// public/index.html sends visitors to their own language before the bundle loads.
fs.writeFileSync(
  path.join(BUILD, 'index.html'),
  renderHead(template, {
    locale: DEFAULT_LOCALE,
    title: enCopy.title,
    description: enCopy.description,
    canonical: homeUrl(DEFAULT_LOCALE),
    extraHead: hreflangLinks() + ldScript({ '@context': 'https://schema.org', '@graph': siteGraph(EN_SITE) }),
  })
);

// --- sitemap.xml ---
const alternates = hreflangLinks()
  .replace(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g, '\n    <xhtml:link rel="alternate" hreflang="$1" href="$2"/>');
const homeImages = [SCREENSHOTS.wordpress, SCREENSHOTS.extension]
  .map((img) => `\n    <image:image><image:loc>${img.url}</image:loc></image:image>`)
  .join('');
const urls = [
  ...LOCALES.map(
    (l) => `  <url>\n    <loc>${homeUrl(l)}</loc>\n    <lastmod>${lastmod(`public/locales/${l}`, 'src')}</lastmod>${alternates}${homeImages}\n  </url>`
  ),
  ...GUIDE_LOCALES.flatMap((l) => [
    `  <url>\n    <loc>${guidesUrl(l)}</loc>\n    <lastmod>${GUIDES.map((g) => g.updated).sort().pop()}</lastmod>` +
      `${sitemapAlternates(guideAlternates((x) => guidesUrl(x)))}\n  </url>`,
    ...CATEGORIES.map(
      (c) =>
        `  <url>\n    <loc>${categoryUrl(c, l)}</loc>\n    <lastmod>${GUIDES.filter((g) => g.category === c.id).map((g) => g.updated).sort().pop()}</lastmod>` +
        `${sitemapAlternates(guideAlternates((x) => categoryUrl(c, x)))}` +
        `\n    <image:image><image:loc>${SITE}${c.image.src}</image:loc></image:image>\n  </url>`
    ),
    ...GUIDES.map(
      (g) =>
        `  <url>\n    <loc>${guideUrl(g.slug, l)}</loc>\n    <lastmod>${g.updated}</lastmod>` +
        `${sitemapAlternates(guideAlternates((x) => guideUrl(g.slug, x)))}` +
        figuresOf(g).map((f) => `\n    <image:image><image:loc>${SITE}${f.src}</image:loc></image:image>`).join('') +
        `\n  </url>`
    ),
  ]),
  `  <url>\n    <loc>${SITE}/en/terms/</loc>\n    <lastmod>${lastmod('src/components/TermsOfUse.tsx')}</lastmod>\n  </url>`,
  `  <url>\n    <loc>${SITE}/en/privacy/</loc>\n    <lastmod>${lastmod('src/components/PrivacyPolicy.tsx')}</lastmod>\n  </url>`,
];
fs.writeFileSync(
  path.join(BUILD, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>
`
);

// --- llms.txt (https://llmstxt.org) — a plain-text brief for AI assistants ---
// The format keeps H2 sections for lists of links. Everything else (facts,
// features, FAQ) comes before the first H2 and has no headings of its own.
const h = en.home;
const version = (info) => (info.softwareVersion ? ` (version ${info.softwareVersion}${info.dateModified ? `, updated ${info.dateModified}` : ''})` : '');
const llms = `# AltVision

> ${h.description}

AltVision is an AI alt text generator available as a WordPress plugin and as a browser extension for Chrome and Firefox. It writes image descriptions in 31 languages and supports WCAG 2.1 accessibility work. The WordPress plugin is free for 10 images a day; premium raises that to 500 a day and adds bulk processing. The extension's checking tools are free.

Key facts:

- Products: a WordPress plugin${version(STORE_INFO.wp)} and a browser extension for Chrome and Firefox${STORE_INFO.ext.softwareVersion ? ` (Firefox version ${STORE_INFO.ext.softwareVersion}${STORE_INFO.ext.dateModified ? `, updated ${STORE_INFO.ext.dateModified}` : ''})` : ''}.
- How it works: the AI reads the image and the text around it (headings, paragraphs, captions) and writes alt text to match; every description can be reviewed and edited.
- Languages: alt text in 31 languages; this site is available in the same 31.
- Pricing: the WordPress plugin is free for 10 images a day, with no API key needed. Premium allows up to 500 images a day and adds bulk processing of the media library.
- Open source: the WordPress plugin's source is on GitHub (${GITHUB_URL}), licensed GPLv2 or later.
- Made by Christopher State (https://cstate.se). Contact: support@cstate.se

${h.wordpress.title}:

${enCopy.wpFeatures.map((f) => `- ${f}`).join('\n')}

${h.chrome.title}:

${enCopy.extFeatures.map((f) => `- ${f}`).join('\n')}

Frequently asked questions:

${enCopy.faq.map((i) => `**${i.q}**\n\n${i.a}`).join('\n\n')}

## Install

- [WordPress plugin](${WORDPRESS_URL}): ${h.wordpress.title}
- [Chrome extension](${CHROME_URL}): ${h.chrome.title}
- [Firefox add-on](${FIREFOX_URL}): ${h.chrome.title}
- [Source code (GitHub)](${GITHUB_URL}): the WordPress plugin is open source

## Guides

${GUIDES.map((g) => `- [${g.title}](${guideUrl(g.slug)}): ${inlineText(g.summary)}`).join('\n')}

## Pages

- [Home (English)](${homeUrl('en')})
- [Alt text guides](${GUIDES_URL})${GUIDE_LOCALES.length > 1 ? `, also in ${GUIDE_LOCALES.length - 1} other languages at /<language>/guides/` : ''}
${CATEGORIES.map((c) => `- [${c.title}](${categoryUrl(c)}): ${c.description}`).join('\n')}
- [Terms of use](${SITE}/en/terms/)
- [Privacy policy](${SITE}/en/privacy/)

## Languages

${LANGUAGES.map((l) => `- [${l.name}](${homeUrl(l.code)})`).join('\n')}

## Optional

- [Full text of every guide](${SITE}/llms-full.txt)
`;
fs.writeFileSync(path.join(BUILD, 'llms.txt'), llms);

// --- llms-full.txt — llms.txt followed by the full text of every guide ---
fs.writeFileSync(
  path.join(BUILD, 'llms-full.txt'),
  `${llms.trim()}\n\n${GUIDES.map((g) => `---\n\nSource: ${guideUrl(g.slug)}\n\n${guideMarkdown(g)}`).join('\n\n')}\n`
);

console.log(
  `prerender: ${LOCALES.length} locales, ${GUIDES.length} guides in ${GUIDE_LOCALES.length} languages, sitemap.xml (${urls.length} URLs), llms.txt, llms-full.txt` +
    ` · WordPress ${STORE_INFO.wp.softwareVersion || '?'}, extension ${STORE_INFO.ext.softwareVersion || '?'}`
);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
