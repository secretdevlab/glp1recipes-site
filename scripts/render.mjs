import {
  DISCLAIMER,
  escapeHtml,
  formatDate,
  ingredientLine,
  jsonLdScript,
  pageUrl,
  siteLogo,
  sitePath,
  tagSlug,
} from "./content.mjs";

function logoImg(site, extraClass = "") {
  const cls = extraClass ? `logo ${extraClass}` : "logo";
  return `<img class="${cls}" src="${sitePath(site, "/images/logo.png")}" width="220" height="149" alt="${escapeHtml(site.name)}">`;
}

function formatDuration(iso) {
  if (!iso) return "";
  const match = String(iso).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "";
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  if (hours) return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function sectionHead(kicker, titleHtml) {
  return `<div class="section-head">
      <span class="accent-bar" aria-hidden="true"></span>
      ${kicker ? `<p class="pill">${escapeHtml(kicker)}</p>` : ""}
      <h2>${titleHtml}</h2>
    </div>`;
}

function externalLink(href, label) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}<span class="sr-only"> (opens in a new tab)</span></a>`;
}

function richText(text) {
  const re = /https:\/\/[^\s<>"']+/g;
  let html = "";
  let last = 0;
  for (const match of text.matchAll(re)) {
    html += escapeHtml(text.slice(last, match.index));
    const url = match[0].replace(/[),.;]+$/, "");
    const trail = match[0].slice(url.length);
    html += externalLink(url, url);
    html += escapeHtml(trail);
    last = match.index + match[0].length;
  }
  html += escapeHtml(text.slice(last));
  return html;
}

function absoluteImage(site, imagePath) {
  return `${site.url}${imagePath}`;
}

function disclaimerNote() {
  return `<p class="disclaimer-note">${escapeHtml(DISCLAIMER)}</p>`;
}

export function documentHtml({
  site,
  title,
  description,
  canonicalPath,
  image,
  imageAlt,
  ogType,
  jsonLd,
  main,
  current,
  includeSearchScript = false,
}) {
  const canonical = pageUrl(site, canonicalPath);
  const imageUrl = absoluteImage(site, image);
  const recipesCurrent = current === "recipes" ? ` aria-current="page"` : "";
  const blogCurrent = current === "blog" ? ` aria-current="page"` : "";
  const aboutCurrent = current === "about" ? ` aria-current="page"` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-DPD6RYDHQY"></script>
  <script>window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-DPD6RYDHQY');</script>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta name="theme-color" content="#0C0C0C">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="${site.imageWidth}">
  <meta property="og:image:height" content="${site.imageHeight}">
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">
  <link rel="icon" href="${sitePath(site, "/favicon.ico")}" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="${sitePath(site, "/favicon-32x32.png")}">
  <link rel="icon" type="image/png" sizes="16x16" href="${sitePath(site, "/favicon-16x16.png")}">
  <link rel="apple-touch-icon" sizes="180x180" href="${sitePath(site, "/apple-touch-icon.png")}">
  <link rel="preload" href="${sitePath(site, "/fonts/barlow-condensed-900-italic.ttf")}" as="font" type="font/ttf" crossorigin>
  <link rel="preload" href="${sitePath(site, "/fonts/inter-400.ttf")}" as="font" type="font/ttf" crossorigin>
  <link rel="stylesheet" href="${sitePath(site, "/css/site.css")}">
  ${jsonLdScript(jsonLd)}
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header no-print">
    <div class="wrap header-inner">
      <a class="brand" href="${sitePath(site, "/")}">${logoImg(site)}</a>
      <nav aria-label="Primary">
        <a href="${sitePath(site, "/")}"${recipesCurrent}>Recipes</a>
        <a href="${sitePath(site, "/blog/")}"${blogCurrent}>Blog</a>
        <a href="${sitePath(site, "/about/")}"${aboutCurrent}>About</a>
        ${externalLink(site.channelUrl, "YouTube")}
      </nav>
    </div>
  </header>
  <main id="content">
    ${main}
  </main>
  <footer class="site-footer no-print">
    <div class="wrap footer-inner">
      <p class="footer-brand">${logoImg(site, "logo-sm")}<span>${escapeHtml(site.handle)}</span></p>
      <p class="disclaimer">${escapeHtml(DISCLAIMER)}</p>
      <p><a href="${sitePath(site, "/disclosure/")}">As an Amazon Associate I earn from qualifying purchases.</a></p>
      <p>${externalLink(site.channelUrl, "YouTube channel")} · <a href="${sitePath(site, "/about/")}">About this site</a> · <a href="${sitePath(site, "/disclosure/")}">Affiliate disclosure</a></p>
    </div>
  </footer>
  ${includeSearchScript ? `<script src="${sitePath(site, "/js/home.js")}" defer></script>` : ""}
</body>
</html>
`;
}

