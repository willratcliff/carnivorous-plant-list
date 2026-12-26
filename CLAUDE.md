# Will's Carnivorous Plants — Project Guide

## Purpose

Static single-page website for selling carnivorous plants grown by an evolutionary biologist.
Hosted on GitHub Pages at: https://willratcliff.github.io/carnivorous-plants-list

The site lists current inventory with photos, tiered pricing, and contact links.
It is shared on social media (Instagram, Facebook, Reddit) and links to the eBay store.

## Workflow

This project is regularly updated via Claude Code. Common tasks include:

- **Adding/removing plants** — edit `plants.js`
- **Updating prices or descriptions** — edit `plants.js`
- **Adding photos** — convert HEIC to JPG using `sips`, drop into `images/`, reference in `plants.js`
- **Marking plants sold** — change `status` to `"sold"` in `plants.js`
- **Committing and pushing** — commit via Claude Code, push via GitHub Desktop

Other pages: `care.html` (care guide), `dormancy.html` (dormancy essay), `nutricote.html`
(trap-feeding method), `games/index.html` (the games page, at phamcliff.com/games),
`game/index.html` (Phamcliff Farm Stand, a farm game, at phamcliff.com/game),
`bog-appetit/` (Bog Appétit!, a party game, at phamcliff.com/bog-appetit).
The Reviews and Trading pages were removed in September 2026.

After changes are committed, the user pushes via **GitHub Desktop**.
GitHub Pages redeploys automatically within ~30 seconds of a push.

## File Structure

```
index.html        — page structure, section/jump-bar rendering, modal + cart JS (rarely needs editing)
style.css         — all styling; design tokens live in :root at the top (rarely needs editing)
plants.js         — ALL inventory data lives here (edit this to update the site)
sales.js          — time-boxed promotions, discount codes, and the EXPERIMENT toggle
apps-script.gs    — Google Apps Script the cart posts to (emails + experiment sheet); redeploy after edits
experiment/       — flytrap citizen-science tracker (README + gitignored participants.csv)
games/            — games page (phamcliff.com/games): one cover per game, linking to game/ and bog-appetit/. The nav on
                    every page has a single "Games" link here. To add a game, copy an <article class="cover ...">.
                    farm-stand.jpg is a picture of the farm game; the Bog cover uses bog-appetit/hero.jpg and
                    shrikhand.woff2, so keep those two names. preview.jpg is the link-share image.
bog-appetit/      — Bog Appétit! party game, built from its own source (see its README). A new build replaces
                    bog-appetit/index.html, so check afterwards that its nav has the single "Games" link.
game/index.html   — Phamcliff Farm Stand game (phamcliff.com/game); site header/nav/footer wrap a self-contained
                    #hh-game block (its own CSS, JS and localStorage save). Links use ../ paths. No shipping or
                    sale banners on this page, so sales.js is not loaded. Nav links to games/.
images/           — full-size plant photos (JPG, 1200px wide) used in the detail modal
images/thumbs/    — 700px card thumbnails, same filenames (regenerate when adding a photo)
CLAUDE.md         — this file
```

## plants.js Format

```javascript
{
  name:        "Common Name",
  species:     "Genus species 'Clone'",
  category:    "flytrap",   // cephalotus | flytrap | drosera | pinguicula | nepenthes | oddities | supplies
  price:       { small: "$10", medium: "$15", large: "$20", specimen: "Inquire" },
  description: "Short description shown on card and in modal.",
  image:       "images/main-photo.jpg",   // card thumbnail
  images: [                               // modal gallery (empty [] = just shows main image)
    { label: "Small",    file: "images/plant-small.jpg" },
    { label: "Medium",   file: "images/plant-medium.jpg" },
    { label: "Large",    file: "images/plant-large.jpg" },
    { label: "Specimen", file: "images/plant-specimen.jpg" },
    // optional per photo: fit: "contain" shows the whole frame in the modal (tall shots) instead of cropping
  ],
  status: "available",  // available | limited | sold | new | unavailable | comingsoon
                        // comingsoon: teal "Coming soon" badge, price shown, no Add to Cart, kept out of reward/kit pickers
  justAdded: "2026-10-24",  // optional: "Just added" badge + top of section + chip count, auto-expires after 30 days
  noReward: true,          // optional: keep out of the $50+ free small flytrap/ping dropdown
},
```

## Photo Workflow

