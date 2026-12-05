# Business Rules

This document is the **source of truth for domain behavior**. Code in `src/domain/` must
implement exactly these rules, and every rule here must be covered by at least one test.
Each rule has an ID (`BR-xx`) so tests and pull requests can reference it.

If you change a rule, update this file **in the same pull request** as the code.

---

## 1. Context

Piso-Paisa is a catalog of apartments owned or brokered by a single family business.
There is **one administrator** (the owner). Visitors cannot create accounts, log in or
contact the database: they only browse a static site and get in touch through the
contact channels shown on each listing (for example, WhatsApp or phone).

## 2. Listing (apartment)

### 2.1 Operation and price

| ID    | Rule                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-01 | A listing can be offered **for sale**, **for rent**, or **both** at the same time.                                                                                                    |
| BR-02 | A listing has an optional `salePrice` and an optional `rentPrice`. **At least one must be present.** The operation is derived from which prices exist; it is never stored separately. |
| BR-03 | All money is in **Colombian pesos (COP)**, stored as **whole integers** (no cents). Prices must be `> 0`.                                                                             |
| BR-04 | `rentPrice` is a **monthly** amount.                                                                                                                                                  |
| BR-05 | `adminFee` (_cuota de administración_) is an optional monthly amount in COP, `>= 0`.                                                                                                  |
| BR-06 | Money is displayed with the `es-CO` / `en-US` locale formatting of the active language, always with the `COP` currency code visible (e.g. `$ 450.000.000 COP`).                       |

### 2.2 Location

| ID    | Rule                                                                                                                                                                                                                      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-10 | Every listing is located in **one municipality of the department of Antioquia**. The list of the 125 municipalities (grouped by their 9 subregions) is a fixed domain constant; free text is not accepted.                |
| BR-11 | `neighborhood` (_barrio_ / _vereda_ / sector) is required free text, 2–80 characters.                                                                                                                                     |
| BR-12 | `address` is optional and **private by default**. It is only shown publicly when `showExactLocation` is `true`.                                                                                                           |
| BR-13 | `latitude` / `longitude` are optional and must fall inside Antioquia's bounding box (approx. lat `5.4…8.9`, lng `-77.2…-73.8`).                                                                                           |
| BR-14 | The map on the detail page uses, in order of preference: exact coordinates or address **only if** `showExactLocation` is `true`; otherwise the approximate query `"<neighborhood>, <municipality>, Antioquia, Colombia"`. |

### 2.3 Characteristics

| ID    | Field                 | Rule                                                                                                                                                        |
| ----- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-20 | `stratum` (_estrato_) | Integer 1–6. Required.                                                                                                                                      |
| BR-21 | `areaM2`              | Built area in m², number `> 0` and `<= 10 000`, max 2 decimals. Required.                                                                                   |
| BR-22 | `bedrooms`            | Integer 0–20 (0 = studio / _apartaestudio_). Required.                                                                                                      |
| BR-23 | `bathrooms`           | Number 0–20 in steps of 0.5 (half bath). Required.                                                                                                          |
| BR-24 | `parkingSpots`        | Integer 0–10. Required.                                                                                                                                     |
| BR-25 | `floor`               | Integer -5–100. Optional.                                                                                                                                   |
| BR-26 | `yearBuilt`           | Integer 1900–(current year + 5). Optional.                                                                                                                  |
| BR-27 | `amenities`           | A set of values from a fixed, translatable catalog (e.g. `elevator`, `pool`, `gym`, `doorman_24h`, `balcony`, `furnished`, `pets_allowed`…). No duplicates. |

### 2.4 Custom attributes (extensibility without a CMS)

| ID    | Rule                                                                                                                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-30 | The administrator can add **custom attributes** to a listing for anything the fixed fields don't cover (e.g. _"Vista"_ → _"A la ciudad"_).                                                        |
| BR-31 | A custom attribute is `{ labelEs, labelEn?, valueEs, valueEn? }`. Spanish values are required; English values are optional and fall back to Spanish.                                              |
| BR-32 | Max **30** custom attributes per listing; labels 1–40 chars, values 1–120 chars; plain text only (no HTML is ever rendered). Duplicate labels are rejected (case- and accent-insensitive).        |
| BR-33 | Custom attributes are displayed on the detail page but are **not filterable**. If an attribute becomes important enough to filter by, it must be promoted to a real field (new rule + migration). |

### 2.5 Texts and languages

| ID    | Rule                                                                                                                                                                                                                                                 |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-40 | The public site is fully available in **Spanish (default)** and **English**, with a visible language switcher on every page.                                                                                                                         |
| BR-41 | `title` and `description` have a required Spanish version and an optional English version. When the English version is missing, the English site shows the Spanish text.                                                                             |
| BR-42 | `title`: 10–120 chars. `description`: 30–5 000 chars, plain text with line breaks (no HTML, no Markdown rendering).                                                                                                                                  |
| BR-43 | Each listing has a `slug` generated **once at creation** from the Spanish title, the municipality and a short random suffix (e.g. `apartamento-laureles-medellin-7k2f`). Editing the title does **not** change the slug, so public URLs never break. |

### 2.6 Photos

