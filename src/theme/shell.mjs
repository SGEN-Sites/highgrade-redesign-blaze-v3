// shell.mjs - page wrapper: <head>, promo bar, store bar, header + mega menus + drawer, footer (sign-up card, brand
// row, columns, legal, wordmark), the cart / store / search panels, 21+ gate (FOUNDATION).
// The exports and the page() signature are FIXED (every lane calls them; new options are optional):
//   page({ ctx, path, title, description, canonical, og, jsonld, bodyClass, main, crumbs, heroCrumbs, scripts, preload,
//          newsletter })
//     main       the page's <main> INNER html (page() wraps it in <main id="main">)
//     crumbs     [[href, label], ...] (last = current page) -> a breadcrumb bar under the header; when heroCrumbs is
//                true the template prints crumbsHtml(crumbs) itself inside its hero and page() prints none
//     jsonld     array of objects -> <script type="application/ld+json">
//     bodyClass  extra body classes; "header-over" lets the main bar float over the first band (transparent until
//                the page scrolls; give that band top padding >= var(--header-main-h))
//     scripts    extra script file names under /assets/js/ (site.js and menu.js are always loaded)
//     preload    [{ href, as, type, media, imagesrcset, imagesizes, fetchpriority }] -> <link rel="preload">
//     newsletter false leaves out the footer's sign-up card (a page that carries the same sign-up in its own body)
// Every word in the chrome comes from ctx.site / ctx.ia (the brand's own) except neutral glue (Menu, Close menu, the
// gate's question and buttons, the cookie bar's words). No licence number is ever rendered; the store's facts, with the
// Google Business Profile's address and phone (CLIENT, 2026-12-09), come from store.mjs.
// store.mjs imports icon() from this file and this file imports store.mjs: neither calls the other at module top level,
// so the cycle is safe in either load order. Keep it that way.
import { esc, escA, attrs, href, linkAttrs, gimg, demoForm, slugify } from './util.mjs';
import { statusHtml, factsHtml, panelHtml } from './store.mjs';

export const CSS_ORDER = ['fonts', 'tokens', 'base', 'components', 'motion', 'shell', 'store', 'home', 'shop', 'menu', 'hubs', 'pages', 'mobile', 'fix'];

const ICON = {
  ext: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h10"/>',
  close: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bag: '<path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.2"/><path d="M14 10h4M14 14h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  /* the menu (menu.mjs, the cart and search panels below) */
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.7v.1"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  filter: '<path d="M4 7h9"/><path d="M19 7h1"/><circle cx="16" cy="7" r="2.4"/><path d="M4 17h1"/><path d="M11 17h9"/><circle cx="8" cy="17" r="2.4"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  /* product types, told apart by shape: sun = sativa, moon = indica, half and half = hybrid */
  sativa: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
  indica: '<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z"/>',
  hybrid: '<circle cx="12" cy="12" r="8.2"/><path d="M12 3.8v16.4a8.2 8.2 0 0 0 0-16.4Z" fill="currentColor"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18"/><path d="M12 8c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1Z"/>',
};
export const icon = (name, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[name] || ''}</svg>`;

export function crumbsHtml(crumbs) {
  if (!crumbs || !crumbs.length) return '';
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map(([h, l], i) => (i < crumbs.length - 1 ? `<li><a href="${escA(href(h))}">${esc(l)}</a></li>` : `<li aria-current="page">${esc(l)}</li>`)).join('')}</ol></nav>`;
}

// The High Grade logo (the client's raised platinum version, its black made transparent) ships as WebP 310/620/930/1240
// px wide (9/25/47/81 KB), all exact quarters of the 1240 x 584 master so every size keeps its ratio. The header shows
// it 72-94 CSS px wide, the footer up to 187, the age gate 220. The header copy is eager (it is on every first screen)
// but not high priority, so the page's LCP image keeps the bandwidth.
const LOGO = { w: 1240, h: 584 };
export const LOGO_SRCSET = [310, 620, 930, 1240].map((w) => `/assets/brand/highgrade-logo-${w}.webp ${w}w`).join(', ');
// alt is written even when empty: attrs() drops '', and an <img> without alt is read out by its file name
const logoImg = (alt, cls, sizes, eager = false) => `<img${attrs({ class: cls, src: '/assets/brand/highgrade-logo-620.webp', srcset: LOGO_SRCSET, sizes })} alt="${escA(alt)}"${attrs({ width: LOGO.w, height: LOGO.h, decoding: 'async', loading: eager ? 'eager' : 'lazy' })}>`;

