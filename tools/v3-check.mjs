#!/usr/bin/env node
// v3-check.mjs - the acceptance checks of V3, High Grade as a storefront site (store bar, shop-first home page, Visit us).
//   node tools/v3-check.mjs [--dir dist] [--only unit,setup,chrome,home,contact,browser] [--base http://127.0.0.1:<port>]
// unit imports src/theme/store.mjs; setup, chrome, home and contact read the built files under --dir; browser drives
// headless Chrome (tools/cdp.mjs, Node 22+) against --base, a server of the same build (add the path prefix for a
// preview copy). Without --only: unit and every static group, plus browser when --base is given. Expected values come
// from src/content/*.json and the V3 design, never from the templates' own output. One line per check; exit 1 when a
// check fails, 2 on bad usage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (n, d = '') => { const i = argv.indexOf('--' + n); return i === -1 ? d : String(argv[i + 1] || ''); };
const DIR = path.resolve(ROOT, arg('dir', 'dist'));
const BASE = arg('base').replace(/\/$/, '');
const GROUPS = ['unit', 'setup', 'chrome', 'home', 'contact', 'browser'];
const ONLY = arg('only') ? arg('only').split(',').map((g) => g.trim()) : GROUPS.filter((g) => g !== 'browser' || BASE);
const usage = (why) => { console.error(why + '\nusage: node tools/v3-check.mjs [--dir dist] [--only ' + GROUPS.join(',') + '] [--base http://127.0.0.1:<port>]'); process.exit(2); };
if (ONLY.some((g) => !GROUPS.includes(g))) usage('unknown group in --only: ' + ONLY.join(','));
if (ONLY.includes('browser') && !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) usage('the browser group needs --base http://127.0.0.1:<port>');
const STATIC = ONLY.some((g) => ['setup', 'chrome', 'home', 'contact'].includes(g));
if (STATIC && !fs.existsSync(path.join(DIR, 'index.html'))) usage('no build in ' + DIR + ' (run node src/build.mjs first)');

const content = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content', f), 'utf8'));
const site = content('site.json');
const ia = content('ia.json');
const menu = content('menu.json');
const ORIGIN = 'https://sgen-sites.github.io/highgrade-redesign-blaze-v3';
const TZ = 'America/Los_Angeles';
const TBC = 'To be confirmed'; // V3's address and phone placeholder until 2026-12-09: no page may show it any more
// the Google Business Profile's name, address and phone (CLIENT, 2026-12-09), written here as the client gave them
const GBP_NAME = 'High Grade Weed Dispensary Brentwood';
const ADDRESS = '12071 Wilshire Blvd, Los Angeles, CA 90025';
const PHONE = '(310) 866-3641';
const TEL = 'tel:+13108663641';

const HOURS = 'Pick-up 8 AM - 10 PM';
const NOTE = "Placeholder image, to be replaced with the store's own photo";
// CLIENT, 2026-12-09: the Rewards pair (h-rewards) left the home page; its two offers are deals, on /deals/
const HOME_ORDER = ['h-hero', 'h-cats', 'h-deals', 'h-menu', 'h-brands', 'h-visit', 'h-guides'];
const NAV = ['Shop', 'Deals', 'Rewards', 'Events', 'Learn', 'Visit us'];
const FOOTER = ['Shop', 'About', 'Help', 'Store'];
const CATS = site.categories.map((c) => c.slug);

// ---------- reporting ----------
let done = 0, failed = 0;
const J = (v) => JSON.stringify(v);
function check(name, got, want) {
  done++;
  const good = J(got) === J(want);
  if (!good) failed++;
  console.log((good ? 'ok    ' : 'FAIL  ') + name + (good ? '' : `\n        got  ${J(got)}\n        want ${J(want)}`));
}
function broke(name, e) { done++; failed++; console.log('FAIL  ' + name + ': ' + String((e && e.message) || e).split('\n')[0]); }
async function group(name, fn) {
  if (!ONLY.includes(name)) return;
  console.log('-- ' + name);
  try { await fn(); } catch (e) { broke(name + ' (stopped)', e); }
}