function breadcrumbs(site, items) {
  const list = items
    .map((item, index) => {
      const last = index === items.length - 1;
      const inner = last || !item.href
        ? `<span aria-current="page">${escapeHtml(item.label)}</span>`
        : `<a href="${sitePath(site, item.href)}">${escapeHtml(item.label)}</a>`;
      return `<li>${inner}</li>`;
    })
    .join("");
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${list}</ol></nav>`;
}

function breadcrumbLd(site, items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: pageUrl(site, item.href || item.path),
    })),
  };
}

function tagLinks(site, tags) {
  return `<ul class="tag-list">${tags
    .map((tag) => `<li><a href="${sitePath(site, `/tags/${tagSlug(tag)}/`)}">${escapeHtml(tag)}</a></li>`)
    .join("")}</ul>`;
}

function videoFrame(video) {
  if (!video?.id) return "";
  const short = video.type === "short" ? " is-short" : "";
  const src = `https://www.youtube-nocookie.com/embed/${video.id}`;
  return `<div class="video-block no-print">
    <div class="video-frame${short}">
      <iframe src="${escapeHtml(src)}" title="${escapeHtml(`YouTube video: ${video.title}`)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <p class="video-caption">${externalLink(video.url, `Watch “${video.title}” on YouTube`)}</p>
  </div>`;
}

function videoObjectLd(video, imageUrl) {
  if (!video?.id) return null;
  const node = {
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    thumbnailUrl: [imageUrl],
    uploadDate: video.uploadDate,
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
  };
  if (video.duration) node.duration = video.duration;
  return node;
}

function stat(label, value) {
  if (!value) {
    return `<div class="stat"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-value" aria-label="Not listed separately">—</span></div>`;
  }
  return `<div class="stat"><span class="stat-label">${escapeHtml(label)}</span><span class="stat-value">${escapeHtml(value)}</span></div>`;
}

function ingredientList(ingredients) {
  const groups = [];
  for (const ingredient of ingredients) {
    const name = ingredient.group || "";
    const last = groups[groups.length - 1];
    if (!last || last.name !== name) groups.push({ name, items: [ingredient] });
    else last.items.push(ingredient);
  }
  return groups
    .map((group) => {
      const heading = group.name ? `<h3>${escapeHtml(group.name)}</h3>` : "";
      const items = group.items
        .map((ingredient) => {
          const amount = ingredient.amount
            ? `<span class="amount">${escapeHtml(ingredient.amount)}</span> `
            : "";
          const note = ingredient.note ? ` <span class="ingredient-note">${escapeHtml(ingredient.note)}</span>` : "";
          const className = ingredient.amount ? "" : ` class="no-amount"`;
          return `<li${className}>${amount}<span class="item">${escapeHtml(ingredient.item)}</span>${note}</li>`;
        })
        .join("");
      return `${heading}<ul class="ingredients">${items}</ul>`;
    })
    .join("");
}

