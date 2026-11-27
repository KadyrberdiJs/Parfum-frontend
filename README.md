# Gladius storefront

Customer-facing shop for **Gladius** — original fragrances refilled by the millilitre into Gladius bottles,
with paid gift wrapping. React 19 + TypeScript + Vite; talks to the NestJS API in `../perfume`.

## Run it

```bash
# API (in ../perfume): apply migrations, seed sample content, start
yarn prisma migrate deploy
SEED_ADMIN_PASSWORD='choose-a-password' yarn seed   # creates the "gladius" super admin if no admin exists
yarn start:dev                                      # http://localhost:4001

# Storefront (here)
yarn dev                                            # http://localhost:5173
API_TARGET=http://localhost:4101 yarn dev           # point at another API
```

The dev server proxies `/api/*` and `/uploads/*` to the API, so the browser sees one origin: the guest-bag
cookie works and no CORS setup is needed. In production, serve `dist/` and the API behind the same domain
(or set `CART_ALLOWED_ORIGINS` on the API).

## Structure

```
src/
  lib/        api client (auth retry, X-Cart-Request), router (History API), formatting, API types
  state/      auth, bag (cart), saved fragrances, site content (landing page, categories, collections)
  components/ header + announcement bar, menu, search, bag drawer, footer, product card, logo, bottle art
  components/home/  one component per landing-page section type
  pages/      home, shop, product, checkout, thank-you, account
```

No router package: the registry was unreachable when this was built, and `lib/router.tsx` covers what the
shop needs (links, params, query strings, `/#anchor` scrolling).

## Everything on the landing page comes from the API

`GET /home` returns announcements, ordered sections and the gift packages. Editors (SUPER_ADMIN) change it with:

| What | Endpoint |
| --- | --- |
| Whole page for editing (incl. inactive) | `GET /home/manage` |
| Add / edit / delete a section | `POST /home/sections`, `PATCH /home/sections/:id`, `DELETE /home/sections/:id` |
| Reorder sections | `PATCH /home/sections/order` `{ ids }` |
| Section picture | `PUT /home/sections/:id/image` (multipart `image`), `DELETE` same |
| Add / edit / delete slides, tabs, tiles | `POST /home/sections/:id/items`, `PATCH /home/items/:id`, `DELETE /home/items/:id` |
| Item pictures (slide shows two) | `PUT /home/items/:id/images/primary\|secondary`, `DELETE` same |
| Top bar messages | `POST /home/announcements`, `PATCH`/`DELETE /home/announcements/:id` |
| Collections ("Perfumes for Winter") | `POST /collections`, `PATCH /collections/:id`, `PUT /collections/:id/products` `{ productIds }` |
| Gift packages | `POST /gift-packages`, `PATCH /gift-packages/:id`, `PUT /gift-packages/:id/image` |

Section types and what they show:

- `HERO` — slides (eyebrow, title, link, one or two pictures), auto-advancing with pause.
- `PRODUCT_TABS` — title, text, link; each item is a tab pointing at a category or collection (4 products).
- `TILES` — picture tiles with eyebrow, title and link.
- `FEATURED` — picture + a **category or collection** whose products fill the carousel: pick the image and
  e.g. the "Perfumes for Winter" collection, set the title and button.
- `EDITORIAL` — title, text, picture with caption (eyebrow), link.
- `GIFTS` — like editorial, followed by the active gift packages; it is the page's `#gift` anchor.
- `SERVICES` — short blurbs; eyebrow names an icon (`refill`, `phone`, `instagram`, `gift`, `truck`).

Links accept a site path (`/shop?collection=perfumes-for-winter`) or an `https://` URL.

## Products

Each perfume has its own price per size: variants of 10, 20, 30 and 50 ml with their own price. The product
page shows the price per ml, the Gladius bottle each size comes in, and disables sizes there is not enough
perfume left for. Product photos should show the **original bottle**; the illustrated Gladius bottle with the
fragrance name appears next to it (and stands in when a product has no photo yet).

Shop filters map to `GET /products?category=&collection=&q=&sort=newest|price_asc|price_desc|name&ids=`.

## Gift wrapping

Chosen at checkout: `POST /orders` accepts `giftPackageId`, `giftRecipient` (label name) and `giftMessage`
(card). The order keeps a snapshot of the package name and fee; the fee is part of the order total.

## Known follow-ups

- The refresh token is stored in `localStorage`; an httpOnly cookie set by the API would be safer.
- Order status updates are fetched on page load; the API's socket gateway could push them live.
- Fonts load from Google Fonts with system fallbacks (Optima/Georgia) if blocked.
