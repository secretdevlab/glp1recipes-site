# GLP1 Recipes

Static recipe site for the [GLP1 Recipes](https://www.youtube.com/channel/UCWwqRkb5yZ_9yL4Z6LzKeTA) YouTube channel (@glp1recipesonly). Every video has a page with the ingredients, amounts, steps, times, temperatures, and a nutrition estimate, so a video description can link to the full recipe.

A long video is a collection page plus one page for each recipe in it. A recipe whose video is not on YouTube yet still builds. It shows no video embed until a video id is added.

Voiceovers on the channel are AI-generated. That is stated on the About page.

Protein and calorie figures are a nutrition estimate from [USDA FoodData Central](https://fdc.nal.usda.gov/) for the amounts on the page. The site does not invent nutrition, and it does not promise weight loss or give medical advice. Every recipe page, the footer, and the About page say: General info, not medical advice; talk to your doctor.

There is no analytics on this site.

## Build

Requires Node.js 20 or newer. There are no npm dependencies.

```bash
node scripts/build.mjs
node scripts/check.mjs
```

`npm run build` and `npm run check` do the same thing. The site is written to `_site/`.

`scripts/check.mjs` fails the build if a page drops a locked amount, step, time, yield, or USDA figure, if the JSON-LD does not match the recipe file, if a banned phrase appears, or if a temperature is not Fahrenheit then Celsius.

Preview:

```bash
npm run preview
```

While `url` in `site.json` is the GitHub Pages project address, that command serves the site under the project path, for example `http://127.0.0.1:4173/glp1recipes-site/`.

## Add a recipe

Do not edit the HTML. Add one JSON file and one image. The next build picks the file up.

```bash
node scripts/new-recipe.mjs garlic-shrimp
```

`scripts/new-recipe.mjs` copies `recipes/_template.json` to `recipes/<slug>.json`, sets the slug, and sets the date. The slug is lowercase words separated by hyphens, and it must match the file name. Files whose names start with `_` are ignored.

Then:

1. Fill in the fields below. Use only the amounts, temperatures, times, yields, and nutrition you are publishing. Do not invent a calorie count, a protein count, or a health claim.
2. Save the picture as `assets/images/<slug>.jpg`. Point `image` at `/images/<slug>.jpg`. Use the video thumbnail, or a separate photo for that dish when one video contains several recipes.
3. Leave `video.id` and `video.url` null until the upload exists. The page builds with no embed.
4. If the video contains more than one recipe, add one JSON file per recipe, give them the same `video` object, set `collection` to a shared slug, set `seriesOrder` to 1, 2, 3… in video order, and add `collections/<slug>.json` so its `recipes` array lists those slugs in the same order.
5. Run `node scripts/build.mjs` and `node scripts/check.mjs`.
6. Commit the JSON file and the image, then push to `main`. GitHub Actions publishes the site.

`scripts/seed-lock.mjs` records the amounts, steps, times, yields, and nutrition imported with the first recipes. The check fails if those files drift. A recipe you add later is not in that lock. Do not put a new number into an imported recipe without updating the lock to the same source figure.

### Fill in a video id after an upload

Three Shorts ship with `video.id` and `video.url` set to null: Honey Garlic Chicken Skewers, Chicken Fajita Skillet, and Chocolate Protein Overnight Oats. Three long videos keep their current ids and are marked `pendingReplacement` on the video object. Those ids stay in place until you replace them. The flag is not shown on the page.

Changing an id is a data edit. This writes the watch URL and clears `pendingReplacement`:

```bash
node scripts/set-video.mjs honey-garlic-chicken-skewers VIDEO_ID
node scripts/set-video.mjs 5-high-protein-breakfasts-small-appetites VIDEO_ID --date 2026-12-04
```

Pass a recipe slug or a collection slug, and the 11-character YouTube id. A collection update writes the same id and URL on the collection and on every recipe in it, so the pages cannot drift apart. `--date` is optional and sets `uploadDate` (`YYYY-MM-DD`). The YouTube title stays whatever is already in `video.title`. Edit that field in the JSON if the new upload has a different title.

Images are named by slug, not by video id, so an id change does not require a new filename.

Then run the build and the check, and commit the JSON files.

### What must not go in a recipe file

- Source notes, work-folder paths, or URLs of other recipe sites.
- A credit or link to another recipe author or blog. Stock photo credits and USDA, FSIS, FoodSafety.gov, and NIDDK/NIH links are fine.
- The phrases "our own recipe", "our version", and "house recipe".
- A calorie or protein number that was not calculated for these amounts from USDA FoodData Central. The public wording is "about N g protein" and "about N calories".
- A promise of weight loss, or other medical advice.
- Temperatures written as Celsius first, or as a bare number. Write `400°F (200°C)`. A slash form already in a source note, such as `90°F / 32°C`, is also Fahrenheit then Celsius.

A photo credit is the photographer and the photo URL, for example `Photo: Jane Doe, https://www.pexels.com/photo/example-123/`. Leave `photoCredit` null when it is not known.

### Recipe file

| Field | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Matches the file name. |
| `title` | yes | Recipe name. This is the H1 and the schema `name`. |
| `description` | yes | Short intro. Also the meta description and schema description. |
| `datePublished` | yes | `YYYY-MM-DD`. |
| `yield` | yes | Full yield, such as `4 servings`. |
| `yieldLabel` | no | Short stat. Defaults to `yield`. |
| `yieldCount` | yes | Positive integer for schema. |
| `serving` | no | A per-plate description when it is different from `yield`, such as `1/4 of the pan`. |
| `prepLabel`, `cookLabel` | no | Visible prep and cook text, such as `5 min` or `No cook`. Use null when that part is not stated on its own. |
| `prepTime`, `cookTime` | no | ISO 8601 durations. Set both or neither. When only a total is known, leave both unset and put the detail in `timeSummary`. |
| `totalTime` | yes | ISO 8601 duration, such as `PT15M`. Use the minutes stated in `timeSummary`. If the steps also say "at least N hours", include those hours (`PT6H10M` for 10 minutes plus at least 6 hours). |
| `totalLabel` | yes | Visible total. |
| `timeSummary` | yes | The timing sentence, including step times that are not in the stat boxes. |
| `temperatures` | no | Strings matching `400°F (200°C)`. The page prints each one. Any temperature written in the steps, notes, or time summary must be listed here. |
| `tags` | yes | One or more names from `site.json`. To add a category, add it there. |
| `cuisine` | no | Schema `recipeCuisine`, when the dish has one. |
| `category` | yes | Schema `recipeCategory`, such as `Main course` or `Breakfast`. |
| `keywords` | yes | Array of strings. Do not repeat `category` or `cuisine`. |
| `ingredients` | yes | Objects with `amount` (string, may be empty) and `item` (required). Optional `group` and `note`. |
| `steps` | yes | Array of strings. Do not start a step with a number. |
| `notes` | no | Extra directions, such as a food-safety line. Not extra ingredients. |
| `nutrition` | no | `null` unless protein and calorie figures were calculated for these amounts. See below. |
| `video` | yes | `id` and `url` are null until the upload exists. Otherwise `id`, `title`, `url` (`https://www.youtube.com/watch?v=<id>`), `uploadDate`, optional `duration` (ISO 8601), `type` (`short` or `long`), and `description`. Set `pendingReplacement` to true only while a current id is waiting to be swapped. |
| `collection` | no | Slug of a file in `collections/`. Required together with `seriesOrder`. |
| `seriesOrder` | no | 1-based position in that collection. |
| `image` | yes | `/images/<file>.jpg` in `assets/images/`. |
| `imageAlt` | yes | What the picture shows. |
| `photoCredit` | no | Plain-text credit, or null. |
| `imageWidth`, `imageHeight` | no | Default 1280×720 from `site.json`. |

Nutrition object, only for a USDA FoodData Central estimate of these amounts:

```json
"nutrition": {
  "proteinLabel": "about 26 g protein",
  "proteinContent": "26 g",
  "caloriesLabel": "about 280 calories",
  "calorieContent": "280 calories",
  "scope": "per bowl",
  "caveat": "Nutrition estimate from USDA FoodData Central. Values are for these amounts, rounded for the public figures below. Brands vary; check your labels.",
  "attribution": "Nutrition estimate from USDA FoodData Central",
  "sourceUrl": "https://fdc.nal.usda.gov/",
  "servings": 1,
  "sources": [
    {
      "fdcId": "330137",
      "name": "Yogurt, Greek, plain, nonfat",
      "amount": "8 oz (227 g)",
      "url": "https://fdc.nal.usda.gov/fdc-app.html#/food-details/330137/nutrients"
    }
  ]
}
```

`proteinLabel` and `caloriesLabel` must start with "about". `proteinContent` and `calorieContent` are those same numbers. The URL must be the FoodData Central record for that FDC id. The page labels the block "Nutrition estimate".

### Collection file

`collections/<slug>.json` is the page for a video that contains several recipes.

| Field | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Matches the file name. |
| `title`, `description`, `datePublished` | yes | Same roles as on a recipe. |
| `timeSummary` | no | How the video describes the overall timing. |
| `sortOrder` | no | Home-page order. Lower numbers come first. |
| `video` | yes | The shared video. `type` must be `long`. Every member recipe's video id, title, URL, date, type, description, and pending-replacement flag must match. |
| `image`, `imageAlt` | yes | Usually `/images/<slug>.jpg` and a description of that picture. |
| `photoCredit` | no | Credit for the thumbnail. |
| `recipes` | yes | Member slugs in video order. `seriesOrder` must be 1 for the first slug, 2 for the second, and so on. |
| `proteinNote` | yes | The per-recipe estimates, naming USDA FoodData Central. Do not add a total that was not in the source. |
| `generalNote`, `generalNoteUrl`, `generalNoteLinkLabel` | yes | A sourced note that is meant to be public, with its link label. |
| `photoCredits` | yes | Objects with `dish`, `photographer`, `url`, and `source`. |
| `prepOrder` | no | Sentences for a make-ahead order of work. |
| `storageNotes` | no | Objects with `title`, `text`, `source`, `url`, and optional `also`. |

### Categories

Current tags, declared in `site.json`: Breakfast, Lunch, Dinner, Snacks, Meal prep, No-cook, High-protein. Each tag with at least one recipe gets a page at `/tags/<slug>/`. The home page links to those pages, and the search box filters the grid in the browser. Category pages work without JavaScript.

## Domain and GitHub Pages

The domain is not chosen yet. `url` in `site.json` is the only base URL. It is `https://secretdevlab.github.io/glp1recipes-site` until you pick one. The path on that URL is the base path for links, so the project site works on GitHub Pages before a custom domain exists.

There is no `CNAME` file in the repository. The build writes `_site/CNAME` only when `url` uses a hostname that is not `github.io`. Do not add a `CNAME` file by hand before that.

When the domain is chosen, change that one value and redeploy. For an apex domain:

```json
"url": "https://example.com"
```

Use the real hostname, with `https://`, no path, no `www`, and no trailing slash. The next build writes a `CNAME` of `example.com` into the Pages artifact and switches links to the domain root. For a subdomain, set `url` to `https://recipes.example.com`. The `CNAME` hostname is whatever hostname `url` uses.

### Pages settings

Do this before changing DNS at the registrar. GitHub recommends claiming the domain on the repository first.

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. Pushing `.github/workflows/pages.yml` to `main` is what that source runs. If the first deploy fails because Pages is not enabled yet, set the source to GitHub Actions and re-run the failed **Pages** workflow.
3. Leave **Custom domain** empty until you have chosen the domain and set `url`.
4. After you set `url`, open **Settings → Pages** again. Under **Custom domain**, enter the hostname only (`example.com`, not `https://` and not `www`) and save.
5. After the DNS records propagate and the Pages DNS check succeeds, enable **Enforce HTTPS**. The checkbox can take up to 24 hours to become available. Leave it on.

Some top-level domains, including `.app` and `.dev`, are on the HTTPS preload list. Browsers will only open those names over HTTPS. Wait until the certificate is issued and Enforce HTTPS is on before expecting that kind of domain to load.

Optional, and worth doing: in the account or organization **Settings → Pages → Verified domains**, add the domain and create the TXT record GitHub shows there. That stops another repository from attaching the domain. The TXT value comes from that screen. It is not a fixed string.

### DNS records

At the registrar, remove any parking-page A or AAAA records, and do not use a wildcard such as `*.example.com`.

For an apex domain, add all of the following. The `www` target is this repository owner's GitHub Pages host, `secretdevlab.github.io`, with no `https://` and no repository name. Do not point `www` at the apex domain. That breaks certificate issuance.

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `secretdevlab.github.io` |

If `url` is a subdomain rather than an apex, skip the A and AAAA records. Add one CNAME from that hostname to `secretdevlab.github.io`.

Some registrars want the apex name left blank instead of `@`, and some want a trailing dot on the CNAME target (`secretdevlab.github.io.`). Use the form your registrar's form asks for. The record values stay the same.

DNS can take up to 24 hours to propagate. Check an apex domain with:

```bash
dig example.com +noall +answer -t A
dig example.com +noall +answer -t AAAA
dig www.example.com +nostats +nocomments +nocmd
```

The A and AAAA answers should be the eight addresses in the table. The `www` answer should be a CNAME to `secretdevlab.github.io`.

These addresses are GitHub Pages' documented anycast addresses: [Managing a custom domain for your GitHub Pages site](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

The workflow `.github/workflows/pages.yml` builds the site and runs the check on every push and pull request. On a push to `main` it uploads `_site` and deploys to GitHub Pages.

## Layout

Recipes live in `recipes/`. Shared video pages live in `collections/`. Thumbnails live in `assets/images/`. Fonts are self-hosted under `assets/fonts/` (Newsreader and Nunito Sans, SIL Open Font License; see the `OFL-*.txt` files). `scripts/build.mjs` writes the HTML, sitemap, and robots.txt. `site.json` holds the channel URL, the base URL, and the category list.
