// home.mjs - the home page "/" (V3, shop-first; NOIR PLATINUM). Sections, in order: h-hero (the storefront at night
// behind the tagline and two buttons, with a row of the featured products and a deal at its foot), h-cats, h-deals,
// h-menu (the menu's own product cards in tabs), h-brands, h-rewards, h-visit (the store card) and h-guides. Every fact is read from ctx.site (site.json), ctx.menu (menu.json, through
// menuOf) or ctx.ia (ia.json), never retyped; new words are neutral glue only (section labels, button labels).
// No inline JS: menu.js gives the menu its tabs ([data-tabs]) and the add buttons their cart; without scripts every
// product, price and link is still on the page. Nothing here moves by itself but the section heads, which reveal as
// they scroll into view (never a link, a button or a card).
import { page, icon, CAT_ART } from './shell.mjs';
import { esc, escA, linkAttrs, gimg, photo, absUrl, hasGenerated, imgUrl } from './util.mjs';
import { menuOf, row, pimg, priceHtml, dealHref, catPath, SHOP, DEALS, REWARDS, SAMPLE_NOTE } from './menu.mjs';
import { cardHtml } from './store.mjs';

const must = (v, what) => { if (v == null || v === '' || (Array.isArray(v) && !v.length)) throw new Error('home: missing content: ' + what); return v; };

// every link the ia.json nav carries, [href, label] in nav order (labels are the ia's own words)
function iaLinkList(ia) {
  const out = [];
  for (const n of ia.nav || []) {
    if (n.href) out.push([n.href, n.label]);
    if (n.feature) out.push([n.feature.href, n.feature.title]);
    for (const g of n.mega || []) for (const l of g.links || []) out.push(l);
  }
  return out;
}

// wrap the last word of a plain string in .accent (text unchanged)
function accentLast(s, cls = 'accent') {
  const t = String(s).trim();
  const i = t.lastIndexOf(' ');
  return i === -1 ? `<span class="${cls}">${esc(t)}</span>` : `${esc(t.slice(0, i))} <span class="${cls}">${esc(t.slice(i + 1))}</span>`;
}

// a section's kicker and heading; `aside` (a link) sits on the right of it, or under it when there is no room. The head
// reveals as in V2 (spec: section heads reveal); the row around it and its link never move by themselves, nor do cards.
const head = (kicker, h2Html, id, aside = '') => `<div class="h-top"><div class="h-head" data-reveal><p class="kicker">${esc(kicker)}</p><h2 id="${id}" class="display h-head__h">${h2Html}</h2></div>${aside}</div>`;

// a tab of the menu: the category's products, featured ones first, each group in menu order, at most 8
const tabItems = (m, slug) => { const all = m.inCat(slug); return [...all.filter((p) => p.featured), ...all.filter((p) => !p.featured)].slice(0, 8); };

// picture widths (CSS sizes) of the home page's own tiles
const SIZES = {
  feat: '(max-width: 760px) 80px, 104px',
  cat: '(max-width: 760px) 46vw, (max-width: 1179px) 31vw, 220px',
  deal: '(max-width: 1023px) 140px, 260px',
  brand: '(max-width: 760px) 120px, 300px',
  visit: '(min-width: 900px) min(48vw, 700px), 100vw',
  guide: '(max-width: 760px) 92vw, (max-width: 1023px) 31vw, 440px',
};

// each site.json deal's cut-out (the hero's deal card and the Deals section's tiles)
const DEAL_ART = { 'flower-25': 'watermelon-sherbet.webp', 'crescendo-10': 'thc-crescendo.webp', 'prerolls-25': 'high-90s-preroll-pack.webp' };