| ID    | Rule                                                                                                                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR-50 | A listing needs **at least 1** and at most **30** photos to be published.                                                                                                                                                                                          |
| BR-51 | Before upload, every photo is processed **in the browser**: resized to max **1600 px** wide (never upscaled), re-encoded as **WebP at quality 0.8**, with all metadata (EXIF, including GPS) removed.                                                              |
| BR-52 | The target size is **≤ 200 KB** per photo. If a photo is still bigger, quality is lowered in steps of 0.05 down to 0.6, then the width is reduced by 15% per step until it fits. The storage bucket rejects anything above **300 KB** or that is not `image/webp`. |
| BR-53 | Accepted input formats: JPEG, PNG, WebP, HEIC/HEIF where the browser can decode it. Max input file size: 25 MB.                                                                                                                                                    |
| BR-54 | Photos are ordered. Position `0` is the **cover photo** used in the catalog and in social previews.                                                                                                                                                                |
| BR-55 | Each photo has an optional alt text in Spanish (and optionally English). When missing, the alt text falls back to the listing title.                                                                                                                               |
| BR-56 | Stored file names are random (`<listingId>/<uuid>.webp`); user-provided file names are never used.                                                                                                                                                                 |

## 3. Lifecycle (status)

```mermaid
flowchart LR
  draft([draft]) -- publish --> available([available])
  available <--> reserved([reserved])
  available & reserved --> sold([sold]) & rented([rented])
  sold & rented -- "back on the market" --> available
```

Also: any status except `draft` can be **unpublished** (back to `draft`), and any status can be
**deleted** (hard delete, with confirmation). Any other transition is refused (e.g. `draft → sold`, `sold → rented`).

| ID    | Rule                                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------- |
| BR-60 | Status is one of: `draft`, `available`, `reserved`, `sold`, `rented`.                                                      |
| BR-61 | Only `available` and `reserved` listings are **public** (catalog, detail page, sitemap). `reserved` shows a visible badge. |
| BR-62 | `sold` is only allowed if the listing has a `salePrice`; `rented` only if it has a `rentPrice`.                            |
| BR-63 | A listing can always go back to `available` (e.g. a sale fell through, the tenant left).                                   |
| BR-64 | Deleting a listing is permanent and also deletes its photos from storage. The admin UI must ask for explicit confirmation. |
| BR-65 | `createdAt`, `updatedAt` and `publishedAt` (first time it became public) are set by the database, never by the client.     |
| BR-66 | Any published or closed listing can be **unpublished** back to `draft` (hidden from the site, data kept).                  |

## 4. Public catalog and search

| ID    | Rule                                                                                                                                                                                                                                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-70 | Listing data is fetched **once at build time**. Search and filters run in the browser over the embedded dataset; **no request is made to the database while filtering**.                                                                                                                                          |
| BR-71 | Filters: operation (`any` / `sale` / `rent`), price range, subregion, municipality, free-text search (title in both languages, neighborhood and municipality; every word must match), min bedrooms, min bathrooms, stratum (multi-select), area range, min parking spots, amenities (must have **all** selected). |
| BR-72 | Price filter semantics: with operation `sale` it applies to `salePrice`; with `rent` to `rentPrice`; with `any`, a listing matches if **either** of its prices falls in the range.                                                                                                                                |
| BR-73 | Text search is case-insensitive and **accent-insensitive** (`medellin` matches `Medellín`).                                                                                                                                                                                                                       |
| BR-74 | Sort options: newest (default), price ascending, price descending, area descending. With operation `any`, price sorting uses the lowest available price.                                                                                                                                                          |
| BR-75 | The active filters are reflected in the URL query string, so a filtered search can be shared and survives a page reload. Unknown or invalid query values are ignored (validated with Zod), never trusted.                                                                                                         |
| BR-76 | Filtering must feel instant: under 50 ms for 500 listings on a mid-range phone.                                                                                                                                                                                                                                   |
| BR-77 | The catalog shows **12 listings per page**. The page is part of the URL (`?page=2`), any filter change goes back to page 1, and an invalid or out-of-range page shows the nearest valid one. Without JavaScript all listings are listed.                                                                          |
| BR-78 | Visitors can **save listings as favourites** without an account. The list of listing ids lives only in their browser (`localStorage`), is never sent to the server, and is validated when read. The catalog can show only favourites (`?fav=1`); ids of listings that are no longer public are dropped.           |
| BR-79 | The **home page** shows up to 4 featured listings: with a photo before without, available before reserved, then newest first. It links to the full catalog (`/apartamentos/`).                                                                                                                                    |

## 5. Administration

| ID    | Rule                                                                                                                                                                              |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-80 | The admin area lives at `/admin`, is excluded from search engines (`noindex`, `robots.txt`) and requires login with **email and password** (Supabase Auth).                       |
| BR-81 | Public sign-up is **disabled**. Only users listed in the `admins` table can write; being authenticated alone is not enough.                                                       |
| BR-82 | The administrator can **create, edit, delete, reorder photos, and change status** of any listing.                                                                                 |
| BR-83 | All input is validated with the same Zod schema in the browser **and** constrained again in the database (`CHECK` constraints + Row Level Security). The client is never trusted. |
| BR-84 | Every successful create / update / delete / status change triggers **one** site rebuild. Saving several photos for one listing must not trigger several rebuilds.                 |
| BR-85 | Changes become visible on the public site only after the rebuild finishes (usually 1–3 minutes). The admin UI tells the administrator this.                                       |