// The art of each menu category (generated image ids). One map for the home page's category tiles and the Shop mega
// menu's category links, so both always show the same picture.
export const CAT_ART = { flower: 'g-bud-key', 'pre-rolls': 'g-prerolls', vapes: 'g-vape', concentrates: 'g-concentrate', medical: 'g-apothecary' };
const isCur = (h, path) => href(h) === path;
const cur = (h, path) => (isCur(h, path) ? ' aria-current="page"' : '');
// the top-level nav item with this href (its label is the chrome's word for that page); fails the build when the nav
// loses it, rather than printing a link without a label
function navItem(ctx, h) {
  const it = (ctx.ia.nav || []).find((n) => n.href === h);
  if (!it) throw new Error('shell.mjs: ia.json nav has no top-level item for ' + h);
  return it;
}

// ---------- promo bar: the promo line + its CTA, centred (V2's utility bar without the links on its right; pick-up and
// the account moved to the store bar below). Phones fold it into the drawer (.nav__promo, mobile.css). ----------
function promoHtml(ctx) {
  const { promo } = ctx.ia;
  return `<div class="utility">
<div class="utility__inner wrap wrap--wide">
<p class="utility__promo"><span class="utility__spark" aria-hidden="true"></span><span class="utility__text">${esc(promo.text)}</span><a class="utility__cta"${linkAttrs(promo.href)}>${esc(promo.cta)}${icon('arrow')}</a></p>
</div>
</div>`;
}

// ---------- store bar: the pick-up status (site.js paints it open or closed in California time) inside a chip that opens
// the store panel (#m-store); without JS the chip is a plain link to Visit us. Deals, Rewards and My account on the
// right. Phones keep only the status and the chevron (mobile.css); a page that carries the menu's own pick-up bar
// ([data-order]) keeps only the status in the chip (shell.css), so each page shows one "Pick up at" chip. ----------
function storeBarHtml(ctx) {
  const u = ctx.ia.utility;
  const links = [...['/deals/', '/rewards/'].map((h) => [h, navItem(ctx, h).label, '']), [u.account.href, u.account.label, icon('user')]];
  return `<div class="store-bar">
<div class="store-bar__inner wrap wrap--wide">
<a class="store-bar__chip"${linkAttrs('/contact/', { 'data-open': 'm-store' })}>${statusHtml(ctx, { tag: 'span' })}<span class="store-bar__where">${icon('pin')}<span>${esc(u.pickup.label)} <strong>${esc(u.pickup.value)}</strong></span></span>${icon('chev', 'store-bar__chev')}</a>
<ul class="store-bar__links">${links.map(([h, l, ico]) => `<li><a class="store-bar__link"${linkAttrs(h)}>${ico}<span>${esc(l)}</span></a></li>`).join('')}</ul>
</div>
</div>`;
}

// ---------- mega menus: link groups + one image card (ia.nav[].feature) ----------
// A link to a category page carries that category's art (CAT_ART) as a small decorative thumbnail, loaded lazily;
// shell.css hides it in the drawer below 1024px, which stays a compact text list.
function catThumb(ctx, h) {
  const c = (ctx.site.categories || []).find((x) => href('/shop/' + x.slug + '/') === href(h));
  if (!c) return '';
  if (!CAT_ART[c.slug]) throw new Error('shell.mjs: no category art (CAT_ART) for ' + c.slug);
  return gimg(CAT_ART[c.slug], { cls: 'mega__thumb', alt: '', sizes: '60px' });
}

function megaGroup(ctx, g, path) {
  const list = (g.links || []).map(([h, l]) => {
    const thumb = catThumb(ctx, h);
    return `<li><a${linkAttrs(h, thumb ? { class: 'mega__link--art' } : {})}${cur(h, path)}>${thumb}<span>${esc(l)}</span></a></li>`;
  }).join('');
  return `<div class="mega__group"><p class="mega__h">${esc(g.group)}</p><ul class="mega__links">${list}</ul>${g.note ? `<p class="mega__note">${icon('clock')}<span>${esc(g.note)}</span></p>` : ''}</div>`;
}