function recipeJsonLd(site, recipe, crumbItems) {
  const url = pageUrl(site, `/recipes/${recipe.slug}/`);
  const imageUrl = absoluteImage(site, recipe.image);
  const node = {
    "@type": "Recipe",
    "@id": `${url}#recipe`,
    name: recipe.title,
    image: [
      {
        "@type": "ImageObject",
        url: imageUrl,
        width: recipe.imageWidth,
        height: recipe.imageHeight,
      },
    ],
    author: {
      "@type": "Organization",
      name: site.name,
      url: site.channelUrl,
      logo: siteLogo(site),
    },
    datePublished: recipe.datePublished,
    description: recipe.description,
    recipeYield: [String(recipe.yieldCount), recipe.yield],
    recipeCategory: recipe.category,
    keywords: recipe.keywords.join(", "),
    recipeIngredient: recipe.ingredients.map(ingredientLine),
    recipeInstructions: recipe.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text: step,
      url: `${url}#step-${index + 1}`,
    })),
    totalTime: recipe.totalTime,
    inLanguage: "en",
    mainEntityOfPage: url,
  };
  if (recipe.serving && recipe.serving !== recipe.yield) node.recipeYield.push(recipe.serving);
  if (recipe.prepTime && recipe.cookTime) {
    node.prepTime = recipe.prepTime;
    node.cookTime = recipe.cookTime;
  }
  if (recipe.cuisine) node.recipeCuisine = recipe.cuisine;
  if (recipe.nutrition) {
    node.nutrition = {
      "@type": "NutritionInformation",
      proteinContent: recipe.nutrition.proteinContent,
      calories: recipe.nutrition.calorieContent,
    };
  }
  const video = videoObjectLd(recipe.video, imageUrl);
  if (video) node.video = video;
  return {
    "@context": "https://schema.org",
    "@graph": [node, breadcrumbLd(site, crumbItems)],
  };
}

function nutritionBlock(nutrition) {
  if (!nutrition) return "";
  const sources = nutrition.sources
    .map((source) => {
      const link = externalLink(source.url, source.name);
      return `<li>${link} <span class="fdc">FDC ${escapeHtml(source.fdcId)}</span> — ${escapeHtml(source.amount)}</li>`;
    })
    .join("");
  return `<section class="nutrition-block" id="nutrition">
    <h2>Nutrition estimate</h2>
    <p><strong>${escapeHtml(nutrition.proteinLabel)}</strong> and <strong>${escapeHtml(nutrition.caloriesLabel)}</strong>, ${escapeHtml(nutrition.scope)}.</p>
    <p>${escapeHtml(nutrition.caveat)}</p>
    <details class="usda">
      <summary>USDA FoodData Central sources</summary>
      <ul>${sources}</ul>
      <p>Records: ${externalLink("https://fdc.nal.usda.gov/", "USDA FoodData Central")}.</p>
    </details>
  </section>`;
}

export function renderRecipe(site, recipe, collection) {
  const crumbItems = [
    { label: "Home", href: "/" },
    ...(collection
      ? [{ label: collection.title, href: `/collections/${collection.slug}/` }]
      : []),
    { label: recipe.title, href: `/recipes/${recipe.slug}/`, path: `/recipes/${recipe.slug}/` },
  ];
  const series = collection
    ? `<p class="series-link">Part of <a href="${sitePath(site, `/collections/${collection.slug}/`)}">${escapeHtml(collection.title)}</a>.</p>`
    : "";
  const notes = recipe.notes.length
    ? `<section class="notes" id="notes"><h2>Notes</h2><ul>${recipe.notes
        .map((note) => `<li>${richText(note)}</li>`)
        .join("")}</ul></section>`
    : "";
  const temps = recipe.temperatures.length
    ? `<p class="temp-line">Temperatures: ${recipe.temperatures.map((item) => escapeHtml(item)).join(", ")}.</p>`
    : "";
  const serving = recipe.serving
    ? `<p class="yield-line">Serving: ${escapeHtml(recipe.serving)}</p>`
    : "";
  const credit = recipe.photoCredit ? `<figcaption class="photo-credit">${richText(recipe.photoCredit)}</figcaption>` : "";
  const main = `<article class="recipe wrap">
    <p class="print-url">${escapeHtml(pageUrl(site, `/recipes/${recipe.slug}/`))}</p>
    ${breadcrumbs(site, crumbItems)}
    <header class="recipe-head">
      ${series}
      <h1>${escapeHtml(recipe.title)}</h1>
      <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(recipe.datePublished)}">${escapeHtml(formatDate(recipe.datePublished))}</time></p>
      <p class="lede">${escapeHtml(recipe.description)}</p>
      ${tagLinks(site, recipe.tags)}
      ${disclaimerNote()}
    </header>
    <div class="stats" aria-label="Time, yield, and nutrition estimate">
      ${stat("Prep", recipe.prepLabel)}
      ${stat("Cook", recipe.cookLabel)}
      ${stat("Total", recipe.totalLabel)}
      ${stat("Yield", recipe.yieldLabel)}
      ${recipe.nutrition ? stat("Protein", recipe.nutrition.proteinLabel) : ""}
      ${recipe.nutrition ? stat("Calories", recipe.nutrition.caloriesLabel) : ""}
    </div>
    <p class="time-summary">${escapeHtml(recipe.timeSummary)}</p>
    ${temps}
    <p class="no-print"><button class="print-btn" type="button" onclick="window.print()">Print recipe</button></p>
    <nav class="jump no-print" aria-label="On this page">
      <a href="#ingredients">Ingredients</a>
      <a href="#steps">Steps</a>
      ${recipe.nutrition ? `<a href="#nutrition">Nutrition estimate</a>` : ""}
    </nav>
    <figure class="hero-photo">
      <img src="${sitePath(site, recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" fetchpriority="high">
      ${credit}
    </figure>
    ${videoFrame(recipe.video)}
    <div class="recipe-columns">
      <section class="ingredients-panel" id="ingredients" aria-labelledby="ingredients-heading">
        <h2 id="ingredients-heading">Ingredients</h2>
        <p class="yield-line">Yield: ${escapeHtml(recipe.yield)}</p>
        ${serving}
        ${ingredientList(recipe.ingredients)}
      </section>
      <section id="steps" aria-labelledby="steps-heading">
        <h2 id="steps-heading">Steps</h2>
        <ol class="steps">${recipe.steps
          .map((step, index) => `<li id="step-${index + 1}">${escapeHtml(step)}</li>`)
          .join("")}</ol>
      </section>
    </div>
    ${notes}
    ${nutritionBlock(recipe.nutrition)}
  </article>`;
  return documentHtml({
    site,
    title: `${recipe.title} | ${site.name}`,
    description: recipe.description,
    canonicalPath: `/recipes/${recipe.slug}/`,
    image: recipe.image,
    imageAlt: recipe.imageAlt,
    ogType: "article",
    jsonLd: recipeJsonLd(site, recipe, crumbItems),
    main,
    current: "recipes",
  });
}

