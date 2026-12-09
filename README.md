# High Grade - redesign pitch with a Blaze-style menu

A static, platform-free redesign concept for **High Grade**, a storefront cannabis dispensary: order ahead, pick up in
store. This is the [High Grade redesign pitch](https://github.com/mikko-creator/highgrade-redesign) with two changes: its
menu now follows the layout of the Blaze online store, as a demo, and it no longer offers delivery.

**High Grade does not deliver** (the owner, 2026-12-07). The brand mockup the pitch started from was laid out as a delivery
service, so its delivery wording, delivery hours, delivery areas and area pages were taken out. `src/build.mjs` stops
the build if any built file says or suggests delivery.

- **Preview (noindex):** https://sgen-sites.github.io/highgrade-redesign-blaze-v3/
- **The menu:** https://sgen-sites.github.io/highgrade-redesign-blaze-v3/shop/
- **Version:** this is V3 (8 Dec 2026), laid out like a storefront dispensary site: a store bar with the pick-up status
  on every page, a shop-first home page (featured products, categories, deals, the menu in tabs, brands, the store
  card) and a "Visit us" page. Revised 9 Dec 2026 with the client's revisions: the Google Business Profile's name,
  address and phone (the home headline is that name), rewards as a sign-up, the first-customer and refer-a-friend
  offers on Deals, a cookie bar and the privacy policy. V2 stays as it was in
  [SGEN-Sites/highgrade-redesign-blaze-v2](https://github.com/SGEN-Sites/highgrade-redesign-blaze-v2), V1 in
  [SGEN-Sites/highgrade-redesign-blaze](https://github.com/SGEN-Sites/highgrade-redesign-blaze).
- **Design:** "NOIR PLATINUM" - glassmorphism x tenebrism on High Grade's brand (the raised platinum HIGH GRADE logo,
  black, white, platinum `#d3d6db`, pinks, NATS / Poppins / Montserrat). Near-black grounds carved by one platinum key
  light, smoked glass panes whose edges catch that light, product cut-outs and still lifes crossing section edges for
  depth, scroll-through reveals, parallax and hover light sweeps. See [docs/DESIGN.md](docs/DESIGN.md).
- **Architecture:** the page types and URL patterns of a large multi-state dispensary operator's site, carrying the
  content of the brand mockup this pitch started from. V3 arranges the header, the footer and the home page the way
  storefront dispensary sites do: store bar, shop-first navigation (Shop, Deals, Rewards, Events, Learn, Visit us),
  a footer with the Rewards sign-up and the store's column.
- **Imagery:** the High Grade logo, the product photos and brand art from the mockup, plus AI-generated illustrative
  stills and one motion loop ([docs/MEDIA.md](docs/MEDIA.md)).

## The menu

The order of things is Blaze's; the look, the words and the pictures are High Grade's.

- **Menu page:** pick-up bar (where and when an order is picked up), announcement, offers banner, category tiles, Sort and
  Filter, "Recommended", one row per category, brands.
- **Category pages:** category pills, format pills, Sort and Filter, the product grid, then the short guide.
- **Product pages** (36): picture with zoom, THC / CBD / type, price with its deal, quantity, "Add to cart", more products.
- **Everywhere:** a cart panel from the right and a search panel from the top.

**It is a demo. Nothing is connected to Blaze or to a point of sale, and nothing can be ordered.** No Blaze code, logo, data
or picture is used. Filters, sorting, search and the cart work in the browser; "Checkout" only says that the cart is not
connected.

| Products | What is real | What is a placeholder |
|---|---|---|
| Watermelon Sherbert, Crescendo | name, pack photo, price and deal (from the brand mockup); Crescendo's THC and CBD (from its printed label) | nothing |
| High Fives Strawberry Pre-Rolls | pack photo (from the brand mockup) and the deal | the price |
| the 33 products of brands called "Sample ..." | the deals that apply to them | name, pack, price, THC and CBD |

All of it is in `src/content/menu.json`, which a live menu feed would replace. `docs/DESIGN.md` has the menu's rules and
`tools/sample-packs/` the drawn packs.

## What is in the pitch

Home; Shop (the menu), five category pages and 36 product pages; Deals (the menu's deals, plus the first-customer and
refer-a-friend offers); Rewards (the sign-up: name, email and ZIP code); blog hub; medical card and California law pages
(official sources linked); About, Visit us (pick-up hours, how pick-up works and a message form), FAQ, Events, Careers;
the privacy policy and two legal placeholders (Terms & Conditions, Disclaimer); site map; 404. 61 pages in all.

Every page has a cookie bar. On a first visit it comes up after the 21+ question and asks for **Accept** or **Essential
only**; **Cookie settings**, in the footer and in the privacy policy, brings it back. The site sets no cookies and runs no
analytics today: the choice is kept in the browser so analytics, if added later, runs only after Accept.

Every form on the preview is a demo and sends nothing. The business name, address and phone are the store's Google
Business Profile's (2026-12-09; the home page's headline is that name). Pick-up hours (the profile lists none yet; the
open or closed status assumes 8 AM - 10 PM on every day in California time), the licence number, the offers, Terms &
Conditions and the Disclaimer are to be confirmed with High Grade before launch, and the storefront picture is a
placeholder until the store's own photo arrives. The privacy policy is written to the site as built and is for counsel
to review.

## Build

Node 18+ and `cwebp` on PATH; no npm dependencies.

```bash
node src/build.mjs            # -> dist/
node tools/serve.mjs --root dist --port 8080 --not-found 404.html
node tools/link-check.mjs --dir dist                        # every internal link and #anchor
node tools/menu-check.mjs --base http://127.0.0.1:8080      # drives the menu in headless Chrome (Node 22+)
node tools/v3-check.mjs --base http://127.0.0.1:8080        # V3's acceptance checks, every group (browser: Node 22+)
node tools/v3-check.mjs --only unit,setup,chrome,home,contact   # the same without a server: the static groups
node tools/v3-revisions-check.mjs --base http://127.0.0.1:8080  # the 2026-12-09 revisions, rendered checks too
```

`src/content/site.json` holds every brand fact with the place in the mockup it came from; `src/content/menu.json` the
demo menu; `src/content/ia.json` the navigation, mega menus and footer; templates are in `src/theme/` (the menu:
`menu.mjs` and `shop.mjs`), styles in `src/styles/` (`menu.css`), scripts in `src/scripts/` (`menu.js`).

## Publish

`tools/publish.sh` is V3's publish gate. From a clean, committed workspace it builds, runs the link check and
v3-check's static groups, makes the two public copies (this repo on `main`, the noindex Pages preview on `gh-pages`),
scans both copies and the commit message for keys and for the private residue word lists, checks that the preview is
noindex, then commits both copies and pushes them. Every gate fails closed.

```bash
KEYS_DIR=<folder outside the project holding fal.key> bash tools/publish.sh "<commit message>"
```

- `KEYS_DIR` (a folder outside the project holding `fal.key`) or `FAL_KEY_SCAN` (the fal key itself): one is required.
- `HF_KEY`: the Higgsfield key, scanned for when it is set.
- The residue word lists stay in `tmp/` and are never published. `tmp/v3/residue.json` and `tmp/v3/residue-allow.json`
  are required, and so is the V1/V2 list `tmp/residue.json`, unless `WAIVE_V12_LIST=1` is set: the run then prints a
  loud waiver, and the operator must have read the new words against the previous version's public copies.
- `PUBLISH_NO_PUSH=1`: commit both copies, print what would be pushed, and push nothing.
