#!/usr/bin/env node
// Translates the alt text guides into every language the site has, with Claude.
//
//   node scripts/translate-guides.mjs                 # every locale, only what changed
//   node scripts/translate-guides.mjs --locales sv,de # some locales
//   node scripts/translate-guides.mjs --dry-run       # show the plan, call nothing
//   node scripts/translate-guides.mjs --force         # translate everything again
//
// Without API access (translating in Claude Code instead):
//   node scripts/translate-guides.mjs --export DIR    # writes DIR/en/<key>.json, the English to translate
//   node scripts/translate-guides.mjs --import DIR    # reads DIR/<locale>/<key>.json, checks and saves
//
// Options: --concurrency 4, --model claude-opus-5-5.
// Credentials: `ant auth login`, or ANTHROPIC_API_KEY in the environment.
//
// Writes, per locale:
//   src/content/guides/<locale>.json      guides and topics, in the English structure
//   public/locales/<locale>/translation.json   the "guides" UI strings and topic names
//   src/content/guides/locales.json       the locales whose translation is complete
//
// Each translated piece stores a hash of the English it came from, so a rerun
// only translates guides that changed in src/content/guides.json since.

import Anthropic from '@anthropic-ai/sdk';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const write = (p, data) => {
  mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
  writeFileSync(path.join(root, p), JSON.stringify(data, null, 2) + '\n');
};

const LANGUAGES = {
  ar: 'Arabic', bn: 'Bengali', cs: 'Czech', da: 'Danish', de: 'German', el: 'Greek',
  es: 'Spanish', fi: 'Finnish', fr: 'French', he: 'Hebrew', hi: 'Hindi', hu: 'Hungarian',
  id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', nl: 'Dutch',
  no: 'Norwegian (Bokmål)', pl: 'Polish', pt: 'Portuguese', ro: 'Romanian', ru: 'Russian',
  sv: 'Swedish', ta: 'Tamil', th: 'Thai', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu',
  vi: 'Vietnamese', zh: 'Simplified Chinese',
};

// ---- options ----------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const MODEL = option('model', 'claude-opus-5-5');
const CONCURRENCY = Math.max(1, Number(option('concurrency', 4)));
const DRY_RUN = flag('dry-run');
const EXPORT_DIR = option('export');
const IMPORT_DIR = option('import');
const FORCE = flag('force');
const siteLocales = Object.keys(LANGUAGES).filter((l) => existsSync(path.join(root, `public/locales/${l}`)));
const LOCALES = option('locales', siteLocales.join(',')).split(',').map((l) => l.trim()).filter(Boolean);
for (const l of LOCALES) if (!LANGUAGES[l]) throw new Error(`Unknown locale "${l}"`);

// ---- source -----------------------------------------------------------------

const guides = read('src/content/guides.json');
const categories = read('src/content/guide-categories.json');
const enUi = read('public/locales/en/translation.json').guides;
if (!enUi) throw new Error('public/locales/en/translation.json has no "guides" section');

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

// What the translator sees: only the fields people read. Slugs, dates,
// categories and image files stay as they are and are copied back afterwards.
const guideSource = (g) => ({
  title: g.title,
  description: g.description,
  summary: g.summary,
  sections: g.sections.map((s) => ({
    heading: s.heading,
    blocks: s.blocks.map((b) => ('figure' in b ? { figure: { alt: b.figure.alt, caption: b.figure.caption } } : b)),
  })),
  faq: g.faq,
});

const sharedSource = () => ({
  ui: enUi,
  topics: categories.map((c) => ({ title: c.title, description: c.description, intro: c.intro })),
});

// ---- checks -----------------------------------------------------------------

// A reply that doesn't match the source: worth one more try
class BadReply extends Error {}

// Same keys, same array lengths and the same kind of value everywhere
const sameShape = (a, b, at = '$') => {
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) throw new BadReply(`${at}: expected ${a.length} items`);
    a.forEach((x, i) => sameShape(x, b[i], `${at}[${i}]`));
  } else if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new BadReply(`${at}: expected an object`);
    const ka = Object.keys(a).sort().join();
    const kb = Object.keys(b).sort().join();
    if (ka !== kb) throw new BadReply(`${at}: expected keys ${ka}, got ${kb}`);
    for (const k of Object.keys(a)) sameShape(a[k], b[k], `${at}.${k}`);
  } else if (typeof a !== typeof b) {
    throw new BadReply(`${at}: expected a ${typeof a}`);
  } else if (typeof a === 'string' && a.trim() && !b.trim()) {
    throw new BadReply(`${at}: empty translation`);
  }
};