function card(site, recipe) {
  const search = [
    recipe.title,
    recipe.description,
    recipe.yield,
    recipe.serving || "",
    recipe.category,
    recipe.cuisine || "",
    ...recipe.tags,
    ...recipe.keywords,
    ...recipe.ingredients.map(ingredientLine),
    recipe.nutrition?.proteinLabel || "",
    recipe.nutrition?.caloriesLabel || "",
  ]
    .join(" ")
    .toLowerCase();
  const kicker = recipe.tags.find((tag) => tag !== "High-protein") || recipe.tags[0];
  const estimate = recipe.nutrition
    ? `<p class="card-protein">${escapeHtml(recipe.nutrition.proteinLabel)} · ${escapeHtml(recipe.nutrition.caloriesLabel)}</p>`
    : "";
  const badge = recipe.video?.type === "short" && recipe.video.id ? `<span class="badge">Short</span>` : "";
  const href = sitePath(site, `/recipes/${recipe.slug}/`);
  return `<article class="card" data-recipe data-search="${escapeHtml(search)}">
    <a class="card-media" href="${href}">
      <img src="${sitePath(site, recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}" loading="lazy">
      ${badge}
    </a>
    <div class="card-body">
      <p class="kicker">${escapeHtml(kicker)}</p>
      <h3><a href="${href}">${escapeHtml(recipe.title)}</a></h3>
      <p class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}</p>
      ${estimate}
      ${tagLinks(site, recipe.tags)}
    </div>
  </article>`;
}

const SHORT_IMAGE_FALLBACK = {
  "iztB4-hZWBo": { image: "/images/crispy-buffalo-chicken-lettuce-wraps.jpg", imageAlt: "YouTube thumbnail for Crispy Buffalo Chicken Lettuce Wraps." },
};

const LONG_SHOWCASE = {
  pI668jX3Mag: {
    image: "/images/7-high-protein-new-year-reset-dinners.jpg",
    summary: "Seven high-protein reset dinners, each ready in 25 minutes or less, with 33 to 44 g protein per serving.",
    recipes: "7",
  },
  f44CyW8OghA: {
    image: "/images/7-high-protein-christmas-recipes.jpg",
    summary: "Classic holiday flavors with lighter ingredients, simple grocery staples, and satisfying portions.",
    recipes: "7",
  },
};