export async function render(ctx) {
  const site = must(ctx.site, 'site.json');
  const ia = must(ctx.ia, 'ia.json');
  const m = menuOf(ctx);
  const links = iaLinkList(ia);
  const iaLabel = (h) => (links.find(([u]) => u === h) || [])[1];
  // a top-level nav label ("Rewards"), not the first mega link that shares its href ("Refer a friend")
  const navLabel = (h) => ((ia.nav || []).find((n) => n.href === h) || {}).label;

  const tag = must(site.tagline && site.tagline.lines, 'tagline lines');
  if (tag.length !== 3) throw new Error('home: tagline must have 3 lines');
  const pick = must(site.hours && site.hours.pickup, 'pick-up hours');
  const cats = must(site.categories, 'categories');
  const deals = must(site.deals, 'deals');
  const fc = must(site.firstCustomer, 'firstCustomer');
  const ref = must(site.referral, 'referral');
  const cta = must(ia.cta, 'ia.cta');
  const promo = must(ia.promo, 'ia.promo');

  // ---------- 1. hero (layout C, "shop-first": the owner's pick of three rendered layouts, 2026-12-08): the storefront
  // at night under V2's scrim and key-light pool; the tagline and two equal buttons on the left under the lit sign; at
  // its foot one row of three cards, the two featured products and one deal (no arrows or dots: all three in view on
  // desktop, a sideways row on tablets and phones) ------
  // the backdrop is the storefront placeholder graded to night (site.storefront.night, tools/night-storefront.py, no
  // AI). It is still the placeholder, so its note is in the hero as plain text (the owner: never shown without its
  // note); the picture itself is decorative, inside the aria-hidden clip. Missing file or note: the build stops.
  const sf = must(site.storefront, 'storefront');
  const heroNote = must(String(sf.note ?? '').trim(), 'storefront.note');
  // sizes: the width the picture is drawn at under object-fit: cover (home.css): phones 150vw tall, so 267vw wide; the
  // 640px hero up to 1137px wide; wider, the full width
  const heroBg = photo(ctx, must(sf.night, 'storefront.night'), { cls: 'band__bg h-hero__bg', alt: '', eager: true, sizes: '(max-width: 760px) 267vw, (max-width: 1137px) 1137px, 100vw' });
  // the mockup's two priced products (site.json), as the menu carries them; the kicker says "Featured", so both must be
  const feat = must(site.products, 'products').map((x) => {
    const p = must(m.byId.get(x.id), 'menu product ' + x.id);
    if (!p.featured) throw new Error('home: ' + x.id + ' is shown as featured but menu.json does not feature it');
    return p;
  });
  // the deal: the first site.json deal that neither featured product's sale price already shows (menu.json dealRules,
  // the rule menu.mjs prices a product by), so the row holds three different offers. None left: the build stops.
  const rules = must(ctx.menu && ctx.menu.dealRules, 'menu.json dealRules');
  const covers = (d, p) => {
    const r = must(rules.find((x) => x.deal === d.id), 'deal rule ' + d.id);
    return (r.ids ? r.ids.includes(p.id) : r.category === p.category) && !(r.except || []).includes(p.id);
  };
  const heroDeal = must(deals.find((d) => !feat.some((p) => covers(d, p))), 'a deal that neither featured product already shows');
  // the first product's picture loads eagerly (on screen at load at every width); the rest as the browser sees fit
  const cards = feat.map((p, i) => `<li class="h-feat__card" data-p="${escA(p.id)}">
<div class="h-feat__media">${pimg(ctx, p, { sizes: SIZES.feat, eager: i === 0 })}</div>
<div class="h-feat__body">
<p class="kicker h-feat__k">Featured</p>
<p class="h-feat__brand">${esc(p.brandName)}</p>
<h3 class="h-feat__name"><a${linkAttrs(p.href)}>${esc(p.name)}</a></h3>
<p class="h-feat__price">${priceHtml(p)}</p>
<button class="btn btn--sun h-feat__add" type="button" data-add="${escA(p.id)}" data-name="${escA(p.name)}">${icon('cart')}Add to cart<span class="sr-only">: ${esc(p.name)}</span><span class="m-badge" data-in hidden></span></button>
</div>
</li>`);
  cards.push(`<li class="h-feat__card h-feat__card--deal" data-deal="${escA(heroDeal.id)}">
<div class="h-feat__media">${photo(ctx, must(DEAL_ART[heroDeal.id], 'deal art ' + heroDeal.id), { alt: '', cls: 'cut', sizes: SIZES.feat })}</div>
<div class="h-feat__body">
<p class="kicker h-feat__k">Deal</p>
<h3 class="h-feat__name"><a${linkAttrs(dealHref(ctx, heroDeal))}><span class="h-feat__big">${esc(heroDeal.big)}</span> <span class="h-feat__what">${esc(heroDeal.what)}</span></a></h3>
</div>
</li>`);
  const featHtml = `<section class="h-feat" aria-labelledby="h-feat-h">
<h2 id="h-feat-h" class="sr-only">Featured products and deals</h2>
<ul class="h-feat__row" role="list">
${cards.join('\n')}
</ul>
</section>`;
  const heroHtml = `<section class="h-hero band band--void" data-spot aria-labelledby="h-hero-h1">
<div class="band__clip h-hero__clip" aria-hidden="true">${heroBg}<span class="h-hero__scrim"></span><span class="pool h-hero__pool"></span></div>
<div class="wrap wrap--wide h-hero__inner">
<div class="h-hero__copy">
<p class="kicker h-hero__kicker">Cannabis dispensary</p>
<h1 id="h-hero-h1" class="display h-hero__h1"><span class="h-hero__l1">${esc(tag[0])}</span> <span class="h-hero__l2">${esc(tag[1])}</span> <span class="h-hero__l3 accent">${esc(tag[2])}</span></h1>
<div class="h-hero__ctas"><a class="btn btn--sun"${linkAttrs(cta.href)}>${esc(cta.label)}</a><a class="btn btn--glass"${linkAttrs(promo.href)}>${esc(promo.cta)}</a></div>
</div>
${featHtml}
</div>
<p class="h-hero__note">${esc(heroNote)}</p>
</section>`;

  // ---------- 2. shop by category: V2's six tiles in menu bar order, each to its category page (Deals to /deals/); the
  // art is shell.mjs's CAT_ART, which the Shop mega menu's category links show too ----------
  const catTiles = must(site.menuBar, 'menuBar').map((label) => {
    const c = cats.find((x) => x.label === label);
    if (c) return { label, href: catPath(c), art: must(CAT_ART[c.slug], 'category art ' + c.slug) };
    if (/^deals$/i.test(label)) return { label, href: DEALS, art: 'g-jars' };
    throw new Error('home: menu bar label with no page: ' + label);
  });
  const catsHtml = `<section class="h-cats band band--void" aria-labelledby="h-cats-h">
<div class="wrap wrap--wide">
${head('Menu', 'Shop by <span class="accent">category</span>', 'h-cats-h')}
<ul class="h-cats__list" role="list">${catTiles.map((t) => `<li><a class="h-cat"${linkAttrs(t.href)}><span class="h-cat__media">${gimg(t.art, { alt: '', sizes: SIZES.cat })}</span><span class="h-cat__t">${esc(t.label)}${icon('arrow', 'h-cat__go')}</span></a></li>`).join('')}</ul>
</div>
</section>`;

  // ---------- 3. deals: one flush tile per site.json deal, to the products it covers (dealHref): the cut-out on a lit
  // pool on top, then the deal's own words ----------
  const dealsHtml = `<section class="h-deals band band--lit" aria-labelledby="h-deals-h">
<div class="wrap wrap--wide">
${head('Deals', 'Shop the <span class="accent">deals</span>', 'h-deals-h', `<a class="link-arrow h-top__link"${linkAttrs(promo.href)}>${esc(promo.cta)}${icon('arrow')}</a>`)}
<ul class="h-deals__list" role="list">${deals.map((d) => `<li><a class="h-deal"${linkAttrs(dealHref(ctx, d))}><span class="h-deal__art">${photo(ctx, must(DEAL_ART[d.id], 'deal art ' + d.id), { alt: '', cls: 'cut', sizes: SIZES.deal })}</span><span class="h-deal__body"><span class="h-deal__big">${esc(d.big)}</span><span class="h-deal__t">${esc(d.what)}</span></span></a></li>`).join('')}</ul>
</div>
</section>`;

  // ---------- 4. on the menu: one tab per category (site.categories order), each panel a row of the menu's own cards.
  // Without scripts the tab list stays hidden and every panel shows with its heading; menu.js shows the list, one panel
  // at a time, and keeps the panels' headings for screen readers only (.is-ready). Under the panels, outside them so it
  // shows with any tab and without scripts, the sample-menu note the menu pages print ----------
  const menuHtml = `<section class="h-menu band band--void" aria-labelledby="h-menu-h">
<div class="wrap wrap--wide">
${head('Products', 'On the <span class="accent">menu</span>', 'h-menu-h', `<a class="link-arrow h-top__link"${linkAttrs(SHOP)}>View the full menu${icon('arrow')}</a>`)}
<div class="h-tabs" data-tabs>
<div class="h-tabs__list" role="tablist" aria-label="Menu categories" hidden data-tabs-list>${cats.map((c, i) => `<button class="h-tab" type="button" role="tab" id="h-tab-${escA(c.slug)}" aria-controls="h-panel-${escA(c.slug)}" aria-selected="${i ? 'false' : 'true'}"${i ? ' tabindex="-1"' : ''}>${esc(c.label)}</button>`).join('')}</div>
${cats.map((c) => `<div class="h-tabs__panel" id="h-panel-${escA(c.slug)}" role="tabpanel" aria-labelledby="h-tab-${escA(c.slug)}">
${row(ctx, { id: 'home-' + c.slug, title: c.plural, all: catPath(c), allOf: c.plural, items: must(tabItems(m, c.slug), 'products in ' + c.slug), h: 'h3' })}
</div>`).join('\n')}
</div>
<p class="s-note m-note">${esc(SAMPLE_NOTE)}</p>
</div>
</section>`;

  // ---------- 5. brands on the menu: two flush tiles (the art inside, on top), hrefs and names from the ia "Brands"
  // group ----------
  const BRAND_ART = { "High 90's": 'high-90s-preroll-pack.webp', 'THC Design': 'crescendo-jar.webp' };
  const brandGroup = must((ia.nav || []).flatMap((n) => n.mega || []).find((g) => g.group === 'Brands'), 'the "Brands" group in ia.json');
  const brandsHtml = `<section class="h-brands band band--lit" aria-labelledby="h-brands-h">
<div class="wrap wrap--wide">
${head('Brands', 'Brands on the <span class="accent">menu</span>', 'h-brands-h')}
<ul class="h-brands__list" role="list">${must(brandGroup.links, 'brand links').map(([href, name]) => `<li><a class="h-brand"${linkAttrs(href)}><span class="h-brand__art">${photo(ctx, must(BRAND_ART[name], 'brand art ' + name), { alt: '', cls: 'cut', sizes: SIZES.brand })}</span><span class="h-brand__body"><span class="h-brand__name" aria-hidden="true">${esc(name)}</span><span class="h-brand__go">Shop ${esc(name)}${icon('arrow')}</span></span></a></li>`).join('')}</ul>
</div>
</section>`;

  // ---------- 6. rewards over V2's night plants: two flush panes, each with one button to its part of the rewards page
  // (the forms live there, not here) ----------
  const firstTitle = `${accentLast(fc.title.replace(/ off$/i, ''))} ${esc((fc.title.match(/ off$/i) || [''])[0].trim())}`.trim();
  const rewardsHtml = `<section class="h-rewards band band--rose" aria-labelledby="h-rewards-h">
<div class="band__clip" aria-hidden="true">${photo(ctx, 'plants-night.webp', { alt: '', cls: 'band__bg h-rewards__ground', sizes: '100vw' })}<span class="band__veil h-rewards__veil"></span></div>
<div class="wrap wrap--wide">
${head('Offers', `<span class="accent--rose">${esc(navLabel(REWARDS) || 'Rewards')}</span>`, 'h-rewards-h')}
<ul class="h-rewards__list" role="list">
<li class="h-reward h-reward--ref"><span class="h-reward__ico" aria-hidden="true">${icon('gift')}</span><h3 class="display h-reward__h">${must(ref.titleLines, 'referral title lines').map((l) => `<span class="h-reward__line">${esc(l)}</span>`).join(' ')}</h3><a class="btn btn--sun h-reward__btn"${linkAttrs(REWARDS + '#join')}>${esc(must(ref.button, 'referral button'))}</a></li>
<li class="h-reward h-reward--first"><span class="h-reward__ico" aria-hidden="true">${icon('user')}</span><p class="kicker">${esc(fc.sub)}</p><h3 class="display h-reward__h">${firstTitle}</h3><a class="btn btn--sun h-reward__btn"${linkAttrs(REWARDS + '#first-customer')}>Get the offer</a></li>
</ul>
</div>
</section>`;

  // ---------- 7. visit: the store card (store.mjs): storefront photo with its note, status, facts, steps, two buttons ----------
  const visitHtml = `<section class="h-visit band band--void" aria-labelledby="h-visit-h">
<div class="wrap wrap--wide">
${cardHtml(ctx, { id: 'h-visit-h', kick: 'Visit us', title: `Pick up at <span class="accent">${esc(site.name)}</span>`, ctas: [['/contact/', 'Visit us', 'btn--sun'], [cta.href, cta.label, 'btn--glass']], sizes: SIZES.visit })}
</div>
</section>`;

  // ---------- 8. guides: three ia.blogPosts (the first of each blog category, preferring non-menu pages, then the
  // next posts in ia order until there are three) ----------
  const catLabelOf = (slug) => must(ia.blogCategories.find((bc) => bc.slug === slug), 'blog category ' + slug).label;
  const firsts = ia.blogCategories.map((bc) => {
    const inCat = ia.blogPosts.filter((p) => p.cat === bc.slug);
    return inCat.find((p) => !p.href.startsWith(SHOP)) || must(inCat[0], 'blog post in ' + bc.slug);
  });
  const picked = [...firsts, ...ia.blogPosts.filter((p) => !firsts.includes(p))].slice(0, 3);
  const posts = picked.map((p) => ({ ...p, catLabel: catLabelOf(p.cat) }));
  if (posts.length !== 3) throw new Error('home: expected 3 guides, got ' + posts.length);
  const postTitle = (p) => {
    const c = cats.find((x) => p.href === catPath(x));
    return c ? c.label + ' guide' : must(iaLabel(p.href), 'ia label for ' + p.href);
  };
  const guidesHtml = `<section class="h-guides band band--lit" aria-labelledby="h-guides-h">
<div class="wrap wrap--wide">
${head(iaLabel('/blog/') || 'Blog', 'Guides', 'h-guides-h', `<a class="link-arrow h-top__link"${linkAttrs('/blog/')}>Read the blog${icon('arrow')}</a>`)}
<ul class="h-guides__list" role="list">${posts.map((p) => `<li><a class="h-guide"${linkAttrs(p.href)}><span class="h-guide__media">${gimg(p.image, { alt: '', sizes: SIZES.guide })}</span><span class="h-guide__body"><span class="h-guide__cat">${esc(p.catLabel)}</span><span class="h-guide__t">${esc(postTitle(p))}</span><span class="h-guide__go">Read${icon('arrow')}</span></span></a></li>`).join('')}</ul>
</div>
</section>`;

  const main = [heroHtml, catsHtml, dealsHtml, menuHtml, brandsHtml, rewardsHtml, visitHtml, guidesHtml].join('\n');

  const title = `${site.name} | ${tag[0]}: ${tag[1]}, ${tag[2]}`;
  const description = `${site.name}, ${tag[0].toLowerCase()}: ${tag[1].toLowerCase()} and ${tag[2].toLowerCase()}. ${pick.label} ${pick.value}. ${cats.map((c) => c.label).join(', ')}.`;
  const og = { 'og:title': title, 'og:description': description, 'og:url': absUrl(ctx, '/'), 'og:type': 'website', 'og:site_name': site.name };
  if (hasGenerated('g-hero-bud')) og['og:image'] = ctx.site.origin + imgUrl('g-hero-bud', 1200);
  return [{
    path: '/',
    html: page({
      ctx, path: '/', title, description, canonical: absUrl(ctx, '/'), og,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: absUrl(ctx, '/') }],
      bodyClass: 'is-home', main,
    }),
  }];
}