// Markup that has to survive translation untouched
const strings = (value) =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
const markers = (value) => {
  const text = strings(value).join('\n');
  return {
    links: [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).sort(),
    placeholders: [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort(),
    bold: (text.match(/\*\*/g) ?? []).length,
    code: (text.match(/`/g) ?? []).length,
  };
};

const check = (source, result) => {
  sameShape(source, result);
  const a = markers(source);
  const b = markers(result);
  for (const key of Object.keys(a)) {
    if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) {
      throw new BadReply(`${key} changed: ${JSON.stringify(a[key])} → ${JSON.stringify(b[key])}`);
    }
  }
};

// ---- Claude -----------------------------------------------------------------

const SYSTEM = `You translate the alt text guides on altvision.se, a site about writing image descriptions (alt text) for accessibility, from English into other languages. Readers are web editors, WordPress site owners and developers.

You receive a JSON document and a target language. Reply with the same JSON document translated: every key, array and nesting level exactly as in the source, only the string values translated. Reply with the JSON alone, with no code fence and no comment.

How to translate:
- Write natural, plain prose a native speaker would publish, not a word-for-word rendering. Keep the meaning, the advice and the tone: direct, practical and friendly.
- Use the terms professionals in that language use for accessibility work. Where the English term is what people use (alt text, alt attribute, WCAG, WordPress, Media Library, WooCommerce, Shopify, screen reader names), keep it, and add the local word in parentheses once if that helps. Keep product, standard and law names (WCAG 2.2, EN 301 549, European Accessibility Act, ADA, AltVision) as they are, and use the official local name of a law or standard where one exists.
- Keep the inline markup exactly: **bold**, \`code\` and [link text](url). Translate the link text and the words inside **bold**, but never change a URL. Keep text inside \`code\` unchanged, unless it is an alt text example in prose, which you translate.
- In "code" blocks, keep all HTML, attribute names and syntax exactly; translate only human-readable text inside the quotes of alt attributes and in comments.
- "examples" show a weak and a better alt text for an image. Translate them as alt text a careful writer in that language would write for the same image.
- Keep {{placeholders}} such as {{count}}, {{query}}, {{category}} and {{description}} exactly, and keep curly quotes or use the target language's own quotation marks.
- In strings with {{count}}, write wording that reads correctly for any number, as the English "Guides: {{count}}" does.
- Translate figure "alt" and "caption" text, keeping them as descriptive as the English.
- Leave numbers, dates, thresholds and quoted legal wording as precise as the English; don't add or drop facts.`;

let client;
const translate = async (source, language) => {
  client ??= new Anthropic({ maxRetries: 4 });
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium' },
    // If a request is declined, the API reruns it on a recommended fallback model
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages: [
      {
        role: 'user',
        content: [
          // The English is the same for every language, so it stays cached across them
          { type: 'text', text: JSON.stringify(source, null, 1), cache_control: { type: 'ephemeral', ttl: '1h' } },
          { type: 'text', text: `Translate this JSON into ${language}.` },
        ],
      },
    ],
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === 'refusal') throw new BadReply(`declined (${message.stop_details?.category ?? 'no category'})`);
  if (message.stop_reason === 'max_tokens') throw new Error('reply cut off at max_tokens');
  const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    return { result: JSON.parse(json), usage: message.usage };
  } catch {
    throw new BadReply('reply is not valid JSON');
  }
};

// Translate and check, trying again once when the reply doesn't match the source
const translateChecked = async (source, language, label) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const { result, usage } = await translate(source, language);
      check(source, result);
      return { result, usage };
    } catch (error) {
      if (!(error instanceof BadReply) || attempt >= 2) throw error;
      console.warn(`  ${label}: ${error.message}; trying again`);
    }
  }
};

// ---- merge back -------------------------------------------------------------

const mergeGuide = (g, t) => ({
  ...g,
  title: t.title,
  description: t.description,
  summary: t.summary,
  sections: g.sections.map((s, i) => ({
    heading: t.sections[i].heading,
    blocks: s.blocks.map((b, j) => {
      const tb = t.sections[i].blocks[j];
      return 'figure' in b ? { figure: { ...b.figure, alt: tb.figure.alt, caption: tb.figure.caption } } : tb;
    }),
  })),
  faq: t.faq,
});

// ---- run --------------------------------------------------------------------

const outPath = (locale) => `src/content/guides/${locale}.json`;
const loadLocale = (locale) =>
  existsSync(path.join(root, outPath(locale))) ? read(outPath(locale)) : { source: {}, categories: [], guides: [] };

const jobs = [];
for (const locale of LOCALES) {
  const current = loadLocale(locale);
  const shared = sharedSource();
  if (FORCE || current.source?.shared !== hash(shared)) jobs.push({ locale, kind: 'shared', key: 'shared', source: shared });
  for (const g of guides) {
    const source = guideSource(g);
    const done = current.guides.some((x) => x.slug === g.slug);
    if (FORCE || !done || current.source?.[g.slug] !== hash(source)) jobs.push({ locale, kind: 'guide', key: g.slug, source, guide: g });
  }
}