function shortCard(site, video, recipe) {
  const fallback = SHORT_IMAGE_FALLBACK[video.id] || {};
  const image = recipe?.image || fallback.image || "/images/channel-avatar.png";
  const imageAlt = recipe?.imageAlt || fallback.imageAlt || video.title;
  const href = recipe ? sitePath(site, `/recipes/${recipe.slug}/`) : video.url || `https://www.youtube.com/watch?v=${video.id}`;
  const external = recipe ? "" : ` target="_blank" rel="noopener noreferrer"`;
  const extra = recipe ? "" : `<span class="sr-only"> (opens in a new tab)</span>`;
  const duration = formatDuration(video.durationIso);
  return `<article class="card short-card">
    <a class="card-media" href="${escapeHtml(href)}"${external}>
      <img src="${sitePath(site, image)}" width="1280" height="720" alt="${escapeHtml(imageAlt)}" loading="lazy">
      <span class="badge">Short</span>
      ${duration ? `<span class="duration">${escapeHtml(duration)}</span>` : ""}
    </a>
    <div class="card-body">
      <p class="kicker">Short · ${escapeHtml(formatDate(video.publishedAt.slice(0, 10)))}</p>
      <h3><a href="${escapeHtml(href)}"${external}>${escapeHtml(video.title)}${extra}</a></h3>
      ${recipe ? `<p class="card-meta"><a href="${sitePath(site, `/recipes/${recipe.slug}/`)}">Open the recipe</a></p>` : `<p class="card-meta">Watch on YouTube</p>`}
    </div>
  </article>`;
}