1. Take photos, transfer to Mac (likely as HEIC from iPhone)
2. Convert and resize with sips:
   ```
   sips -s format jpeg --resampleWidth 1200 "input.HEIC" --out "images/output.jpg"
   ```
3. Generate the card thumbnail (same filename, in `images/thumbs/`):
   ```
   sips -s format jpeg -s formatOptions 78 --resampleWidth 700 "images/output.jpg" --out "images/thumbs/output.jpg"
   ```
   Cards fall back to the full-size photo if the thumb is missing, so this is a perf nicety, not a blocker.
4. Add the image path to `plants.js` (always the `images/` path; the code derives the thumb path)

Card videos (`video:` field) should be re-encoded before committing so they stay under ~2 MB:
```
ffmpeg -i input.mp4 -vf "scale=540:-2" -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart -an images/output.mp4
```
The card shows the plant's `image` as a poster and only loads the video once the card scrolls into view.

## Sale Page Layout

The sale page groups cards into sections by `category`. Section titles, order, and
jump-bar chip labels are defined in the `SECTIONS` array near the top of the inline
script in `index.html`. Plants with an unknown or missing category land in a trailing
"Other" section, so a typo never hides a listing. On phones (≤640px) every section
except the first starts collapsed; tapping a section header or a jump chip expands it.

## Contact Info on Site

- Email: will@phamcliff.com
- Instagram: @willhascoolplants
- Facebook: https://www.facebook.com/profile.php?id=61586990360469
- Reddit: u/Berberis — https://www.reddit.com/user/Berberis/
- eBay: thepitcherpeople — https://www.ebay.com/usr/thepitcherpeople

## Order Rewards and the Frost Bonus

The cart's Order Rewards section stacks three tiers; picks are written into the
order email under "Order Rewards" (no Apps Script change needed):

- **Frost bonus (OFF since Nov 17 2026):** a free *Utricularia calycifida*
  or *Stylidium debile* with every order, or "No thanks". Required pick in the cart
  while on. Driven by `window.FROST_BONUS` in `sales.js`, which also adds the
  "Until the first frost" line to the Order Rewards banner on every page.
  **Turn it on/off:** `active: true/false` (or set `ends` to an ISO date with offset).
- **$50+:** a free small flytrap or ping. The dropdown lists every available plant
  with a `small` price in `plants.js` (so Pinguicula count), except entries
  marked `noReward: true` (pricier or low-stock plants; as of Oct 24 2026: El Lobo,
  Leilani, Johanna, cyclosecta, emarginata × jaumavensis, esseriana).
- **$100+:** free shipping (`calcTotals` in `index.html`).

The static banner text for the $50/$100 tiers lives in `index.html`, `care.html`,
`dormancy.html` and `nutricote.html`.

The $50 and $100 tiers go by the cart subtotal **after** any discount code
(percent-off or BOGO), before shipping, heat pack and tax (`rewardSub` in `calcTotals`;
changed Nov 20 2026, it used to be the pre-discount subtotal). So a $120 cart with
25% off ($90) pays shipping, and a $60 cart with 25% off ($45) gets no free plant.
The cart's progress hint counts the shortfall in after-discount dollars.

## Discount Codes and Sale Banners

Both live in `sales.js`. Codes are SHA-256 hashes in `window.DISCOUNT_CODES`
(hash the uppercase code; the comment above the array has the one-liner).

- **`type: 'percent'`** takes `percent`% off every plant and supply line. Shipping,
  the heat pack and tax are not discounted. The cut is applied to each line, so the
  cart shows struck-through prices, and the order email lists the price actually paid
  (`$7.50 (25% off)`) with a "Discount code:" line under Sale Applied. The dashboard's
  email importer then records the discounted subtotal with no changes needed.
- **`type: 'bogo'`** (older): cheapest eligible item free; shows as a Discount line.
- Optional `starts` / `ends` (ISO 8601 with offset; -05:00 in winter) limit when a code
  works; outside the window the cart says "Too early!" or "has expired".
- **`once: true`** makes a code single-use: the first order placed with it uses it up for
  everyone. The cart asks the Apps Script whether the code is still good when it is applied, and
  the script marks it used as the order comes in (used codes live in its script properties).
  Deployed Dec 25 2026 as Apps Script version 6, which is `apps-script.gs` minus the experiment
  logging (see the note at the top of that file before deploying it whole). If the script can't be
  reached, the cart says it couldn't check the code and gives no discount. An unpaid order still uses the code; run
  `releaseOneTimeCode` in the Apps Script editor to free it. This repo is public, so never write
  a one-time code in it, only the hash. Current: one 25% code, added Dec 25 2026, no end date.