function megaCard(f) {
  if (!f) return '';
  return `<a class="mega__card"${linkAttrs(f.href)}>
<span class="mega__media">${gimg(f.image, { sizes: '(min-width: 1024px) 320px, 90vw', alt: '' })}<span class="mega__sheen" aria-hidden="true"></span></span>
<span class="mega__card-body"><span class="mega__card-t">${esc(f.title)}</span><span class="mega__card-l">${esc(f.line)}</span></span>
<span class="mega__card-go" aria-hidden="true">${icon('arrow')}</span>
</a>`;
}

// The top-level item a page belongs to; the first rule that matches wins:
//   1. a link item whose href starts the path ("/deals/" is Deals, "/contact/" is Visit us, though a mega lists them too)
//   2. a mega item whose `section` starts the path (every page under /shop/ is Shop, the product pages included)
//   3. a mega item one of whose links starts the path ("/blog/" and its category pages, "/faq/" are Learn)
// "/" is never a prefix here, so the home page has no current item.
function currentItem(nav, path) {
  const starts = (h) => { const p = h ? href(h).replace(/[?#].*$/, '') : ''; return p.length > 1 && p.startsWith('/') && path.startsWith(p); };
  return nav.find((it) => !it.mega && starts(it.href))
    || nav.find((it) => it.mega && starts(it.section))
    || nav.find((it) => (it.mega || []).some((g) => (g.links || []).some(([h]) => starts(h))))
    || null;
}

function navHtml(ctx, path) {
  const { nav, cta, utility: u, promo } = ctx.ia;
  const current = currentItem(nav, path);
  const items = nav.map((it) => {
    if (!it.mega) {
      return `<li class="nav__item${it === current ? ' is-current' : ''}"><a class="nav__link"${linkAttrs(it.href)}${cur(it.href, path)}><span>${esc(it.label)}</span></a></li>`;
    }
    const id = 'mega-' + it.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const n = it.mega.length;
    return `<li class="nav__item has-mega${it === current ? ' is-current' : ''}" data-mega>
<button class="nav__link nav__trigger" type="button" aria-expanded="false" aria-controls="${id}"><span>${esc(it.label)}</span>${icon('chev', 'ico--chev')}</button>
<div class="mega" id="${id}" data-mega-panel>
<div class="mega__panel glass glass--lit wrap wrap--wide">
<div class="mega__groups" style="--cols:${n}">${it.mega.map((g) => megaGroup(ctx, g, path)).join('')}</div>
${megaCard(it.feature)}
</div>
</div>
</li>`;
  }).join('\n');
  return `<nav class="nav" id="site-nav" aria-label="Main" data-nav>
<div class="nav__drawer-head"><span class="nav__drawer-title">Menu</span><button class="nav__close" type="button" data-nav-close>${icon('close')}<span class="sr-only">Close menu</span></button></div>
<p class="nav__promo"><span>${esc(promo.text)}</span><a class="nav__promo-cta"${linkAttrs(promo.href)}>${esc(promo.cta)}${icon('arrow')}</a></p>
<ul class="nav__list">
${items}
</ul>
<div class="nav__drawer-foot">
<a class="btn btn--sun"${linkAttrs(cta.href)}>${esc(cta.label)}${icon('arrow')}</a>
<a class="nav__foot-link"${linkAttrs(u.pickup.href)}>${icon('pin')}<span>${esc(u.pickup.label)} <strong>${esc(u.pickup.value)}</strong> <em>${esc(u.pickup.note)}</em></span></a>
<a class="nav__foot-link"${linkAttrs(u.account.href)}>${icon('user')}<span>${esc(u.account.label)}</span></a>
</div>
</nav>`;
}

function headerHtml(ctx, path) {
  const { cta } = ctx.ia;
  return `<header class="site-header" data-header>
<div class="site-header__inner wrap wrap--wide">
<a class="brand"${linkAttrs('/')}${path === '/' ? ' aria-current="page"' : ''}>${logoImg(ctx.site.name, 'brand__logo', '(max-width: 379.98px) 73px, (max-width: 767.98px) 81px, 94px', true)}</a>
${navHtml(ctx, path)}
<div class="header-tools">
<a class="header-tool header-tool--search"${linkAttrs('/shop/', { title: 'Search the menu', 'data-open': 'm-search' })}>${icon('search')}<span class="sr-only">Search the menu</span></a>
<a class="header-tool header-tool--account"${linkAttrs('/rewards/#join', { title: 'My account' })}>${icon('user')}<span class="sr-only">My account</span></a>
<a class="header-tool header-tool--cart"${linkAttrs('/shop/', { title: 'Cart', 'data-open': 'm-cart' })}>${icon('cart')}<span class="sr-only">Cart</span><span class="m-badge" data-cart-count hidden></span></a>
<a class="btn btn--sun btn--sm header-cta"${linkAttrs(cta.href)}>${esc(cta.label)}</a>
<button class="nav-toggle" type="button" aria-controls="site-nav" aria-expanded="false" data-nav-toggle>${icon('menu')}<span class="sr-only">Open menu</span></button>
</div>
</div>
</header>
<div class="nav-scrim" data-nav-scrim hidden></div>`;
}

// ---------- footer: the sign-up card (site.rewardsSignup, unless the page carries a sign-up itself), the brand row, the
// columns (ia.footer.columns: link lists, and the Store column with the store's facts), legal, the wordmark ----------
// CLIENT, 2026-12-09: rewards is a sign-up form, and the page's bottom form (this card) is that sign-up. Its heading is
// the title in its lines, each line kept whole (no break inside "High Grade"), the last line in .accent (a colour, not a
// text effect); the text itself is unchanged
function newsHtml(ctx) {
  const rs = ctx.site.rewardsSignup;
  if (!rs || !rs.kicker || !rs.title || !rs.body || !(rs.fields || []).length || !rs.button) throw new Error('shell: site.json rewardsSignup needs kicker, title, body, fields and button');
  const lines = rs.titleLines || [];
  if (lines.join(' ') !== rs.title) throw new Error('shell: site.json rewardsSignup.titleLines must be its title in lines');
  const whole = (l) => esc(l).replace(/ /g, ' ');
  const h2 = lines.map((l, i) => (i === lines.length - 1 ? `<span class="accent">${whole(l)}</span>` : whole(l))).join(' ');
  return `<section class="footer__news glass glass--strong glass--lit" aria-labelledby="footer-rewards-h">
<div class="footer__news-copy"><p class="kicker">${esc(rs.kicker)}</p><h2 class="display footer__news-h" id="footer-rewards-h">${h2}</h2><p class="footer__news-p">${esc(rs.body)}</p></div>
${demoForm({ id: 'footer-join-form', fields: rs.fields, button: rs.button, cls: 'footer__news-form' })}
</section>`;
}

function footerHtml(ctx, { newsletter = true } = {}) {
  const s = ctx.site;
  const f = ctx.ia.footer;
  const visit = navItem(ctx, '/contact/');
  const linkList = (arr) => `<ul class="footer__links">${arr.map(([u, l]) => `<li><a${linkAttrs(u)}>${esc(l)}</a></li>`).join('')}</ul>`;
  const col = (c) => {
    if (c.links) return `<div class="footer__col footer__col--${escA(slugify(c.title))}"><h2 class="footer__h">${esc(c.title)}</h2>${linkList(c.links)}</div>`;
    if (c.contact) {
      // the Google Business Profile's name over the status and the facts (its address and phone) (CLIENT, 2026-12-09)
      return `<div class="footer__col footer__col--store"><h2 class="footer__h">${esc(c.title)}</h2>
<p class="footer__name">${esc(s.gbp.name)}</p>
${statusHtml(ctx, { cls: 'footer__status' })}
${factsHtml(ctx, { cls: 'footer__facts' })}
<a class="link-arrow footer__visit"${linkAttrs(visit.href)}>${esc(visit.label)}</a></div>`;
    }
    return '';
  };
  return `<footer class="site-footer">
<div class="footer__clip" aria-hidden="true"><span class="footer__light"></span><span class="grain"></span></div>
<div class="wrap wrap--wide">
${newsletter ? newsHtml(ctx) : ''}
<div class="footer__top">
<div class="footer__brand">
<a class="brand brand--footer"${linkAttrs('/')}>${logoImg(s.name, 'brand__logo', '(max-width: 1000px) 128px, 187px')}</a>
<p class="footer__tag">${s.tagline.lines.map((l, i) => (i === s.tagline.lines.length - 1 ? `<span class="accent">${esc(l)}</span>` : `<span>${esc(l)}</span>`)).join(' ')}</p>
</div>
<div class="btn-row footer__cta">
<a class="btn btn--sun"${linkAttrs(ctx.ia.cta.href)}>${esc(ctx.ia.cta.label)}${icon('arrow')}</a>
<a class="btn btn--ghost"${linkAttrs(visit.href)}>${esc(visit.label)}</a>
</div>
</div>
<div class="footer__cols">
${f.columns.map(col).join('\n')}
</div>
<div class="footer__legal">
<p class="footer__copy">&copy; 2026 ${esc(s.name)}. All Rights Reserved.</p>
<ul class="footer__legal-links">${f.legal.map(([u, l]) => `<li><a${linkAttrs(u)}>${esc(l)}</a></li>`).join('')}<li><a${linkAttrs('/privacy-policy/#cookies', { 'data-cookie-open': true })}>Cookie settings</a></li></ul>
</div>
</div>
<div class="footer__mark" aria-hidden="true"><span class="footer__mark-word"></span></div>
</footer>`;
}

// ---------- 21+ gate (D7): hidden by default; site.js opens it unless localStorage highgrade-age-ok = 1. Never blocks
// the page without JS. ----------
function gateHtml(ctx) {
  return `<div class="age-gate" data-age-gate data-age-key="${escA(ctx.site.ageGateKey || 'highgrade-age-ok')}" hidden>
<div class="age-gate__card glass glass--lit glass--strong" role="dialog" aria-modal="true" aria-labelledby="age-gate-q" aria-describedby="age-gate-d">
${logoImg('', 'age-gate__logo', '220px')}
<h2 class="age-gate__q" id="age-gate-q">Are you 21 or older?</h2>
<p class="age-gate__d" id="age-gate-d">Please confirm your age to enter.</p>
<div class="btn-row age-gate__actions"><button class="btn btn--sun" type="button" data-age-yes>Yes</button><button class="btn btn--ghost" type="button" data-age-no>No</button></div>
<p class="age-gate__no" data-age-msg hidden role="status">Sorry, this site is for adults 21 and older.</p>
</div>
</div>`;
}

// ---------- cookie bar, on every page (CLIENT, 2026-12-09). It ships hidden: site.js shows it until a choice is
// stored (after the 21+ gate's "Yes" while the gate is open), applies the choice as <html data-consent> and a
// document "hg-consent" event, and reopens it from the footer's "Cookie settings". The site loads no analytics today;
// the choice is kept for when it does. ----------
function cookieBarHtml(ctx) {
  const key = ctx.site.cookieKey;
  if (!key) throw new Error('shell: site.json cookieKey is missing');
  return `<section class="cookie-bar" data-cookie-bar data-cookie-key="${escA(key)}" aria-labelledby="cookie-bar-h" hidden>
<div class="cookie-bar__card glass glass--lit">
<div class="cookie-bar__copy">
<h2 class="kicker cookie-bar__h" id="cookie-bar-h">Cookies</h2>
<p class="cookie-bar__text">This site keeps a few essential items in your browser, like your age check and your cart. With your consent, we may also use analytics cookies to improve the site. <a${linkAttrs('/privacy-policy/#cookies')}>Privacy Policy</a></p>
</div>
<div class="cookie-bar__actions"><button class="btn btn--sun" type="button" data-cookie-accept>Accept</button><button class="btn btn--ghost" type="button" data-cookie-essential>Essential only</button></div>
</div>
</section>`;
}

// ---------- cart (a panel from the right), the store (store.mjs panelHtml, opened from the store bar's chip; without JS
// the chip leads to Visit us) and search (a panel from the top), on every page. menu.js opens the cart and search from
// the header; without JS those two links simply lead to the menu. Both read their products from the menu page itself,
// so nothing is stored twice; the cart keeps only product ids and quantities in this browser. Nothing is ever ordered.
// Orders are pick-up only (High Grade is a storefront), so the cart's order line is fixed here, not kept in a browser. ----------
export const CART_NOTE = 'This preview cart is not connected yet, so nothing is ordered.';
export const pickupLine = (s) => `Pick-up at ${s.name}, ${s.hours.pickup.value}`;
export const stepper = (cls, what) => `<div class="m-step ${cls}" role="group" aria-label="${escA(what)}"><button type="button" class="m-step__b" data-qty="-1">${icon('minus')}<span class="sr-only">One less</span></button><output class="m-step__n" data-qty-n>1</output><button type="button" class="m-step__b" data-qty="1">${icon('plus')}<span class="sr-only">One more</span></button></div>`;
function panelsHtml(ctx) {
  return `<dialog class="m-panel m-panel--right" id="m-cart" aria-labelledby="m-cart-h" data-cart>
<div class="m-panel__head"><h2 class="m-panel__h" id="m-cart-h">Your cart</h2><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close cart</span></button></div>
<div class="m-panel__body">
<p class="m-cart__order" data-order-line>${esc(pickupLine(ctx.site))}</p>
<p class="m-cart__empty" data-cart-empty>Your cart is empty.</p>
<ul class="m-lines" role="list" data-cart-lines></ul>
<section class="m-cart__sale" aria-labelledby="m-sale-h" data-cart-sale hidden><h3 class="m-cart__sale-h" id="m-sale-h">On sale</h3><ul class="m-lines" role="list" data-cart-sale-list></ul></section>
</div>
<div class="m-panel__foot">
<p class="m-cart__save" data-cart-save hidden><span>You save</span><strong></strong></p>
<p class="m-cart__sum"><span>Subtotal</span><strong data-cart-sum>$0.00</strong></p>
<button class="btn btn--sun m-cart__go" type="button" data-checkout data-note="${escA(CART_NOTE)}">Checkout</button>
<p class="m-cart__note" role="status" data-checkout-note></p>
</div>
</dialog>
${panelHtml(ctx)}
<template id="m-line-t"><li class="m-line"><span class="m-line__img"><img alt="" width="1200" height="1000"></span><div class="m-line__t"><p class="m-line__brand"></p><p class="m-line__name"><a></a></p><p class="m-line__unit"></p></div><p class="m-line__price"><strong></strong> <s></s></p><div class="m-line__act">${stepper('m-step--sm', 'Quantity')}<button type="button" class="m-line__rm" data-remove>${icon('trash')}<span class="sr-only">Remove</span></button></div><button type="button" class="btn btn--glass btn--sm m-line__add" data-line-add>Add</button></li></template>
<dialog class="m-panel m-panel--top" id="m-search" aria-labelledby="m-search-h" data-search>
<h2 class="sr-only" id="m-search-h">Search the menu</h2>
<form class="m-search" action="/shop/" method="get" role="search" data-search-form>
${icon('search', 'm-search__ico')}<label class="sr-only" for="m-search-q">Search the menu</label><input class="m-search__q" id="m-search-q" name="q" type="search" placeholder="Search the menu" autocomplete="off" enterkeyhint="search">
<button class="btn btn--sun btn--sm m-search__go" type="submit">Search</button>
<button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close search</span></button>
</form>
<p class="m-search__msg" role="status" data-search-msg></p>
<ul class="m-hits" role="list" data-search-hits></ul>
</dialog>
<template id="m-hit-t"><li><a class="m-hit"><span class="m-hit__img"><img alt="" width="1200" height="1000"></span><span class="m-hit__t"><span class="m-hit__brand"></span><span class="m-hit__name"></span></span><span class="m-hit__price"></span></a></li></template>`;
}

export function page({ ctx, path, title, description, canonical, og = {}, jsonld = [], bodyClass = '', main, crumbs, heroCrumbs = false, scripts = [], preload = [], newsletter = true }) {
  const css = (ctx.cssFiles || []).map((f) => `<link rel="stylesheet" href="/assets/css/${f}.css">`).join('\n');
  const ld = (jsonld || []).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  const pre = (preload || []).map((p) => `<link rel="preload"${attrs(p)}>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${escA(description)}">
${canonical ? `<link rel="canonical" href="${escA(canonical)}">` : ''}
${Object.entries(og || {}).map(([k, v]) => `<meta property="${escA(k)}" content="${escA(v)}">`).join('\n')}
<meta name="theme-color" content="#050505">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/nats-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/poppins-600.woff2" as="font" type="font/woff2" crossorigin>
${pre}
${css}
<script>document.documentElement.classList.add('js');</script>
${ld}
</head>
<body${attrs({ class: bodyClass })}>
<a class="skip" href="#main">Skip to main content</a>
${cookieBarHtml(ctx)}
<div class="site">
${promoHtml(ctx)}
${storeBarHtml(ctx)}
${headerHtml(ctx, path)}
${crumbs && crumbs.length && !heroCrumbs ? `<div class="crumbs-bar"><div class="wrap wrap--wide">${crumbsHtml(crumbs)}</div></div>` : ''}
<main id="main">
${main}
</main>
${footerHtml(ctx, { newsletter })}
</div>
${panelsHtml(ctx)}
${gateHtml(ctx)}
<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/menu.js" defer></script>
${scripts.map((s) => `<script src="/assets/js/${s}" defer></script>`).join('\n')}
</body>
</html>`;
}