const sourceTokens = (value) => Math.round(JSON.stringify(value).length / 4);
console.log(`${jobs.length} translations to make across ${new Set(jobs.map((j) => j.locale)).size} locales with ${MODEL}`);
if (EXPORT_DIR) {
  const dir = path.resolve(EXPORT_DIR, 'en');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'shared.json'), JSON.stringify(sharedSource(), null, 2) + '\n');
  for (const g of guides) writeFileSync(path.join(dir, `${g.slug}.json`), JSON.stringify(guideSource(g), null, 2) + '\n');
  console.log(`Wrote ${guides.length + 1} files to ${dir}`);
  process.exit(0);
}
if (DRY_RUN) {
  const input = jobs.reduce((n, j) => n + sourceTokens(j.source), 0);
  console.log(`About ${Math.round(input / 1000)}k tokens of English in, about ${Math.round((input * 1.6) / 1000)}k tokens of translation out (rough)`);
  for (const j of jobs) console.log(`  ${j.locale}  ${j.key}`);
  process.exit(0);
}

// Writes go through one queue, so parallel jobs never overwrite each other
let writing = Promise.resolve();
const save = (locale, update) => {
  writing = writing.then(() => {
    const data = loadLocale(locale);
    data.source ??= {};
    update(data);
    // Keep the English order, and drop guides that no longer exist
    data.guides = guides.map((g) => data.guides.find((x) => x.slug === g.slug)).filter(Boolean);
    write(outPath(locale), data);
  });
  return writing;
};

const saveUi = (locale, t) => {
  const file = `public/locales/${locale}/translation.json`;
  const data = read(file);
  data.guides = {
    ...t.ui,
    topics: Object.fromEntries(categories.map((c, i) => [c.id, { title: t.topics[i].title, description: t.topics[i].description }])),
  };
  write(file, data);
};

const totals = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
const failures = [];
let finished = 0;
let stopping = false;

// A translation made elsewhere, checked the same way as one from the API
const importTranslation = (job) => {
  const file = path.resolve(IMPORT_DIR, job.locale, `${job.key}.json`);
  if (!existsSync(file)) throw new BadReply(`not translated yet (${file})`);
  let result;
  try {
    result = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new BadReply(`${file} is not valid JSON`);
  }
  check(job.source, result);
  return { result, usage: {} };
};

const queue = [...jobs];
const run = async (job) => {
  const language = LANGUAGES[job.locale];
  const label = `${job.locale} ${job.key}`;
  try {
    const { result, usage } = IMPORT_DIR
      ? importTranslation(job)
      : await translateChecked(job.source, language, label);
    totals.input += usage.input_tokens ?? 0;
    totals.cacheRead += usage.cache_read_input_tokens ?? 0;
    totals.cacheWrite += usage.cache_creation_input_tokens ?? 0;
    totals.output += usage.output_tokens ?? 0;
    await save(job.locale, (data) => {
      data.source[job.key] = hash(job.source);
      if (job.kind === 'shared') {
        data.categories = categories.map((c, i) => ({ ...c, ...result.topics[i] }));
        saveUi(job.locale, result);
      } else {
        data.guides = [...data.guides.filter((x) => x.slug !== job.key), mergeGuide(job.guide, result)];
      }
    });
    console.log(`  [${++finished}/${jobs.length}] ${label}`);
  } catch (error) {
    failures.push(label);
    console.error(`  [${++finished}/${jobs.length}] ${label} failed: ${error.message}`);
    // Missing credentials, a bad key or no credit fail every request the same
    // way: stop instead of repeating the error for each guide
    const setupError =
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError ||
      (!(error instanceof BadReply) && !(error instanceof Anthropic.APIError));
    if (setupError && !stopping) {
      stopping = true;
      queue.length = 0;
      console.error('Stopping: fix the error above and run again. Translations already saved are kept.');
    }
  }
};

await Promise.all(
  Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    while (queue.length) await run(queue.shift());
  }),
);
await writing;

// A locale goes live once it has every guide, every topic and the UI strings
const complete = siteLocales.filter((locale) => {
  const data = loadLocale(locale);
  return (
    data.source?.shared &&
    data.categories.length === categories.length &&
    guides.every((g) => data.guides.some((x) => x.slug === g.slug))
  );
});
write('src/content/guides/locales.json', complete);

console.log(
  `Done. Tokens: ${totals.input} input, ${totals.cacheRead} cache read, ${totals.cacheWrite} cache write, ${totals.output} output.`,
);
console.log(`Complete locales (${complete.length}): ${complete.join(', ') || 'none'}`);
if (failures.length) {
  console.error(`${failures.length} failed, run again to retry: ${failures.join(', ')}`);
  process.exitCode = 1;
}