export function renderHome(site, recipes, collections, latestHtml = "", videos = { publicLongs: [], publicShorts: [] }) {
  const lede = "High-protein recipes in smaller portions, with the ingredients, amounts, steps, and times from each video.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.name,
        url: `${site.url}/`,
        description: site.description,
        inLanguage: "en",
        publisher: {
          "@type": "Organization",
          name: site.name,
          url: `${site.url}/`,
          logo: siteLogo(site),
          sameAs: [site.channelUrl],
        },
      },
      {
        "@type": "ItemList",
        name: "All recipes",
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
    ],
  };
  const eyebrow = site.domain || site.handle;
  const recipeByVideo = new Map(recipes.filter((recipe) => recipe.video?.id).map((recipe) => [recipe.video.id, recipe]));
  const featuredHtml = videos.publicLongs.length
    ? `<section class="featured-video" aria-labelledby="featured-video-heading">
        ${sectionHead("Full-length videos", `Featured <span>videos</span>`)}
        ${videos.publicLongs.map((featured, index) => {
          const showcase = LONG_SHOWCASE[featured.id] || {};
          const image = showcase.image || "/images/channel-avatar.png";
          const headingId = index === 0 ? ` id="featured-video-heading"` : "";
          const watch = featured.url || `https://www.youtube.com/watch?v=${featured.id}`;
          return `<article class="feature feature-solo">
          <a class="feature-media" href="${escapeHtml(watch)}" target="_blank" rel="noopener noreferrer">
            <img src="${sitePath(site, image)}" width="1280" height="720" alt="${escapeHtml(`YouTube thumbnail for ${featured.title}`)}">
            <span class="sr-only"> (opens in a new tab)</span>
          </a>
          <div class="feature-body">
            <p class="kicker">Long video · ${escapeHtml(formatDuration(featured.durationIso))} · ${escapeHtml(formatDate(featured.publishedAt.slice(0, 10)))}</p>
            <h2${headingId}>${escapeHtml(featured.title)}</h2>
            <p>${escapeHtml(showcase.summary || featured.title)}</p>
            <div class="stat-row" aria-label="Video details">
              <div class="stat-chip"><span class="stat-label">Length</span><span class="stat-value">${escapeHtml(formatDuration(featured.durationIso))}</span></div>
              <div class="stat-chip"><span class="stat-label">Recipes</span><span class="stat-value">${escapeHtml(showcase.recipes || "7")}</span></div>
              <div class="stat-chip"><span class="stat-label">Style</span><span class="stat-value">High-protein</span></div>
            </div>
            <p><a class="text-link" href="${escapeHtml(watch)}" target="_blank" rel="noopener noreferrer">Watch on YouTube<span class="sr-only"> (opens in a new tab)</span></a></p>
          </div>
        </article>`;
        }).join("")}
      </section>`
    : "";
  const shortsHtml = videos.publicShorts.length
    ? `<section class="shorts-section" aria-labelledby="shorts-heading">
        ${sectionHead("Newest first", `Recipe <span>shorts</span>`)}
        <p class="section-lede" id="shorts-heading">${videos.publicShorts.length} public Shorts from the channel.</p>
        <div class="grid shorts-grid">
          ${videos.publicShorts.map((video) => shortCard(site, video, recipeByVideo.get(video.id))).join("")}
        </div>
      </section>`
    : "";
  const main = `<div class="wrap">
    <header class="page-head hero">
      <span class="accent-bar" aria-hidden="true"></span>
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <h1>High-protein <span>recipes</span></h1>
      <p class="lede">${escapeHtml(lede)}</p>
    </header>
    ${featuredHtml}
    ${shortsHtml}
    ${latestHtml}
    <form class="search no-print" role="search" action="${sitePath(site, "/")}" method="get">
      <label for="q">Search recipes</label>
      <input id="q" name="q" type="search" placeholder="Try yogurt, chicken, oats" autocomplete="off" aria-controls="recipe-grid">
    </form>
    <noscript><p class="noscript-note">Search filters this list in the browser. Category links work without JavaScript, and every recipe is listed below.</p></noscript>
    <nav class="tag-nav no-print" aria-label="Categories">
      <ul class="tag-list">${site.tags
        .map((tag) => `<li><a href="${sitePath(site, `/tags/${tagSlug(tag.name)}/`)}">${escapeHtml(tag.name)}</a></li>`)
        .join("")}</ul>
    </nav>
    <div class="list-head">
      <h2>All recipes</h2>
      <p id="result-count">${recipes.length} recipes</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid" id="recipe-grid">
      ${recipes.map((recipe) => card(site, recipe)).join("")}
    </div>
  </div>`;
  return documentHtml({
    site,
    title: `${site.name} | High-protein recipes in smaller portions`,
    description: site.description,
    canonicalPath: "/",
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
    includeSearchScript: true,
  });
}

export function renderRecipesIndex(site, recipes) {
  const path = "/recipes/";
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Recipes", href: path, path },
  ];
  const lede = "Every recipe from the channel, with ingredients, steps, times, and a USDA FoodData Central estimate.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "All recipes",
        description: lede,
        url: pageUrl(site, path),
        isPartOf: { "@id": `${site.url}/#website` },
        mainEntity: { "@id": `${pageUrl(site, path)}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl(site, path)}#list`,
        name: "All recipes",
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<div class="wrap">
    ${breadcrumbs(site, crumbItems)}
    <header class="page-head">
      <p class="eyebrow">Recipes</p>
      <h1>All recipes</h1>
      <p class="lede">${escapeHtml(lede)}</p>
    </header>
    <form class="search no-print" role="search" action="${sitePath(site, path)}" method="get">
      <label for="q">Search recipes</label>
      <input id="q" name="q" type="search" placeholder="Try yogurt, chicken, oats" autocomplete="off" aria-controls="recipe-grid">
    </form>
    <div class="list-head">
      <h2>Recipes</h2>
      <p id="result-count">${recipes.length} recipes</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid" id="recipe-grid">
      ${recipes.map((recipe) => card(site, recipe)).join("")}
    </div>
  </div>`;
  return documentHtml({
    site,
    title: `All recipes | ${site.name}`,
    description: lede,
    canonicalPath: path,
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
    includeSearchScript: true,
  });
}

export function renderTag(site, tag, recipes) {
  const path = `/tags/${tagSlug(tag.name)}/`;
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: tag.name, href: path, path },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `${tag.name} recipes`,
        description: tag.description,
        url: pageUrl(site, path),
        isPartOf: { "@id": `${site.url}/#website` },
        mainEntity: { "@id": `${pageUrl(site, path)}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl(site, path)}#list`,
        name: tag.name,
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const main = `<div class="wrap">
    ${breadcrumbs(site, crumbItems)}
    <header class="page-head">
      <p class="eyebrow">Category</p>
      <h1>${escapeHtml(tag.name)}</h1>
      <p class="lede">${escapeHtml(tag.description)}</p>
    </header>
    <form class="search no-print" role="search" action="${sitePath(site, path)}" method="get">
      <label for="q">Search these recipes</label>
      <input id="q" name="q" type="search" placeholder="Filter by name or ingredient" autocomplete="off" aria-controls="recipe-grid">
    </form>
    <div class="list-head">
      <h2>Recipes</h2>
      <p id="result-count">${recipes.length === 1 ? "1 recipe" : `${recipes.length} recipes`}</p>
    </div>
    <p id="empty" class="empty" hidden>No recipes match that search.</p>
    <div class="grid" id="recipe-grid">
      ${recipes.map((recipe) => card(site, recipe)).join("")}
    </div>
  </div>`;
  const image = recipes[0]?.image || site.defaultImage;
  const imageAlt = recipes[0]?.imageAlt || site.defaultImageAlt;
  return documentHtml({
    site,
    title: `${tag.name} recipes | ${site.name}`,
    description: tag.description,
    canonicalPath: path,
    image,
    imageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
    includeSearchScript: true,
  });
}

export function renderCollection(site, collection, recipes) {
  const path = `/collections/${collection.slug}/`;
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: collection.title, href: path, path },
  ];
  const imageUrl = absoluteImage(site, collection.image);
  const url = pageUrl(site, path);
  const video = videoObjectLd(collection.video, imageUrl);
  const pageNode = {
    "@type": "CollectionPage",
    "@id": url,
    name: collection.title,
    description: collection.description,
    url,
    datePublished: collection.datePublished,
    inLanguage: "en",
    isPartOf: {
      "@type": "WebSite",
      name: site.name,
      url: `${site.url}/`,
    },
    mainEntity: { "@id": `${url}#list` },
  };
  if (video) pageNode.video = video;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      pageNode,
      {
        "@type": "ItemList",
        "@id": `${url}#list`,
        name: collection.title,
        numberOfItems: recipes.length,
        itemListElement: recipes.map((recipe, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/recipes/${recipe.slug}/`),
          name: recipe.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const items = recipes
    .map((recipe) => {
      const serving = recipe.serving ? ` · Serving: ${escapeHtml(recipe.serving)}` : "";
      const estimate = recipe.nutrition
        ? `<p>${escapeHtml(recipe.nutrition.proteinLabel)} · ${escapeHtml(recipe.nutrition.caloriesLabel)}, ${escapeHtml(recipe.nutrition.scope)}.</p>`
        : "";
      return `<li class="collection-item">
        <h3><a href="${sitePath(site, `/recipes/${recipe.slug}/`)}">${escapeHtml(recipe.title)}</a></h3>
        <p>${escapeHtml(recipe.timeSummary)}</p>
        <p>Yield: ${escapeHtml(recipe.yield)}${serving}</p>
        ${estimate}
      </li>`;
    })
    .join("");
  const credits = collection.photoCredits
    .map((credit) => `<li>${escapeHtml(credit.dish)}: ${escapeHtml(credit.photographer)}, ${externalLink(credit.url, credit.source)}.</li>`)
    .join("");
  const credit = collection.photoCredit
    ? `<figcaption class="photo-credit">${richText(collection.photoCredit)}</figcaption>`
    : "";
  const prep = collection.prepOrder
    ? `<section class="notes"><h2>Prep order</h2><ol>${collection.prepOrder.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol></section>`
    : "";
  const storage = collection.storageNotes
    ? `<section class="notes"><h2>Storing these meals</h2><ul>${collection.storageNotes
        .map((note) => {
          const also = note.also ? ` ${externalLink(note.also, "Also from this source")}` : "";
          return `<li><strong>${escapeHtml(note.title)}.</strong> ${escapeHtml(note.text)} ${externalLink(note.url, note.source)}.${also}</li>`;
        })
        .join("")}</ul></section>`
    : "";
  const timing = collection.timeSummary ? `<p class="time-summary">${escapeHtml(collection.timeSummary)}</p>` : "";
  const main = `<article class="collection wrap">
    <p class="print-url">${escapeHtml(url)}</p>
    ${breadcrumbs(site, crumbItems)}
    <header class="recipe-head">
      <p class="kicker">Long video · ${recipes.length} recipes</p>
      <h1>${escapeHtml(collection.title)}</h1>
      <p class="byline">${escapeHtml(site.name)} · <time datetime="${escapeHtml(collection.datePublished)}">${escapeHtml(formatDate(collection.datePublished))}</time></p>
      <p class="lede">${escapeHtml(collection.description)}</p>
      ${timing}
      ${disclaimerNote()}
    </header>
    <figure class="hero-photo">
      <img src="${sitePath(site, collection.image)}" width="${site.imageWidth}" height="${site.imageHeight}" alt="${escapeHtml(collection.imageAlt)}" fetchpriority="high">
      ${credit}
    </figure>
    ${videoFrame(collection.video)}
    <section class="nutrition-block">
      <h2>Nutrition estimates</h2>
      <p>${escapeHtml(collection.proteinNote)}</p>
    </section>
    <section>
      <h2>Recipes in this video</h2>
      <ol class="collection-list">${items}</ol>
    </section>
    ${prep}
    ${storage}
    <section class="notes">
      <h2>Note</h2>
      <p>${escapeHtml(collection.generalNote)}</p>
      <p>${externalLink(collection.generalNoteUrl, collection.generalNoteLinkLabel)}</p>
    </section>
    <section class="notes">
      <h2>Photo credits</h2>
      <ul>${credits}</ul>
    </section>
  </article>`;
  return documentHtml({
    site,
    title: `${collection.title} | ${site.name}`,
    description: collection.description,
    canonicalPath: path,
    image: collection.image,
    imageAlt: collection.imageAlt,
    ogType: "article",
    jsonLd,
    main,
    current: "recipes",
  });
}

export function renderAbout(site) {
  const path = "/about/";
  const description = "GLP1 Recipes publishes the written recipe for each video. Voiceovers on the channel are AI-generated. This is general information, not medical advice.";
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "About", href: path, path },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: `About ${site.name}`,
        url: pageUrl(site, path),
        description,
        isPartOf: {
          "@type": "WebSite",
          name: site.name,
          url: `${site.url}/`,
        },
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const eyebrow = site.domain || site.handle;
  const main = `<div class="wrap"><article class="prose">
    ${breadcrumbs(site, crumbItems)}
    <header class="page-head">
      <span class="accent-bar" aria-hidden="true"></span>
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <h1>About</h1>
    </header>
    <p>${escapeHtml(site.name)} is a YouTube channel (${escapeHtml(site.handle)}). Each video has a written recipe here, with the same ingredients, amounts, temperatures, and times, so a video description can link straight to the method.</p>
    <p>Voiceovers on the channel are AI-generated.</p>
    <p>Protein and calorie figures are a nutrition estimate from ${externalLink("https://fdc.nal.usda.gov/", "USDA FoodData Central")} for the amounts on the page. They are the rounded public figures, written as “about” that amount. Brands vary. Check the label on what you buy.</p>
    <p>Stock photo credits sit under the pictures.</p>
    <p>${escapeHtml(DISCLAIMER)}</p>
    <p>Watch the channel: ${externalLink(site.channelUrl, `${site.name} on YouTube`)}.</p>
    <p>New recipes are added as videos go up. The recipe file format, and the commands that add a recipe or fill in a video id after an upload, are documented in the project README.</p>
  </article></div>`;
  return documentHtml({
    site,
    title: `About | ${site.name}`,
    description,
    canonicalPath: path,
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "about",
  });
}

export function renderNotFound(site) {
  const description = "That page is not on this site. Browse the recipes instead.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Page not found",
    url: pageUrl(site, "/404.html"),
    description,
  };
  const main = `<div class="wrap"><div class="page-head">
    <p class="eyebrow">404</p>
    <h1>That page is not here</h1>
    <p class="lede">${escapeHtml(description)}</p>
    <p><a class="text-link" href="${sitePath(site, "/")}">Back to the recipes</a></p>
  </div></div>`;
  return documentHtml({
    site,
    title: `Page not found | ${site.name}`,
    description,
    canonicalPath: "/404.html",
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "recipes",
  });
}

export function renderSitemap(_site, urls) {
  const body = urls
    .map((url) => `  <url><loc>${url.loc}</loc><lastmod>${url.lastmod}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function renderRobots(site) {
  return `User-agent: *
Allow: /

Sitemap: ${site.url}/sitemap.xml
`;
}
