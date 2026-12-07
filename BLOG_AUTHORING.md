# Blog authoring

Add a post by committing one Markdown file to `main`. The site build publishes it on the next deploy. No other manual step is required. If the post has its own picture, commit that image in the same commit.

## Files

| Path | Purpose |
| --- | --- |
| `content/blog/<slug>.md` | The post. The file name must match `slug`. |
| `content/blog/images/<file>.jpg` or `.png` | Optional hero image and any pictures used in the body. |
| `content/blog/_template.md` | A starter you can copy. Files whose names start with `_` are not published. |

A hero is optional. Use one only when you have a properly licensed photo (Pexels or Pixabay) and put the photographer credit in `heroCredit`. You can also point `hero` at an existing file in `/images/` when that picture is already credited on a recipe page, and copy that credit into `heroCredit`. If you do not have a licensed photo, leave `hero`, `heroAlt`, and `heroCredit` out.

## Front matter

```yaml
---
title: Post title
slug: post-slug
date: 2026-12-03
description: One or two sentences. This is the excerpt, meta description, and social card text.
category: Guides
tags:
  - breakfast
hero: /images/greek-yogurt-berry-bowl.jpg
heroAlt: What the picture shows.
heroCredit: Photo credit with the photographer and the Pexels or Pixabay URL.
youtube:
  - zkYUjzjdu8M
recipes:
  - greek-yogurt-berry-bowl
tools:
  - name: A thermometer
    url: https://www.amazon.com/dp/B0BLGFHXTH?tag=247deals0390-20
    note: Optional short note.
products:
  - name: A nonstick skillet
    url: https://www.amazon.com/dp/B00PCI71NE?tag=247deals0390-20
    note: Optional short note.
health_sources:
  - title: NIDDK (NIH), Prescription Medications to Treat Overweight and Obesity
    url: https://www.niddk.nih.gov/health-information/weight-management/prescription-medications-treat-overweight-obesity
recipe:
  title: A recipe written in this post
  description: One sentence.
  yield: 1 bowl
  yieldCount: 1
  totalTime: PT5M
  totalLabel: about 5 minutes
  ingredients:
    - amount: 8 oz (227 g)
      item: plain nonfat Greek yogurt
  steps:
    - Spoon the yogurt into a bowl.
---
```

`category` must be one of: Recipes, Nutrition, Guides, Lifestyle, Ingredients.

`date` is `YYYY-MM-DD`. A post dated after the build's calendar day in America/Los_Angeles is left out of the site, so a future date cannot appear early. Optional `time` is `HH:MM` on that date. Later times are listed first. If `time` is omitted it is treated as `00:00`.

`youtube` is a list of 11-character video ids already used on a recipe page. Quote an id that starts with a hyphen. Each one becomes a lazy `youtube-nocookie` embed and a "Watch on YouTube" link. Leave the list out when no video matches the article.

`recipes` is a list of slugs already published under `recipes/`. Each one becomes a card linking to that recipe page. Link the same slugs in the body with `[Recipe name](/recipes/<slug>/)`.

`recipe` is optional. Use it only when the full method lives in the post and is not already a recipe page. It renders ingredients with amounts, steps, time, and yield, and adds Recipe JSON-LD. Do not invent nutrition figures. Do not copy a recipe that already has its own page.

`tools` renders a "Kitchen tools" list. `products` renders "Shop this post". Both are optional. Each item needs `name` and `url`. `note` is optional. Use a real Amazon ASIN and this associate tag:

`https://www.amazon.com/dp/ASIN?tag=247deals0390-20`

`health_sources` is required. Each entry needs `title` and an `https` URL. Use FDA, NIH/NIDDK, Mayo Clinic, Cleveland Clinic, MyPlate, or the food-safety pages already cited on the recipe pages. The build renders them as Sources.

Any `https://` link in the Markdown body is allowed. Links to Amazon are treated as affiliate links: they open in a new tab with `rel="sponsored nofollow noopener"`.

If the post has `tools`, `products`, or an Amazon link in the body, the page shows this line near the top: "This post contains affiliate links. As an Amazon Associate I earn from qualifying purchases."

The footer of every page already says "As an Amazon Associate I earn from qualifying purchases." and links to `/disclosure/`.

Every post ends with this line, added by the build. Do not type it yourself, and do not contradict it:

"This article is general information, not medical advice. Talk to your doctor or a registered dietitian about your own needs."

## Body

Write Markdown after the closing `---`. Aim for about 800 to 1,200 words when the piece is a full article.

- `##` and `###` for headings
- blank lines between paragraphs
- `-` for lists and `1.` for numbered steps
- `**bold**` and `*italic*`
- `[label](/recipes/greek-yogurt-berry-bowl/)` and `[label](https://example.com/)`

The byline is always "GLP1 Recipes". Do not add an author biography.

Do not promise weight change, do not give medical advice, and do not invent a protein or calorie number. When you mention nutrition, copy the "about" protein and calorie labels already on that recipe page. Those labels are estimates from USDA FoodData Central.

Do not mention other recipe sites, and do not write "our own recipe", "our version", or "house recipe".

## What the build does

Pushing to `main` runs the Pages workflow. It reads every `content/blog/*.md` file except names that start with `_`, writes `/blog/` (12 posts per page, then `/blog/page/2/`), the post pages, category and tag lists, `/blog/feed.xml`, and the sitemap entries. The same paging pattern is used under each category and tag.
