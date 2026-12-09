// store.mjs - the store's facts as page parts (pick-up status, facts, steps, storefront photo, store card, store panel).
// Every word comes from ctx.site / ctx.ia; the status words are built from the parsed hours, never typed in. A fact that
// keeps these parts honest (the profile's address and phone, the storefront note and alt, the photo ID law) stops the
// build when it is missing, as the hours do, instead of rendering an empty spot.
// Imports util.mjs, shell.mjs (icon) only; pages.mjs and home.mjs import this file.
import { esc, escA, photo, linkAttrs } from './util.mjs';
import { icon } from './shell.mjs';

const HOURS_RE = /^(\d{1,2}) (AM|PM) - (\d{1,2}) (AM|PM)$/;

// a text these parts cannot do without: a clear build error when it is missing or empty
function need(v, what, why) {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`store.mjs: ${what} is required (${why})`);
  return v;
}

// The site.json caLaw fact (general facts, then the medical card's) whose text matches re; the build stops when none
// does, so a reordered or reworded list never makes a page quote the wrong law. Shared with pages.mjs.
export function law(ctx, re) {
  const all = [...ctx.site.caLaw.facts, ...ctx.site.caLaw.mmic];
  const f = all.find((x) => re.test(x.text));
  if (!f) throw new Error('store.mjs: no site.json caLaw fact matches ' + re);
  return f;
}

const minutesOf = (h, ap) => {
  const n = Number(h);
  if (n < 1 || n > 12) throw new Error('store.mjs: hour out of range in site.hours.pickup.value: ' + h);
  return (n % 12) * 60 + (ap === 'PM' ? 720 : 0);
};

// Parses site.hours.pickup into minutes since midnight. Throws on any other shape, an overnight span or no time zone.
export function pickup(ctx) {
  const p = ctx.site.hours.pickup;
  const m = HOURS_RE.exec(String(p.value));
  if (!m) throw new Error('store.mjs: site.hours.pickup.value must look like "8 AM - 10 PM", got "' + p.value + '"');
  const open = minutesOf(m[1], m[2]);
  const close = minutesOf(m[3], m[4]);
  if (close <= open) throw new Error('store.mjs: site.hours.pickup.value must end after it starts (no overnight spans)');
  if (!p.timeZone) throw new Error('store.mjs: site.hours.pickup.timeZone is required (the status is never worked out in the device zone)');
  return { label: p.label, value: p.value, from: m[1] + ' ' + m[2], to: m[3] + ' ' + m[4], open, close, tz: p.timeZone };
}

export function statusHtml(ctx, { cls = '', tag = 'p' } = {}) {
  const k = pickup(ctx);
  return `<${tag} class="store-status${cls ? ' ' + escA(cls) : ''}" data-store-status data-open-at="${k.open}" data-close-at="${k.close}" data-tz="${escA(k.tz)}" data-t-open="${escA('Open for pick-up until ' + k.to)}" data-t-closed="${escA('Closed now · pick-up from ' + k.from)}"><span class="store-status__dot" aria-hidden="true"></span><span data-store-status-t>${esc(k.label + ' ' + k.value)}</span></${tag}>`;
}

export function factsHtml(ctx, { cls = '' } = {}) {
  const k = pickup(ctx);
  // the Google Business Profile's address and phone (CLIENT, 2026-12-09), the phone as a tap-to-call link
  const c = ctx.site.contact || {};
  const why = "every store-facts list shows the profile's address and phone";
  const address = esc(need((c.address || {}).line, 'site.contact.address.line', why));
  const ph = c.phone || {};
  const phone = `<a class="store-facts__tel"${linkAttrs('tel:' + need(ph.tel, 'site.contact.phone.tel', why).trim())}>${esc(need(ph.display, 'site.contact.phone.display', why))}</a>`;
  const row = (t, d) => `<div class="store-facts__row"><dt>${esc(t)}</dt><dd>${d}</dd></div>`;
  return `<dl class="store-facts${cls ? ' ' + escA(cls) : ''}">${row(k.label + ' hours', esc(k.value))}${row('Address', address)}${row('Phone', phone)}</dl>`;
}

export function stepsHtml(ctx, { cls = '' } = {}) {
  const k = pickup(ctx);
  const li = (t, d) => `<li class="store-steps__item"><strong class="store-steps__t">${esc(t)}</strong><span class="store-steps__d">${esc(d)}</span></li>`;
  return `<ol class="store-steps${cls ? ' ' + escA(cls) : ''}">${li('Order ahead', 'Choose your products on the menu.')}${li('Pick up in store', k.label + ' ' + k.value + '.')}${li('Bring a valid photo ID', law(ctx, /\bphoto ID\b/i).text)}</ol>`;
}

export function photoHtml(ctx, { sizes, cls = '', eager = false } = {}) {
  const sf = ctx.site.storefront || {};
  const why = 'the placeholder storefront photo is never shown without its note and alt';
  const alt = need(sf.alt, 'site.storefront.alt', why);
  const note = need(sf.note, 'site.storefront.note', why);
  return `<figure class="store-photo${cls ? ' ' + escA(cls) : ''}">${photo(ctx, sf.photo, { alt, sizes, eager })}<figcaption class="store-photo__note">${esc(note)}</figcaption></figure>`;
}

// ctas: [[href, label, cls], ...]; title is trusted HTML.
export function cardHtml(ctx, { id, h = 'h2', kick, title, steps = true, ctas = [], sizes, cls = '' } = {}) {
  const buttons = ctas.length
    ? `<div class="btn-row store-card__ctas">${ctas.map(([href, label, c]) => `<a class="btn ${escA(c || 'btn--glass')}"${linkAttrs(href)}>${esc(label)}</a>`).join('')}</div>`
    : '';
  return `<div class="store-card${cls ? ' ' + escA(cls) : ''}">${photoHtml(ctx, { sizes })}<div class="store-card__body">${kick ? `<p class="kicker">${esc(kick)}</p>` : ''}<${h} class="display store-card__h"${id ? ` id="${escA(id)}"` : ''}>${title}</${h}>${statusHtml(ctx)}${factsHtml(ctx)}${steps ? stepsHtml(ctx) : ''}${buttons}</div></div>`;
}

export function panelHtml(ctx) {
  const u = ctx.ia.utility.pickup;
  const cta = ctx.ia.cta;
  return `<dialog class="m-panel m-panel--mid store-panel" id="m-store" aria-labelledby="m-store-h">
<div class="m-panel__head"><h2 class="m-panel__h" id="m-store-h">${esc(u.label)} ${esc(u.value)}</h2><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close</span></button></div>
<div class="m-panel__body">${photoHtml(ctx, { sizes: '(min-width: 760px) 520px, 100vw' })}${statusHtml(ctx)}${factsHtml(ctx)}</div>
<div class="m-panel__foot store-panel__foot"><a class="btn btn--glass"${linkAttrs('/contact/')}>Visit us</a><a class="btn btn--sun"${linkAttrs(cta.href)}>${esc(cta.label)}</a></div>
</dialog>`;
}