// ---------- reading HTML: start tags, attributes, whole elements, text ----------
const TAG = /<([a-zA-Z][a-zA-Z0-9-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/g;
const tagsOf = (s) => [...s.matchAll(TAG)].map((m) => ({ name: m[1].toLowerCase(), tag: m[0], i: m.index }));
// the value of attribute a ('' when present without a value), or null when absent. Attributes are read one after the
// other, so words inside another attribute's value ("photo ID" in a description) are never taken for attributes.
const ATTR = /\s([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
function attrOf(tag, a) {
  for (const m of tag.replace(/^<[^\s>/]+/, '').matchAll(ATTR)) if (m[1].toLowerCase() === a) return m[2] ?? m[3] ?? m[4] ?? '';
  return null;
}
const classes = (t) => (attrOf(t.tag, 'class') || '').split(/\s+/).filter(Boolean);
const withClass = (s, c, name) => tagsOf(s).filter((t) => classes(t).includes(c) && (!name || t.name === name));
const withAttr = (s, a, v) => tagsOf(s).filter((t) => { const x = attrOf(t.tag, a); return v === undefined ? x !== null : x === v; });
// the whole element whose start tag is t (nested elements of the same name are counted)
function outer(s, t) {
  const re = new RegExp(`<${t.name}\\b|</${t.name}\\s*>`, 'gi');
  re.lastIndex = t.i;
  for (let depth = 0, m; (m = re.exec(s));) {
    if (m[0][1] === '/') { if (--depth === 0) return s.slice(t.i, m.index + m[0].length); } else depth++;
  }
  return s.slice(t.i);
}
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const textOf = (h) => decode(h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const count = (s, x) => s.split(x).length - 1;
const ids = (h) => tagsOf(h).map((t) => attrOf(t.tag, 'id')).filter((x) => x !== null);
const hrefs = (h) => tagsOf(h).filter((t) => t.name === 'a').map((t) => attrOf(t.tag, 'href'));
const links = (h) => tagsOf(h).filter((t) => t.name === 'a').map((t) => [attrOf(t.tag, 'href'), textOf(outer(h, t))]);
const first = (h, name) => { const t = tagsOf(h).find((x) => x.name === name); return t ? outer(h, t) : ''; };

// ---------- the build ----------
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const PAGES = STATIC ? walk(DIR).filter((f) => f.endsWith('.html')).map((f) => {
  const rel = path.relative(DIR, f).split(path.sep).join('/');
  return { url: '/' + rel.replace(/(^|\/)index\.html$/, '$1'), file: f };
}).sort((a, b) => (a.url < b.url ? -1 : 1)) : [];
const page = (url) => { const p = PAGES.find((x) => x.url === url); if (!p) throw new Error('no built page ' + url); return fs.readFileSync(p.file, 'utf8'); };
// the pages where fn(url, html) is false (first 6), so a failure names them
const failing = (fn) => PAGES.filter((p) => !fn(p.url, fs.readFileSync(p.file, 'utf8'))).map((p) => p.url).slice(0, 6);
const mod = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
async function makeCtx() {
  const { loadAll } = await mod('src/lib/data.mjs');
  return { ...loadAll(), cssFiles: [], jsFiles: [], out: null, pages: new Map() };
}

// ---------- unit: src/theme/store.mjs ----------
await group('unit', async () => {
  const ctx = await makeCtx();
  const { scanGenerated } = await mod('src/lib/images.mjs');
  fs.mkdirSync(path.join(ROOT, 'assets/generated'), { recursive: true }); // as the build does: registers the photos' variants
  scanGenerated();
  const S = await mod('src/theme/store.mjs');
  const withPickup = (o) => ({ ...ctx, site: { ...ctx.site, hours: { ...ctx.site.hours, pickup: { ...ctx.site.hours.pickup, ...o } } } });
  const throws = (f) => { try { f(); return false; } catch { return true; } };
  const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, o[k] ?? null]));

  check('pickup-parse: the real hours', pick(S.pickup(ctx), ['label', 'value', 'from', 'to', 'open', 'close', 'tz']),
    { label: 'Pick-up', value: '8 AM - 10 PM', from: '8 AM', to: '10 PM', open: 480, close: 1320, tz: TZ });
  check('pickup-parse: noon and midnight', [S.pickup(withPickup({ value: '12 PM - 11 PM' })).open, S.pickup(withPickup({ value: '12 PM - 11 PM' })).close, S.pickup(withPickup({ value: '12 AM - 11 AM' })).open], [720, 1380, 0]);
  check('pickup-parse: refuses "9 to 5", an overnight span and a missing time zone',
    [throws(() => S.pickup(withPickup({ value: '9 to 5' }))), throws(() => S.pickup(withPickup({ value: '10 PM - 8 AM' }))), throws(() => S.pickup(withPickup({ timeZone: undefined })))], [true, true, true]);

  const st = S.statusHtml(ctx);
  const s0 = tagsOf(st)[0];
  check('status-markup: attributes', {
    name: s0.name, cls: classes(s0).includes('store-status'), status: attrOf(s0.tag, 'data-store-status'), openAt: attrOf(s0.tag, 'data-open-at'),
    closeAt: attrOf(s0.tag, 'data-close-at'), tz: attrOf(s0.tag, 'data-tz'), tOpen: decode(attrOf(s0.tag, 'data-t-open') || ''),
    tClosed: decode(attrOf(s0.tag, 'data-t-closed') || ''), panelOpen: attrOf(s0.tag, 'data-open'), panelClose: attrOf(s0.tag, 'data-close'),
  }, { name: 'p', cls: true, status: '', openAt: '480', closeAt: '1320', tz: TZ, tOpen: 'Open for pick-up until 10 PM', tClosed: 'Closed now · pick-up from 8 AM', panelOpen: null, panelClose: null });
  const st1 = withAttr(st, 'data-store-status-t')[0];
  check('status-markup: the words without scripts', st1 ? textOf(outer(st, st1)) : null, HOURS);
  const sp = tagsOf(S.statusHtml(ctx, { tag: 'span', cls: 'x-y' }))[0];
  check('status-markup: tag and class options', [sp.name, classes(sp)], ['span', ['store-status', 'x-y']]);

  const f = S.factsHtml(ctx);
  const f0 = tagsOf(f)[0];
  // the profile's address and phone (a tap-to-call link) in the facts list; the placeholder is gone (CLIENT, 2026-12-09)
  check('facts-profile', { dl: f0.name === 'dl' && classes(f0).includes('store-facts'), labels: ['Pick-up hours', 'Address', 'Phone'].every((x) => textOf(f).includes(x)), tbc: count(textOf(f), TBC), address: textOf(f).includes(ADDRESS), phone: textOf(f).includes(PHONE), tel: hrefs(f).filter((x) => x === TEL).length, hours: textOf(f).includes('8 AM - 10 PM'), mockup: /3200|Susan|Santa Ana|modesto/i.test(f) },
    { dl: true, labels: true, tbc: 0, address: true, phone: true, tel: 1, hours: true, mockup: false });

  const o = S.stepsHtml(ctx);
  const o0 = tagsOf(o)[0];
  const photoId = [...site.caLaw.facts, ...site.caLaw.mmic].find((x) => /\bphoto ID\b/i.test(x.text)) || { text: '(no caLaw fact names a photo ID)' };
  check('steps', { ol: o0.name === 'ol' && classes(o0).includes('store-steps'), items: tagsOf(o).filter((t) => t.name === 'li').length, words: ['Order ahead', 'Pick up in store', 'Bring a valid photo ID', photoId.text].every((x) => textOf(o).includes(x)) },
    { ol: true, items: 3, words: true });
  // the facts that keep the store parts honest stop the build when they go missing, as the hours do; the photo ID step
  // finds its law by its words, so a reordered list cannot make it quote another law
  const withSite = (o2) => ({ ...ctx, site: { ...ctx.site, ...o2 } });
  check('store-facts-required: no address, phone, storefront note or alt renders; the photo ID law is found by its words', {
    address: throws(() => S.factsHtml(withSite({ contact: { ...ctx.site.contact, address: { ...ctx.site.contact.address, line: '' } } }))),
    phone: throws(() => S.factsHtml(withSite({ contact: { ...ctx.site.contact, phone: null } }))),
    tel: throws(() => S.factsHtml(withSite({ contact: { ...ctx.site.contact, phone: { ...ctx.site.contact.phone, tel: ' ' } } }))),
    note: throws(() => S.photoHtml(withSite({ storefront: { ...ctx.site.storefront, note: undefined } }))),
    alt: throws(() => S.photoHtml(withSite({ storefront: { ...ctx.site.storefront, alt: ' ' } }))),
    reordered: textOf(S.stepsHtml(withSite({ caLaw: { ...ctx.site.caLaw, facts: [...ctx.site.caLaw.facts].reverse() } }))).includes(photoId.text),
    gone: throws(() => S.stepsHtml(withSite({ caLaw: { ...ctx.site.caLaw, facts: ctx.site.caLaw.facts.filter((x) => x.text !== photoId.text), mmic: ctx.site.caLaw.mmic.filter((x) => x.text !== photoId.text) } }))),
  }, { address: true, phone: true, tel: true, note: true, alt: true, reordered: true, gone: true });
  // the home hero's backdrop is the storefront placeholder graded to night: without that picture or the note it carries,
  // there is no home page (the build stops)
  const H = await mod('src/theme/home.mjs');
  const rejects = async (f) => { try { await f(); return false; } catch { return true; } };
  check('hero-backdrop-required: no night picture or no note, no home page', {
    night: await rejects(() => H.render(withSite({ storefront: { ...ctx.site.storefront, night: undefined } }))),
    note: await rejects(() => H.render(withSite({ storefront: { ...ctx.site.storefront, note: ' ' } }))),
  }, { night: true, note: true });

  const ph = S.photoHtml(ctx, { sizes: '(min-width: 900px) 40vw, 100vw' });
  const im = tagsOf(ph).find((t) => t.name === 'img');
  const note = withClass(ph, 'store-photo__note');
  check('photo-note', {
    figure: tagsOf(ph)[0].name === 'figure' && classes(tagsOf(ph)[0]).includes('store-photo'),
    variant: !!im && /\/assets\/img\/p-storefront-placeholder-\d+\.webp/.test(attrOf(im.tag, 'src') || ''),
    alt: !!im && /placeholder/i.test(attrOf(im.tag, 'alt') || ''),
    note: note.length === 1 && note[0].name === 'figcaption' && textOf(outer(ph, note[0])) === NOTE,
  }, { figure: true, variant: true, alt: true, note: true });

  const ctas = [['/contact/', 'Visit us', 'btn--sun'], ['/shop/', 'Order now', 'btn--glass']];
  const a = S.cardHtml(ctx, { id: 'v3a-h', kick: 'Visit us', title: 'Pick up at <span class="accent">High Grade</span>', ctas });
  const b = S.cardHtml(ctx, { id: 'v3b-h', h: 'h3', kick: 'Store', title: 'Store', steps: false });
  const head = (h, n, id) => tagsOf(h).some((t) => t.name === n && attrOf(t.tag, 'id') === id);
  check('card-ids: only the heading carries an id', [ids(a), ids(b)], [['v3a-h'], ['v3b-h']]);
  check('card-parts', {
    h2: head(a, 'h2', 'v3a-h'), h3: head(b, 'h3', 'v3b-h'), title: textOf(a).includes('Pick up at High Grade'), photoFirst: a.indexOf('store-photo') > -1 && a.indexOf('store-photo') < a.indexOf('id="v3a-h"'),
    photo: withClass(a, 'store-photo').length, status: withAttr(a, 'data-store-status').length, facts: withClass(a, 'store-facts').length,
    // a card without ctas links only the phone (its facts' tap-to-call link, since 2026-12-09)
    steps: [withClass(a, 'store-steps').length, withClass(b, 'store-steps').length], ctas: links(a).filter(([h]) => h === '/contact/' || h === '/shop/'), onlyTel: hrefs(b),
  }, { h2: true, h3: true, title: true, photoFirst: true, photo: 1, status: 1, facts: 1, steps: [1, 0], ctas: [['/contact/', 'Visit us'], ['/shop/', 'Order now']], onlyTel: [TEL] });

  const d = S.panelHtml(ctx);
  const d0 = tagsOf(d)[0];
  const dh = withAttr(d, 'id', 'm-store-h')[0];
  check('panel-markup', {
    dialog: d0.name, id: attrOf(d0.tag, 'id'), cls: ['m-panel', 'm-panel--mid', 'store-panel'].every((c) => classes(d0).includes(c)), labelled: attrOf(d0.tag, 'aria-labelledby'),
    heading: dh ? [dh.name, textOf(outer(d, dh))] : null, close: tagsOf(d).some((t) => t.name === 'button' && attrOf(t.tag, 'data-close') !== null), place: /data-place|data-mode/.test(d),
    photo: withClass(d, 'store-photo').length, status: withAttr(d, 'data-store-status').length, facts: withClass(d, 'store-facts').length,
    links: ['/contact/', ia.cta.href].map((h) => hrefs(d).includes(h)), uniqueIds: new Set(ids(d)).size === ids(d).length,
  }, { dialog: 'dialog', id: 'm-store', cls: true, labelled: 'm-store-h', heading: ['h2', 'Pick up at High Grade'], close: true, place: false, photo: 1, status: 1, facts: 1, links: [true, true], uniqueIds: true });
});

// ---------- setup: V3's own address, cart and settings ----------
await group('setup', async () => {
  const sf = site.storefront || {};
  check('storefront-registered', {
    origin: site.origin, tz: site.hours.pickup.timeZone ?? null, pending: site.contact.pending ?? null, photo: !!sf.photo && fs.existsSync(path.join(ROOT, 'assets/photos', sf.photo)),
    nap: [site.gbp && site.gbp.name, site.contact.address.line, site.contact.phone && site.contact.phone.display, site.contact.phone && 'tel:' + site.contact.phone.tel],
    status: sf.status ?? null, alt: /placeholder/i.test(sf.alt || ''), note: sf.note ?? null, source: !!sf.source,
  }, { origin: ORIGIN, tz: TZ, pending: null, photo: true, nap: [GBP_NAME, ADDRESS, PHONE, TEL], status: 'placeholder', alt: true, note: NOTE, source: true });
  // the home hero's night version of it: on disk, with its source, and the script that grades it (no AI) kept with it
  check('storefront-night', {
    night: !!sf.night && fs.existsSync(path.join(ROOT, 'assets/photos', sf.night)), source: !!sf.nightSource, tool: fs.existsSync(path.join(ROOT, 'tools/night-storefront.py')),
  }, { night: true, source: true, tool: true });
  const js = (f) => fs.readFileSync(path.join(DIR, 'assets/js', f), 'utf8');
  check('cart-key', [js('menu.js').includes("'highgrade-blaze-v3-cart'"), js('menu.js').includes("'highgrade-blaze-cart'")], [true, false]);
  const canon = PAGES.map((p) => { const h = fs.readFileSync(p.file, 'utf8'); const t = tagsOf(h).find((x) => x.name === 'link' && attrOf(x.tag, 'rel') === 'canonical'); return [p.url, t ? attrOf(t.tag, 'href') : null]; }).filter(([, c]) => c);
  check('canonical-v3', { pages: canon.length >= PAGES.length - 1, other: canon.filter(([, c]) => !c.startsWith(ORIGIN + '/')).map(([u]) => u).slice(0, 6) }, { pages: true, other: [] });
  const JSLIT = /(['"`])(\/[A-Za-z0-9_\-./?=&%#]*)\1/g; // as tools/make-pages-preview.mjs reads them
  check('js-no-root-literals', fs.readdirSync(path.join(DIR, 'assets/js')).filter((f) => f.endsWith('.js')).flatMap((f) => [...js(f).matchAll(JSLIT)].map((m) => m[2]).filter((u) => !u.startsWith('//')).map((u) => f + ' ' + u)), []);
  check('no-mockup-address', failing((u, h) => !/3200 S\.? Susan|Santa Ana|modesto/i.test(h)), []);
  check('store-css', failing((u, h) => tagsOf(h).some((t) => t.name === 'link' && attrOf(t.tag, 'href') === '/assets/css/store.css')), []);

  // Every address spot shows the address itself (the profile's, since 2026-12-09), so no page may say the address "is on"
  // a page, in its words or in its JSON-LD (search engines quote that). The control proves the pattern catches the
  // sentence the FAQ once had, in either place, and lets today's wording through.
  const CLAIM = /\baddress(?:es)?\b[^.!?]{0,40}?\b(?:is|are)\s+(?:[a-z]+\s+){0,2}?on\b[^.!?]{0,40}?\bpage\b/i;
  const ldStrings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(ldStrings) : []);
  const claims = (h) => {
    const lds = tagsOf(h).filter((t) => t.name === 'script' && attrOf(t.tag, 'type') === 'application/ld+json').map((t) => outer(h, t).replace(/^<script\b[^>]*>/i, '').replace(/<\/script\s*>$/i, ''));
    const read = (s) => { try { return ldStrings(JSON.parse(s)); } catch { return null; } };
    return [...(CLAIM.test(textOf(h)) ? ['text'] : []), ...(lds.some((s) => read(s) === null) ? ['json-ld unreadable'] : []), ...(lds.some((s) => (read(s) || []).some((x) => CLAIM.test(x))) ? ['json-ld'] : [])];
  };
  const ldOf = (s) => `<script type="application/ld+json">${J({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', acceptedAnswer: { '@type': 'Answer', text: s } }] })}</script>`;
  const OLD_ANSWER = `In store at ${site.name}. The address is on the Visit us page.`;
  const NEW_ANSWER = `In store at ${site.name}. Address: ${ADDRESS}.`;
  check('address-claims: control (the old FAQ answer is caught in the words and in the JSON-LD; today\'s is not)',
    [claims(`<p>${OLD_ANSWER}</p>`), claims(ldOf(OLD_ANSWER)), claims(`<p>${NEW_ANSWER}</p>${ldOf(NEW_ANSWER)}`)], [['text'], ['json-ld'], []]);
  check('address-claims: no page says the address is on a page',
    PAGES.map((p) => [p.url, claims(fs.readFileSync(p.file, 'utf8'))]).filter(([, c]) => c.length).slice(0, 6), []);
  // the FAQ's pick-up answer gives the address itself, in its words and in its JSON-LD
  const faq = fs.readFileSync(path.join(DIR, 'faq/index.html'), 'utf8');
  check('faq-pickup-address', [count(textOf(faq), NEW_ANSWER), faq.includes(J(NEW_ANSWER).slice(1, -1))], [1, true]);

  // Every page that lists the demo menu's cards says once which of it is real (SAMPLE_NOTE, menu.mjs): the home page's
  // tabs, /shop/, the five category pages and /deals/. No other page carries the note, and no other page (bar the product
  // pages) lists the cards. The product pages list related cards under a product that states its own sample status;
  // they are outside this check.
  const { SAMPLE_NOTE } = await mod('src/theme/menu.mjs');
  const LISTS = ['/', '/shop/', ...CATS.map((s) => '/shop/' + s + '/'), '/deals/'];
  const notes = (h) => tagsOf(h).filter((t) => t.name === 'p' && classes(t).includes('s-note') && classes(t).includes('m-note') && textOf(outer(h, t)) === SAMPLE_NOTE).length;
  const isProduct = (u) => /^\/shop\/[^/]+\/[^/]+\/$/.test(u);
  const rest = PAGES.filter((p) => !LISTS.includes(p.url)).map((p) => [p.url, fs.readFileSync(p.file, 'utf8')]);
  check('sample-note: once on the home page, /shop/, the five category pages and /deals/; on no other page', {
    note: /^Sample menu\. /.test(SAMPLE_NOTE || ''),
    once: LISTS.map((u) => [u, notes(page(u))]),
    others: rest.filter(([, h]) => notes(h) > 0 || textOf(h).includes(SAMPLE_NOTE)).map(([u]) => u),
    unlisted: rest.filter(([u, h]) => !isProduct(u) && withClass(h, 'm-card', 'li').length > 0).map(([u]) => u),
  }, { note: true, once: LISTS.map((u) => [u, 1]), others: [], unlisted: [] });
});

// ---------- chrome: store bar, store panel, nav, footer ----------
await group('chrome', async () => {
  check('store-status-every-page', failing((u, h) => {
    const st = withAttr(h, 'data-store-status');
    return st.length > 0 && st.every((t) => attrOf(t.tag, 'data-open-at') === '480' && attrOf(t.tag, 'data-close-at') === '1320' && attrOf(t.tag, 'data-tz') === TZ && textOf(outer(h, t)) === HOURS);
  }), []);
  check('store-panel-once', failing((u, h) => withAttr(h, 'id', 'm-store').length === 1 && withAttr(h, 'id', 'm-store')[0].name === 'dialog'
    && tagsOf(h).some((t) => t.name === 'a' && classes(t).includes('store-bar__chip') && attrOf(t.tag, 'data-open') === 'm-store' && attrOf(t.tag, 'href') === '/contact/')), []);
  const navOf = (h) => {
    const n = withAttr(h, 'id', 'site-nav')[0];
    if (!n) return [];
    const nh = outer(h, n);
    return withClass(nh, 'nav__item', 'li').map((li) => { const x = outer(nh, li); const l = withClass(x, 'nav__link')[0]; return [l ? textOf(outer(x, l)) : null, classes(li).includes('is-current')]; });
  };
  check('nav-order', navOf(page('/')).map(([l]) => l), NAV);
  const prod = PAGES.find((p) => /^\/shop\/flower\/[^/]+\/$/.test(p.url));
  const cur = { '/': [], '/shop/': ['Shop'], '/shop/flower/': ['Shop'], [prod ? prod.url : '/shop/flower/?']: ['Shop'], '/deals/': ['Deals'], '/contact/': ['Visit us'], '/blog/': ['Learn'], '/faq/': ['Learn'] };
  check('nav-current', Object.keys(cur).map((u) => [u, navOf(page(u)).filter(([, c]) => c).map(([l]) => l)]), Object.entries(cur));
  const footOf = (h) => { const t = withClass(h, 'site-footer', 'footer')[0]; return t ? outer(h, t) : ''; };
  const heads = (fh) => withClass(fh, 'footer__h').map((t) => textOf(outer(fh, t)));
  check('footer-columns', failing((u, h) => J(heads(footOf(h))) === J(FOOTER)), []);
  const storeCol = (h) => {
    const fh = footOf(h);
    const col = withClass(fh, 'footer__col').find((t) => { const x = outer(fh, t); const hd = withClass(x, 'footer__h')[0]; return hd && textOf(outer(x, hd)) === 'Store'; });
    return col ? outer(fh, col) : '';
  };
  // the profile's name, address and phone (a tap-to-call link) with the pick-up hours (CLIENT, 2026-12-09)
  check('footer-store', failing((u, h) => { const c = storeCol(h); return count(textOf(c), TBC) === 0 && [GBP_NAME, ADDRESS, PHONE, '8 AM - 10 PM'].every((x) => textOf(c).includes(x)) && hrefs(c).includes(TEL) && hrefs(c).includes('/contact/'); }), []);
  // the footer card is the Rewards sign-up (CLIENT, 2026-12-09: the bottom form is the rewards sign-up). A page whose body
  // carries a sign-up of its own gets the footer without the card, one form a page: /rewards/ is the Rewards sign-up
  // itself (#join), /events/ keeps its Insider band
  const OWN_SIGNUP = { '/rewards/': 'join', '/events/': 'insider-form' };
  check('footer-news', failing((u, h) => (OWN_SIGNUP[u]
    ? withAttr(h, 'id', OWN_SIGNUP[u]).length === 1 && withAttr(h, 'id', 'footer-join-form').length === 0
    : withAttr(footOf(h), 'id', 'footer-join-form').length === 1)), []);
  check('unique-ids', failing((u, h) => { const x = ids(h); return new Set(x).size === x.length; }), []);

  // no <img> without alt: a screen reader reads such an image out by its file name (the 21+ gate's logo had none)
  check('img-alt: every <img> carries alt', failing((u, h) => tagsOf(h).every((t) => t.name !== 'img' || attrOf(t.tag, 'alt') !== null)), []);

  // spec: "Shop (mega: categories with art, ...)". Each category link of the Shop mega shows its category's art, one
  // decorative (alt="") lazy thumbnail; the panel's other links stay text. The same on every page.
  const CAT_HREFS = CATS.map((s) => '/shop/' + s + '/');
  const megaArt = (h) => {
    const t = withAttr(h, 'id', 'mega-shop')[0];
    if (!t) return [];
    const mh = outer(h, t);
    return withClass(mh, 'mega__links', 'ul').flatMap((ul) => {
      const x = outer(mh, ul);
      return tagsOf(x).filter((a) => a.name === 'a').map((a) => [attrOf(a.tag, 'href'), tagsOf(outer(x, a)).filter((i) => i.name === 'img').map((i) => [attrOf(i.tag, 'alt'), attrOf(i.tag, 'loading')])]);
    });
  };
  const homeArt = megaArt(page('/'));
  const byHref = (a, b) => (a[0] < b[0] ? -1 : 1);
  check('mega-shop-art: the five category links carry a decorative lazy image, the other links none, on every page', {
    cats: homeArt.filter(([x]) => CAT_HREFS.includes(x)).sort(byHref),
    others: homeArt.filter(([x, im]) => !CAT_HREFS.includes(x) && im.length).map(([x]) => x),
    pages: failing((u, h) => J(megaArt(h)) === J(homeArt)),
  }, { cats: CAT_HREFS.map((x) => [x, [['', 'lazy']]]).sort(byHref), others: [], pages: [] });
});

// ---------- home ----------
await group('home', async () => {
  const h = page('/');
  const ctx = await makeCtx();
  const { dealHref } = await mod('src/theme/menu.mjs');
  const secs = tagsOf(h).filter((t) => t.name === 'section').map((t) => classes(t).find((c) => HOME_ORDER.includes(c))).filter(Boolean);
  check('home-order', { sections: secs, h1: tagsOf(h).filter((t) => t.name === 'h1').length, rotator: h.includes('data-rotator') }, { sections: HOME_ORDER, h1: 1, rotator: false });
  const sec = (c) => { const t = withClass(h, c, 'section')[0]; return t ? outer(h, t) : ''; };

  const hero = sec('h-hero');
  // the two buttons' links and labels (ia.cta, ia.promo); their equal widths are the browser group's button-groups check
  check('home-hero: the two buttons link with their labels', [ia.cta.href, ia.promo.href].map((x) => links(hero).some(([hr, t]) => hr === x && t === (x === ia.cta.href ? ia.cta.label : ia.promo.cta))), [true, true]);
  // the backdrop: the storefront placeholder graded to night (site.storefront.night), decorative, fetched first, no
  // video; it is still the placeholder, so its note is in the hero, once
  const him = tagsOf(hero).filter((t) => t.name === 'img' && classes(t).includes('h-hero__bg'));
  check('home-hero-backdrop', {
    img: him.length, night: him.every((t) => /\/assets\/img\/p-storefront-night-placeholder-\d+\.webp$/.test(attrOf(t.tag, 'src') || '')),
    alt: him.map((t) => attrOf(t.tag, 'alt')), first: him.every((t) => attrOf(t.tag, 'fetchpriority') === 'high' && attrOf(t.tag, 'loading') === 'eager'),
    video: tagsOf(hero).some((t) => t.name === 'video'), note: withClass(hero, 'h-hero__note').map((t) => textOf(outer(hero, t))),
  }, { img: 1, night: true, alt: [''], first: true, video: false, note: [NOTE] });
  // the hero row: the two products of site.json in order, then the first deal that neither product's sale price shows
  // (menu.json dealRules: ids cover those products, a category covers its products except `except`)
  {
    const feat = withClass(h, 'h-feat', 'section')[0];
    const fx = feat ? outer(h, feat) : '';
    const covers = (r, id) => { const p = menu.products.find((x) => x.id === id); return r.ids ? r.ids.includes(id) : !!p && p.category === r.category && !(r.except || []).includes(id); };
    const deal = site.deals.find((d) => { const r = menu.dealRules.find((x) => x.deal === d.id); return r && !site.products.some((p) => covers(r, p.id)); });
    const dealCards = withClass(fx, 'h-feat__card--deal', 'li');
    const dx = dealCards[0] ? outer(fx, dealCards[0]) : '';
    const prodCards = withClass(fx, 'h-feat__card', 'li').filter((t) => !classes(t).includes('h-feat__card--deal'));
    check('home-feature: the two product cards in order, each with its one add button', prodCards.map((t) => { const id = attrOf(t.tag, 'data-p'); return [id, withAttr(outer(fx, t), 'data-add', id).length === 1]; }),
      site.products.map((p) => [p.id, true]));
    check('home-feature: one deal card, the first deal neither product shows, one link, its words, the kicker', {
      cards: dealCards.length, deal: dealCards.map((t) => attrOf(t.tag, 'data-deal')),
      links: links(dx).map(([hr]) => hr), text: deal ? links(dx).map(([, t]) => t.includes(deal.big) && t.includes(deal.what)) : null,
      kicker: withClass(dx, 'h-feat__k', 'p').map((t) => textOf(outer(dx, t))),
    }, { cards: 1, deal: [deal && deal.id], links: [deal && dealHref(ctx, deal)], text: [true], kicker: ['Deal'] });
    check('home-feature: the hidden heading names the row', withAttr(fx, 'id', 'h-feat-h').map((t) => [t.name, classes(t).includes('sr-only'), textOf(outer(fx, t))]) .concat([[attrOf(feat ? feat.tag : '', 'aria-labelledby')]]),
      [['h2', true, 'Featured products and deals'], ['h-feat-h']]);
    const PAGER_ATTRS = ['aria-roledescription', 'data-banner', 'data-banner-track', 'data-banner-dots', 'data-banner-go', 'data-slide-to'];
    check('home-feature: no pager inside the row', {
      attrs: tagsOf(fx).filter((t) => PAGER_ATTRS.some((a) => attrOf(t.tag, a) !== null)).length,
      classes: tagsOf(fx).filter((t) => ['h-feat__ctrl', 'h-feat__track', 'h-feat__slide'].some((c) => classes(t).includes(c))).length,
    }, { attrs: 0, classes: 0 });
  }

  const tiles = (c, cls) => withClass(sec(c), cls, 'a').map((t) => attrOf(t.tag, 'href'));
  const byLabel = new Map(site.categories.map((c) => [c.label, c]));
  check('home-cats', tiles('h-cats', 'h-cat'), site.menuBar.map((l) => (byLabel.has(l) ? '/shop/' + byLabel.get(l).slug + '/' : '/deals/')));
  check('home-deals', { tiles: tiles('h-deals', 'h-deal'), all: tagsOf(sec('h-deals')).some((t) => t.name === 'a' && attrOf(t.tag, 'href') === ia.promo.href && !classes(t).includes('h-deal')) },
    { tiles: site.deals.map((d) => dealHref(ctx, d)), all: true });
  const brands = ia.nav.flatMap((n) => n.mega || []).find((g) => g.group === 'Brands');
  check('home-brands', tiles('h-brands', 'h-brand'), brands ? brands.links.map(([x]) => x) : ['(no Brands group in ia.json)']);

  const m = sec('h-menu');
  const expected = (slug) => { const all = menu.products.filter((p) => p.category === slug); return [...all.filter((p) => p.featured), ...all.filter((p) => !p.featured)].slice(0, 8).map((p) => p.id); };
  check('home-tabs: the tab list waits for scripts', withAttr(m, 'role', 'tablist').map((t) => attrOf(t.tag, 'hidden') !== null), [true]);
  check('home-tabs: tabs', withAttr(m, 'role', 'tab').map((t) => [t.name, attrOf(t.tag, 'id'), attrOf(t.tag, 'aria-controls'), textOf(outer(m, t))]),
    site.categories.map((c) => ['button', 'h-tab-' + c.slug, 'h-panel-' + c.slug, c.label]));
  const panels = withAttr(m, 'role', 'tabpanel');
  check('home-tabs: panels show without scripts', panels.map((t) => [attrOf(t.tag, 'id'), attrOf(t.tag, 'aria-labelledby'), attrOf(t.tag, 'hidden')]),
    site.categories.map((c) => ['h-panel-' + c.slug, 'h-tab-' + c.slug, null]));
  check('home-tabs: each panel lists its category, featured first, at most 8', panels.map((t) => {
    const x = outer(m, t);
    const slug = (attrOf(t.tag, 'id') || '').replace('h-panel-', '');
    const cards = withClass(x, 'm-card', 'li');
    return [cards.map((c) => attrOf(c.tag, 'data-p')), cards.every((c) => attrOf(c.tag, 'data-cat') === slug), hrefs(x).includes('/shop/' + slug + '/')];
  }), CATS.map((s) => [expected(s), true, true]));
  check('home-menu-link', hrefs(m).includes('/shop/'), true);
  // the sample-menu note: once, inside the menu section, after the last tab panel and in none of them, so it shows
  // under any tab and without scripts (the setup group checks its words)
  const noteT = tagsOf(m).filter((t) => t.name === 'p' && classes(t).includes('m-note'));
  const lastPanel = panels[panels.length - 1];
  check('home-sample-note: under the tab panels, inside the menu section, in no panel', {
    notes: noteT.length,
    after: noteT.length === 1 && !!lastPanel && noteT[0].i >= lastPanel.i + outer(m, lastPanel).length,
    inPanel: panels.some((t) => tagsOf(outer(m, t)).some((x) => classes(x).includes('m-note'))),
  }, { notes: 1, after: true, inPanel: false });

  // spec: "Section heads reveal as in V2", product cards do not, and nothing clickable moves by itself: on the home page
  // only the .h-head blocks (kicker and heading) carry data-reveal, never the .h-top row around them (it holds the
  // "view all" links), a card or any other block
  const hm = first(h, 'main');
  const revealed = withAttr(hm, 'data-reveal');
  const hHeads = withClass(hm, 'h-head');
  check('home-reveal: every section head reveals; no .h-top, card or other block does, nothing clickable', {
    heads: hHeads.length > 0, unrevealed: hHeads.filter((t) => attrOf(t.tag, 'data-reveal') === null).length,
    others: revealed.filter((t) => !classes(t).includes('h-head')).map((t) => t.tag.slice(0, 70)),
    clickable: revealed.filter((t) => tagsOf(outer(hm, t)).some((x) => x.name === 'a' || x.name === 'button')).map((t) => t.tag.slice(0, 70)),
  }, { heads: true, unrevealed: 0, others: [], clickable: [] });

  // CLIENT, 2026-12-09: the Rewards pair is off the home page (both offers are deals, on /deals/), no home link goes to a
  // part of the rewards page, and the page's bottom form, the footer card, is the Rewards sign-up
  const hf = (() => { const t = withClass(h, 'site-footer', 'footer')[0]; return t ? outer(h, t) : ''; })();
  check('home-rewards', { pair: sec('h-rewards') !== '', partLinks: hrefs(first(h, 'main')).filter((x) => /^\/rewards\/#/.test(x || '')), signup: withAttr(hf, 'id', 'footer-join-form').length }, { pair: false, partLinks: [], signup: 1 });

  const v = sec('h-visit');
  const vim = tagsOf(v).filter((t) => t.name === 'img' && /p-storefront-placeholder-/.test(attrOf(t.tag, 'src') || ''));
  check('home-photo', { img: vim.length, alt: vim.every((t) => /placeholder/i.test(attrOf(t.tag, 'alt') || '')), note: textOf(v).includes(NOTE) }, { img: 1, alt: true, note: true });
  check('home-visit', { status: withAttr(v, 'data-store-status').length, facts: withClass(v, 'store-facts').length, steps: withClass(v, 'store-steps').length, tbc: count(textOf(v), TBC), nap: [textOf(v).includes(ADDRESS), textOf(v).includes(PHONE), hrefs(v).includes(TEL)], ctas: ['/contact/', ia.cta.href].map((x) => hrefs(v).includes(x)) },
    { status: 1, facts: 1, steps: 1, tbc: 0, nap: [true, true, true], ctas: [true, true] });
});

// ---------- contact: Visit us ----------
await group('contact', async () => {
  const h = page('/contact/');
  const main = first(h, 'main');
  check('contact-page', {
    title: textOf((/<title>([\s\S]*?)<\/title>/.exec(h) || [])[1] || ''), h1: tagsOf(h).filter((t) => t.name === 'h1').map((t) => textOf(outer(h, t))),
    form: withAttr(main, 'id', 'contact-form').length, send: hrefs(main).includes('#contact-form'), address: withClass(h, 'p-address').length,
  }, { title: 'Visit us | High Grade', h1: ['Visit High Grade'], form: 1, send: true, address: 0 });
  const im = tagsOf(main).filter((t) => t.name === 'img' && /p-storefront-placeholder-/.test(attrOf(t.tag, 'src') || ''));
  check('contact-photo', { img: im.length, alt: im.every((t) => /placeholder/i.test(attrOf(t.tag, 'alt') || '')), note: textOf(main).includes(NOTE), status: withAttr(main, 'data-store-status').length, facts: withClass(main, 'store-facts').length, steps: withClass(main, 'store-steps').length },
    { img: 1, alt: true, note: true, status: 1, facts: 1, steps: 1 });
});

// ---------- browser: what scripts do ----------
await group('browser', async () => {
  const { launch, sleep } = await mod('tools/cdp.mjs');
  const b = await launch();
  try {
    const pg = await b.newPage({ width: 1440, height: 900 });
    const errors = [];
    b.on((m) => {
      if (m.sessionId !== pg.sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).split('\n')[0]);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value || a.description).join(' '));
    });
    // the 21+ consent, set before any page script so the gate stays closed; withGate() below lifts it for one test
    const AGE_KEY = site.ageGateKey || 'highgrade-age-ok';
    const AGE_OK = `try{localStorage.setItem(${J(AGE_KEY)},'1')}catch(e){}`;
    let ageOk = (await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK })).identifier;
    const still = async () => { for (let i = 0, was = -1; i < 40; i++) { const y = await pg.eval('Math.round(scrollY*10)'); if (y === was) return; was = y; await sleep(110); } };
    const at = async (p) => { await pg.goto(BASE + p, { settle: 450 }); await still(); };
    const shown = (sel) => pg.eval(`(()=>{const e=document.querySelector(${J(sel)});return !!e&&!e.hidden&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'})()`);
    const isOpen = (id) => pg.eval(`!!(document.getElementById(${J(id)})||{}).open`);
    // a real click in the middle of the element; fails when it is missing, not displayed or under something else
    async function click(sel) {
      const pt = await pg.eval(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return 'missing';e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect();if(!r.width||!r.height)return 'not displayed';const x=r.left+r.width/2,y=r.top+r.height/2;const top=document.elementFromPoint(x,y);if(!top||!(top===e||e.contains(top)))return 'covered by '+(top?top.outerHTML.slice(0,90):'nothing');return [x,y]})()`);
      if (!Array.isArray(pt)) throw new Error(`cannot click ${sel}: ${pt}`);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await pg.send('Input.dispatchMouseEvent', { type, x: pt[0], y: pt[1], button: 'left', clickCount: 1 });
      await sleep(250);
    }
    const KEYS = { ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, Escape: 27 };
    async function press(key) {
      for (const type of ['rawKeyDown', 'keyUp']) await pg.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: KEYS[key], nativeVirtualKeyCode: KEYS[key] });
      // Measured 2026-12-08: in headless Chrome an Escape sent this way turns the TAB hidden (visibilityState "hidden",
      // no animation frames, timers run once a second), with or without an open panel, until the tab is brought to the
      // front; it outlives a reload. A real visitor's Escape never hides their tab, so the tab is put back in front:
      // without this, every later timer or smooth scroll in the run (a panel's close, the hero pager) stalls.
      if (key === 'Escape') await pg.send('Page.bringToFront');
      await sleep(200);
    }
    async function test(name, fn) { try { const [got, want] = await fn(); check(name, got, want); } catch (e) { broke(name, e); } }

    // 1. the status follows California time, whatever the device's zone
    await pg.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Manila' });
    await test('status-tz: the device clock is set to Manila', async () => { await at('/'); return [await pg.eval('Intl.DateTimeFormat().resolvedOptions().timeZone'), 'Asia/Manila']; });
    const pin = (ms) => `(()=>{const T=${ms},R=Date;function D(...a){if(!new.target)return new R(T).toString();return a.length?new R(...a):new R(T)}D.prototype=R.prototype;D.now=()=>T;D.UTC=R.UTC;D.parse=R.parse;window.Date=D})()`;
    for (const [iso, la, open] of [['2026-12-08T15:59:00Z', '07:59', false], ['2026-12-08T16:00:00Z', '08:00', true], ['2026-12-09T05:59:00Z', '21:59', true], ['2026-12-09T06:00:00Z', '22:00', false]]) {
      await test(`status-tz: ${la} in California reads ${open ? 'open' : 'closed'}`, async () => {
        const { identifier } = await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: pin(Date.parse(iso)) });
        try {
          await at('/');
          const got = await pg.eval(`[...document.querySelectorAll('[data-store-status]')].map((e)=>{const t=e.querySelector('[data-store-status-t]');return [e.classList.contains('is-open'),e.classList.contains('is-closed'),!!t&&t.textContent.trim()===e.getAttribute(${J(open ? 'data-t-open' : 'data-t-closed')})]})`);
          return [{ found: got.length > 0, all: got }, { found: true, all: got.map(() => [open, !open, true]) }];
        } finally { await pg.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
      });
    }
    await pg.send('Emulation.setTimezoneOverride', { timezoneId: '' });

    // 1b. an engine that ignores hourCycle 'h23' answers in 12-hour parts with a dayPeriod ("3", "30", "PM"); site.js
    // turns them back into the 24-hour clock. formatToParts is stubbed before any page script runs, as the time pin is.
    const twelve = (hh, mm, ap) => `(()=>{Intl.DateTimeFormat.prototype.formatToParts=function(){return [{type:'hour',value:${J(hh)}},{type:'literal',value:':'},{type:'minute',value:${J(mm)}},{type:'literal',value:' '},{type:'dayPeriod',value:${J(ap)}}]};window.__parts12=true})()`;
    for (const [hh, mm, ap, open] of [['3', '30', 'PM', true], ['12', '30', 'AM', false], ['12', '30', 'PM', true], ['8', '00', 'AM', true], ['10', '00', 'PM', false]]) {
      await test(`status-12h: ${hh}:${mm} ${ap} in 12-hour parts reads ${open ? 'open' : 'closed'}`, async () => {
        const { identifier } = await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: twelve(hh, mm, ap) });
        try {
          await at('/');
          const got = await pg.eval(`[...document.querySelectorAll('[data-store-status]')].map((e)=>{const t=e.querySelector('[data-store-status-t]');return [e.classList.contains('is-open'),e.classList.contains('is-closed'),!!t&&t.textContent.trim()===e.getAttribute(${J(open ? 'data-t-open' : 'data-t-closed')})]})`);
          return [{ stubbed: await pg.eval('window.__parts12===true'), found: got.length > 0, all: got }, { stubbed: true, found: true, all: got.map(() => [open, !open, true]) }];
        } finally { await pg.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
      });
    }

    // 2. the home page's tabs: ARIA tabs pattern, selection follows focus
    const tabState = () => pg.eval(`(()=>{const ts=[...document.querySelectorAll('.h-menu [role=tab]')];const vis=(e)=>!!e&&!e.hidden&&e.getClientRects().length>0;return {selected:ts.filter((t)=>t.getAttribute('aria-selected')==='true').map((t)=>t.id),zero:ts.filter((t)=>t.tabIndex===0).map((t)=>t.id),shown:ts.filter((t)=>vis(document.getElementById(t.getAttribute('aria-controls')))).map((t)=>t.id),focus:(document.activeElement||{}).id||null}})()`);
    const tab = (i, focus = true) => { const id = 'h-tab-' + CATS[i]; return { selected: [id], zero: [id], shown: [id], focus: focus ? id : null }; };
    await test('tabs: the list shows and the first tab is open', async () => { await at('/'); return [{ list: await shown('.h-menu [role=tablist]'), ...(await tabState()), focus: null }, { list: true, ...tab(0, false) }]; });
    await test('tabs: a click opens the third tab only', async () => { await click('#h-tab-' + CATS[2]); return [await tabState(), tab(2)]; });
    for (const [key, i] of [['ArrowRight', 3], ['End', 4], ['Home', 0], ['ArrowLeft', 4]]) {
      await test(`tabs: ${key} moves focus and selection`, async () => { await press(key); return [await tabState(), tab(i)]; });
    }

    // 3. V2 shares the origin: its cart must not show up in V3
    await test("cart-key: V2's cart stays out of V3's", async () => {
      await at('/404.html');
      await pg.eval(`(localStorage.setItem('highgrade-blaze-cart','{"crescendo":2}'),localStorage.removeItem('highgrade-blaze-v3-cart'))`);
      await at('/');
      await click('.h-feat [data-add="watermelon-sherbert"]');
      await sleep(300);
      const v3 = await pg.eval(`localStorage.getItem('highgrade-blaze-v3-cart')`);
      return [{ count: await pg.eval(`((document.querySelector('.header-tool--cart [data-cart-count]')||{}).textContent||'').trim()`), v3: JSON.parse(v3 || '{}'), v2: await pg.eval(`localStorage.getItem('highgrade-blaze-cart')`) },
        { count: '1', v3: { 'watermelon-sherbert': 1 }, v2: '{"crescendo":2}' }];
    });

    // 4. the store panel
    await test('store-panel: the chip opens it and Escape closes it', async () => {
      await at('/');
      await click('.store-bar__chip');
      const was = await isOpen('m-store');
      await press('Escape'); await sleep(250);
      return [[was, await isOpen('m-store')], [true, false]];
    });
    await test('store-panel: a click on the status words opens it, one inside it keeps it open', async () => {
      await at('/');
      await click('.store-bar__chip [data-store-status]');
      const was = await isOpen('m-store');
      await click('#m-store [data-store-status]');
      const still2 = await isOpen('m-store');
      await press('Escape'); await sleep(250);
      return [[was, still2], [true, true]];
    });
    // the placeholder note must be SEEN wherever the storefront picture is: in the panel a stretched grid item once
    // made the picture fill its figure and the figure's overflow:hidden cut the note off (present in the HTML, unseen)
    await test('storefront note: in view under the picture in the panel, on the home page and on Visit us', async () => {
      const seen = `[...document.querySelectorAll('.store-photo__note')].filter(n=>!n.closest('dialog')||n.closest('dialog').open).map(n=>{const r=n.getBoundingClientRect(),f=n.closest('.store-photo').getBoundingClientRect(),cs=getComputedStyle(n);
        return cs.display!=='none'&&cs.visibility==='visible'&&+cs.opacity>0.9&&r.height>8&&r.top>=f.top-1&&r.bottom<=f.bottom+1&&r.left>=f.left-1&&r.right<=f.right+1})`;
      await at('/');
      await click('.store-bar__chip');
      const home = await pg.eval(seen);
      await press('Escape'); await sleep(250);
      await at('/contact/');
      const visit = await pg.eval(seen);
      return [[home, visit], [[true, true], [true]]];
    });
    // the home hero's backdrop: the night storefront drawn across the hero's top, no video; its note in view inside the hero
    for (const [w, hgt, mobile] of [[1440, 900, false], [390, 844, true]]) {
      await test(`hero-backdrop at ${w}: the night storefront is drawn and its note shows inside the hero`, async () => {
        await pg.viewport(w, hgt, mobile);
        await at('/');
        await pg.eval("new Promise((r)=>{const i=document.querySelector('.h-hero__bg');if(!i||i.complete)return r();i.onload=i.onerror=()=>r();setTimeout(r,5000)})");
        return [await pg.eval(`(()=>{const h=document.querySelector('.h-hero'),i=h&&h.querySelector('.h-hero__bg'),n=h&&h.querySelector('.h-hero__note');if(!i||!n)return 'missing';
          const hr=h.getBoundingClientRect(),ir=i.getBoundingClientRect(),nr=n.getBoundingClientRect(),cs=getComputedStyle(n);
          return {img:i.naturalWidth>0&&/storefront-night-placeholder-/.test(i.currentSrc)&&ir.width>=hr.width-1&&Math.abs(ir.top-hr.top)<=1,video:!!h.querySelector('video'),
            note:cs.display!=='none'&&cs.visibility==='visible'&&+cs.opacity>0.9&&nr.height>8&&nr.top>=hr.top-1&&nr.bottom<=hr.bottom+1&&nr.left>=hr.left-1&&nr.right<=hr.right+1}})()`), { img: true, video: false, note: true }];
      });
    }
    await pg.viewport(1440, 900, false);
    await test('store-panel: on the menu the chip keeps only the status', async () => {
      await at('/shop/');
      return [await pg.eval(`(()=>{const w=document.querySelector('.store-bar__where');return [!!w&&getComputedStyle(w).display, !!document.querySelector('[data-order]'), !!document.querySelector('.store-bar__chip [data-store-status]')]})()`), ['none', true, true]];
    });
    // once menu.js runs, every opener of a dialog (the store chip among them) says that it opens one
    await test('openers: each dialog opener says aria-haspopup="dialog"', async () => {
      await at('/');
      const got = await pg.eval(`[...document.querySelectorAll('[data-open]')].filter((e)=>{const d=document.getElementById(e.getAttribute('data-open'));return !!d&&d.tagName==='DIALOG'}).map((e)=>[e.getAttribute('data-open'),e.getAttribute('aria-haspopup')])`);
      return [{ chip: got.some(([id]) => id === 'm-store'), all: got }, { chip: true, all: got.map(([id]) => [id, 'dialog']) }];
    });

    // 5. the hero row: three whole cards (two products, one deal), no pager; one row in view on desktop, sideways on phones
    const HERO_ROW = `(()=>{const row=document.querySelector('.h-feat__row'),cs=[...document.querySelectorAll('.h-feat .h-feat__card')],W=innerWidth;if(!row||cs.length!==3)return 'missing';
      const rs=cs.map((c)=>c.getBoundingClientRect()),rr=row.getBoundingClientRect();
      return {n:cs.length,pager:!!document.querySelector('.h-feat [data-banner-go],.h-feat [data-slide-to],.h-feat .h-feat__ctrl'),rowScroll:row.scrollWidth>row.clientWidth+1,pageScroll:document.documentElement.scrollWidth>W,
        oneRow:new Set(rs.map((r)=>Math.round(r.top))).size===1,inView:rs.every((r)=>r.left>=-0.5&&r.right<=W+0.5),bottom:Math.max(...rs.map((r)=>r.bottom)),first:rs[0].left>=-0.5&&rs[0].right<=W+0.5,second:rs[1].left>=-0.5&&rs[1].left<W,
        sized:rs.every((r)=>r.width>0&&r.height>0)&&rr.width>0}})()`;
    await test('hero-row at 1440: one row of three whole cards, all in view, the hero fits the first screen', async () => {
      await pg.viewport(1440, 900, false);
      await at('/');
      const g = await pg.eval(HERO_ROW);
      return [{ n: g.n, pager: g.pager, rowScroll: g.rowScroll, pageScroll: g.pageScroll, oneRow: g.oneRow, inView: g.inView, fits: g.bottom <= 900 && g.bottom > 0, sized: g.sized },
        { n: 3, pager: false, rowScroll: false, pageScroll: false, oneRow: true, inView: true, fits: true, sized: true }];
    });
    for (const [w, hgt] of [[390, 844], [360, 780]]) {
      await test(`hero-row at ${w}: the row scrolls sideways, the first card whole, the second peeks in, the page does not scroll`, async () => {
        await pg.viewport(w, hgt, true);
        await at('/');
        const g = await pg.eval(HERO_ROW);
        return [{ n: g.n, pager: g.pager, rowScroll: g.rowScroll, pageScroll: g.pageScroll, first: g.first, second: g.second, sized: g.sized },
          { n: 3, pager: false, rowScroll: true, pageScroll: false, first: true, second: true, sized: true }];
      });
    }
    await pg.viewport(1440, 900, false);

    // 6. phones: no sideways scroll, four whole cards in two columns, the tabs and the store bar fit
    for (const w of [390, 360]) {
      await test(`phone-home at ${w}`, async () => {
        await pg.viewport(w, 800, true);
        await at('/');
        return [await pg.eval(`(()=>{const W=innerWidth;const p=document.querySelector('.h-menu [role=tabpanel]:not([hidden])');const cards=p?[...p.querySelectorAll('.m-card')].filter((c)=>c.getClientRects().length>0&&getComputedStyle(c).visibility!=='hidden'):[];const rs=cards.map((c)=>c.getBoundingClientRect());const tabs=[...document.querySelectorAll('.h-menu [role=tab]')].map((t)=>t.getBoundingClientRect());const bar=document.querySelector('.store-bar');return {overflow:document.documentElement.scrollWidth>W,cards:cards.length,columns:new Set(rs.map((x)=>Math.round(x.left))).size,cardsInside:rs.every((x)=>x.left>=-0.5&&x.right<=W+0.5),tabsInside:tabs.length===5&&tabs.every((x)=>x.width>0&&x.left>=-0.5&&x.right<=W+0.5),barOneLine:!!bar&&bar.getBoundingClientRect().height<=56}})()`),
          { overflow: false, cards: 4, columns: 2, cardsInside: true, tabsInside: true, barOneLine: true }];
      });
    }
    await pg.viewport(1440, 900, false);

    // 7. without scripts: every panel with its heading, the sample-menu note under them, the hours as words, no tab list
    await test('no-js: every panel and heading shows, the sample note too, the status reads the hours', async () => {
      await pg.send('Emulation.setScriptExecutionDisabled', { value: true });
      try {
        await at('/');
        return [await pg.eval(`(()=>{const vis=(e)=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';return {panels:[...document.querySelectorAll('.h-menu [role=tabpanel]')].map((p)=>vis(p)&&vis(p.querySelector('.m-sec__h'))),note:vis(document.querySelector('.h-menu .m-note')),tablist:vis(document.querySelector('.h-menu [role=tablist]')),status:((document.querySelector('[data-store-status] [data-store-status-t]')||{}).textContent||'').trim()}})()`),
          { panels: CATS.map(() => true), note: true, tablist: false, status: HOURS }];
      } finally { await pg.send('Emulation.setScriptExecutionDisabled', { value: false }); }
    });

    // 8. button groups (owner rule): at 1440 x 900 the buttons of a group share one width; at 390 x 844 they stack, one
    // per row, each the full width of the group (within 1px). The 21+ gate is opened as a first visit sees it.
    async function withGate(fn) {
      await pg.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: ageOk });
      try {
        await at('/404.html');
        await pg.eval(`localStorage.removeItem(${J(AGE_KEY)})`);
        return await fn();
      } finally {
        ageOk = (await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK })).identifier;
        try { await pg.eval(AGE_OK); } catch { /* the next page's consent script sets it again */ }
      }
    }
    // the group's content box and each of its buttons, once the group is in view and its band's reveal has ended
    async function groupAt(p, sel) {
      await at(p);
      await pg.eval(`(()=>{const g=document.querySelector(${J(sel)});if(g)g.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})})()`);
      await sleep(700);
      return pg.eval(`(()=>{const g=document.querySelector(${J(sel)});if(!g||!g.getClientRects().length)return null;const cs=getComputedStyle(g),r=g.getBoundingClientRect(),px=(v)=>parseFloat(v)||0;return {l:r.left+px(cs.borderLeftWidth)+px(cs.paddingLeft),r:r.right-px(cs.borderRightWidth)-px(cs.paddingRight),b:[...g.children].filter((e)=>e.classList.contains('btn')).map((e)=>{const x=e.getBoundingClientRect();return [x.left,x.right,x.top,x.bottom]})}})()`);
    }
    const round = (x) => Math.round(x * 10) / 10;
    const equal = (g) => { const w = g.b.map(([l, r]) => r - l); return { n: g.b.length, equal: w.length > 0 && Math.max(...w) - Math.min(...w) <= 1 ? true : w.map(round) }; };
    const stacked = (g) => ({
      n: g.b.length,
      stacked: g.b.every((x, i) => !i || x[2] >= g.b[i - 1][3] - 0.5),
      full: g.b.length > 0 && g.b.every(([l, r]) => Math.abs(l - g.l) <= 1 && Math.abs(r - g.r) <= 1) ? true : g.b.map(([l, r]) => [round(l - g.l), round(r - g.r)]),
    });
    const BTN_GROUPS = [
      ['/faq/', '.p-cta .btn-row', 2], ['/getting-a-medical-card/', '.p-cta .btn-row', 2], ['/cannabis-laws-by-state/california/', '.p-cta .btn-row', 2],
      ['/rewards/', '.s-more .btn-row', 3], ['/404.html', '.d-404__actions', 2], ['/', '.age-gate__actions', 2], ['/', '.h-hero__ctas', 2],
    ];
    for (const [w, hgt, mobile] of [[1440, 900, false], [390, 844, true]]) {
      await pg.viewport(w, hgt, mobile);
      for (const [p, sel, n] of BTN_GROUPS) {
        await test(`button-groups at ${w}: ${p} ${sel} ${mobile ? 'stacked, each the full width' : 'equal widths'}`, async () => {
          const run = async () => { const g = await groupAt(p, sel); return g && (mobile ? stacked(g) : equal(g)); };
          return [sel.startsWith('.age-gate') ? await withGate(run) : await run(), mobile ? { n, stacked: true, full: true } : { n, equal: true }];
        });
      }
    }
    await pg.viewport(1440, 900, false);

    check('browser: no script errors', [...new Set(errors)], []);
  } finally { await b.close(); }
});

console.log(`v3-check: ${done} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
