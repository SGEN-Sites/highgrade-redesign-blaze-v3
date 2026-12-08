# Design system: "Noir Platinum"

A redesign for High Grade: its brand (the raised platinum HIGH GRADE logo, black, white, platinum `#d3d6db`, the
pinks `#edb6c2` / `#e28197`, red `#bc2426` for discount numbers; NATS, Poppins and Montserrat) set in a
glassmorphism x tenebrism look, on the information architecture of a large multi-state dispensary operator's site.

Platinum replaced an earlier gold palette one for one at the same luminance (`tmp/hg/platinum-css.mjs` in the
workspace), so every contrast ratio stayed where it was. The token names (`--sun`, `--gold`, `.band--sun`,
`.glass--sun`) were kept.

## Grounds and light (back plane)

- Near-black grounds (`--ink-0` to `--ink-2`). Each section is lit by ONE key light in platinum: a radial pool placed
  with `--lx` / `--ly`, a raking beam, a deep vignette and fine grain.
- `.band` is a section; `.band--void` (calm black), `.band--lit` (one pool), `.band--beam` (a beam across), `.band--rose`
  (a pink counter-light for rewards), `.band--sun` (the one platinum "lights on" band per page, black text).
- Backdrops (photos, generated stills, video) sit in `.band__clip`, so protruding art can cross a band's edge while
  backdrops stay clipped. Light never sits under body text.

## Glass (mid plane)

- `.glass` is a smoked pane (blur + saturation) over something varied: a light pool, a photo, video.
- `.glass--lit`: the top-left edge catches the key light (a gradient hairline drawn as a border).
- `.glass--sun` (offers) and `.glass--rose` (rewards) are tinted panes; `.glass--strong` carries body text;
  `.glass--lift` lifts on hover while a light sheen sweeps across it.
- The header frosts on its own pseudo-element, so the mega menus can blur what is behind them.
- Phones (720 px and below): panes become opaque smoked fills without a live blur, which is costly on phone graphics
  chips; the lit edges and tints stay. The header bar, the age gate and the home hero's promo pane keep their blur.

## Depth (front plane)

- Cut-out product art (`.cut`) carries a drop shadow and a platinum rim light from the key-light side.
- Generated still lifes shot on black blend into the grounds with `.screen`.
- `.protrude` objects cross section seams; at most one or two per screen, smaller on phones, never sideways overflow.
- Scroll parallax (`[data-depth]`), pointer tilt (`[data-tilt]`) and a key light that follows the pointer
  (`[data-spot]`) add depth on desktop.

## Type

- NATS, always uppercase, set big and tight for display (`.display`, `.display--mega` once per page); one accent per
  heading at most (`.accent` platinum, `.accent--rose`, or an outlined word `.outline`).
- Poppins for UI: kickers in spaced caps (`.kicker`, no leading tick), buttons, nav, prices.
- Montserrat for body copy at 16 px, line height 1.65; `.lede` for intros, `.prose` for long text.

## Components

Buttons (`.btn--sun` platinum with black text, `.btn--glass`, `.btn--ghost`, a light sweep on hover), `.link-arrow`,
`.chip`, `.stat`, `.faq` (details / summary), `.crumbs`, `.demo-form`. The product card is the menu's own `.m-card`
(below). Every preview form is a demo: it never posts anywhere and says so.

## The menu

The layout is the Blaze online store's; the look is this system. Templates `src/theme/menu.mjs` and `shop.mjs`, styles
`src/styles/menu.css` (prefix `m-`), behaviour `src/scripts/menu.js`, products `src/content/menu.json`.

- **Order on the menu page:** pick-up bar (High Grade is a storefront and does not deliver: the bar says where and when
  an order is picked up, nothing to choose), announcement, offers banner (never moves by itself), category tiles,
  Sort + Filter, "Recommended", one sideways row per category, brands. Category pages swap the tiles for pills and the rows
  for a grid. Filter opens from the left, the cart from the right, search from the top.
- **Colour has one job each:** platinum fills what is chosen and what adds to the cart; ember is for "% off" only; rose
  marks counts and savings. Sativa, indica and hybrid are told apart by shape (sun, moon, half and half), not by colour.
- **Cards** are flat, with no blur and no reveal animation, so a long list stays quick: deal and type on top, pack on one
  shared base line, THC / CBD, brand, name, size, price, round cart button.