- **Advertise a code** with a banner-only entry in `window.SALES` (`plant: null`,
  `type: 'banner'`, `bannerText`, `starts`, `ends`); the end date is appended automatically.

**Black Friday 2026:** code `BLACKFLYDAY`, 25% off, Nov 17 to 11:59 PM ET Nov 30
(Cyber Monday), with a matching banner on every page. Both expire on their own.

## Shipping Pause Checkbox

A required checkbox just above Send Order (`#cart-shipping-pause` in `index.html`) while a shipping
pause is on. Not a banner. Driven by `window.SHIPPING_PAUSE` in `sales.js` (`active`, `starts`, `ends`);
outside the window the box is hidden and not required. The wording is static HTML; edit it there when
the dates change. Send Order is blocked until it is ticked, and the order email gains an
acknowledgement section (before Notes). Nov 2026: pause Nov 23-27, orders Nov 21-29 ship Nov 30.
**Winter 2026-27 (from Nov 29):** the same box now reads "Winter shipping: Mondays only ... my order
will ship the following Monday morning", and the email section is `Winter Shipping Acknowledged:`.
**Turned off Dec 8 2026** (`active: false`) after sales dropped; flip back to `true` to restore it.
Bump the `sales.js?v=` number in `index.html` when editing `sales.js`.

## Flytrap Citizen-Science Bonus

A featured block at the top of the sale page offers a free division of the
no-dormancy Target clone with any order. Customers opt in via the block's
button or the checkbox in the cart, choose a regime (dormancy or no dormancy;
a mix is the point) and a growing setup, and the order email gains a
`Citizen Science Experiment: YES` block. The Apps Script logs each
participant to a Google Sheet with a first check-in date one year out; see
`experiment/README.md` for the local mirror and check-in workflow.

- **Turn it off:** set `active: false` in `window.EXPERIMENT` in `sales.js`
  (or set `ends` to an ISO date with offset).
- **Copy and photos:** the `#experiment-feature` block in `index.html`;
  photos are `images/target-clone-tray.jpg` and `images/target-clone-closeup.jpg`.
- **Sheet logging only works after the updated `apps-script.gs` is pasted
  into the Apps Script project and redeployed as a new version.**

## Cephalotus Showcase

Cephalotus are not a normal card. The `#sec-cephalotus` block in `index.html` is a dark,
full-width showcase at the bottom of the shop, after the card sections and before About (last
jump chip, plain "Cephalotus"; moved down Dec 8 2026 with only Medium Behemoth in stock) with a hero
video, a size/clone/mix picker that adds straight to the cart, a swipeable photo strip with a
lightbox, and care notes.

- **Data:** the `category: "cephalotus"` entry at the top of `plants.js`. `sizes` (label, price,
  example photo; `noClone: true` hides the clone picker for that size; `soldOut: true` greys one out),
  `clones` (name + parentage; `soldOut: true` greys one out; optional `defaultClone: "Name"` preselects one,
  and when only one clone is in stock it is preselected automatically; Nov 27 2026: only Behemoth in stock), `mixes` (`[]` hides the potting-mix
  picker; off since Nov 8 2026, low stock), `video`, and `gallery`
  (`wide: true` for landscape shots). Set the entry's `status` to `"sold"` to disable Add to Cart;
  delete the entry to hide the whole block.
- **Copy:** the hero text, size-photo note, mix note, stock note and care notes are static HTML in the
  `#sec-cephalotus` block in `index.html`.
- **Cart:** lines read `Cephalotus follicularis (Medium, Behemoth, Rockwool)`, so the order email
  and the dashboard's email importer pick up size, clone and mix from the parentheses. Shipping is
  the same as everything else ($15 flat, free at $100+). Cephalotus never appear in the $50+
  free-plant dropdown (it only lists plants with a `price.small`).
- **Styling:** the `.ceph` block at the end of `style.css`; its colors are scoped tokens on `.ceph`.
- **Photos:** `images/ceph-*.jpg` (portrait 1050×1400, landscape 1600–2000 wide, EXIF stripped) with
  600–700px thumbs in `images/thumbs/`. Hero video: `images/ceph-backyard-video.mp4` (720px wide,
  8 s, no audio) with `ceph-backyard-video-poster.jpg`.