- **Phones:** two cards to a row; Sort and Filter float above the bottom edge while the list is on screen; on a product page
  the quantity and "Add to cart" stay at the bottom until their own place is reached.
- **Sort and filters are in the address** (`/shop/?type=sativa&order=price`), so a list can be shared.
- **Without JavaScript** every product, price and link is still there; the controls that need a script are not shown.
- **Prices are checked by the build:** the two mockup products take theirs from `site.json`, the deals are applied to all,
  and a product with a missing picture, brand or price stops the build.

## V3: the storefront structure

V3 (8 Dec 2026, its own repo and preview link) puts shopping first and keeps the store's facts one tap away on every
page. The look above is unchanged.

- **The store's facts live in one place,** `src/content/site.json` (pick-up hours, address, phone, time zone, the
  storefront picture). `src/theme/store.mjs` turns them into page parts: the live status, the facts list, the three
  pick-up steps, the storefront photo, the store card and the store panel. The status words are built from the parsed
  hours, never typed in, and worked out in the store's time zone, not the visitor's. The address and phone read "To be
  confirmed" until the owner confirms them; the storefront picture is a placeholder and always shows its note and a
  placeholder alt text.
- **Header, top to bottom:** a one-line promo bar; the store bar (the live pick-up status and "Pick up at High Grade",
  which opens the store panel, plus Deals, Rewards and My account from 1024 px; phones keep the status and a chevron);
  the main bar (Shop and Learn mega menus, Deals, Rewards, Events, Visit us, Order now).
- **Footer:** the insider sign-up card (Rewards and Events carry their own sign-up instead), a store column with the
  live status and facts, the link columns, the wordmark.
- **Home page order:** hero (the kicker, tagline and two buttons on the left, and one row along its foot with the two featured products and one deal), shop by category (six
  tiles), deals, on the menu (one tab per category, each a sideways row of the menu's own cards; without JavaScript
  every row shows with its heading), brands on the menu, rewards, the store card, guides.
- **Home hero backdrop:** the storefront placeholder made to look like night (asked for 2026-12-08), a still image
  (no video, so no pause button). `tools/night-storefront.py` grades the placeholder; it uses no AI and redraws
  nothing. The lit sign and the shop's lights keep their brightness while everything else goes dark and cool.
  Desktop: the picture stands on its foot under V2's scrim and key-light pool. On wide screens the top is cropped only
  so far that the sign stays whole. Phones: the picture is a window at the top, the sign centred above the copy,
  fading into the page behind the buttons. It is still the placeholder, so its note is in the hero (top right on
  desktop, at the top on phones).
- **Home hero row:** the kicker, tagline and two buttons sit on the left under the lit sign. One row runs along the
  hero's foot: the two featured products and one deal (the first deal that neither product's sale price already
  shows), no arrows or dots. Desktop shows all three cards in view; phones and tablets (up to about 1100 px wide) scroll
  the row sideways, the next card peeking in.
- **Visit us (`/contact/`):** hero (Order now, Send a message), the store card (photo, status, facts, pick-up steps) and
  the message form, a demo that never sends.
- **Rows:** the previous and next buttons sit in the row's heading, before "View all", from 1024 px, never over a card.
- **Buttons of one group share one width** (the widest label's) and stack at full width on phones.

## Motion

Scroll reveals (fade-up with the light coming on, staggered), parallax, tilt, the pointer-follow key light, mega menus
with hover intent, a continuous fast light sweep across the footer wordmark, HIGH GRADE set on one line (a band crosses
it every 2 s; paused while off screen). No V3 page has a marquee or an auto-rotating strip: the promo line is static,
and the home page's card rows move only when asked. All of it stops under
`prefers-reduced-motion: reduce`, and every revealed element is visible without JavaScript.

## Accessibility

One `<h1>` per page, landmarks, real links and buttons, a visible platinum focus ring, alt text, text contrast of at
least 4.5:1 (hero text sits straight on a dark ground with a local scrim, not on a glass box), 44 px tap targets on
phones, no visible text under 13 px. Navigation: every destination is reachable from the desktop bar from 1024 px up
(mega menus with image cards); below 1024 px a drawer with a focus loop, closed with Esc. The 21+ question is asked
once and remembered; it never blocks the page without JavaScript.
