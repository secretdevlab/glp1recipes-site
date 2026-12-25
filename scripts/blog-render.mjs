import { escapeHtml, formatDate, ingredientLine, pageUrl, siteLogo, sitePath } from "./content.mjs";
import { AFFILIATE_NOTE, MEDICAL_NOTE, tagSlug } from "./blog.mjs";
import { documentHtml } from "./render.mjs";

function crumbs(site, items) {
  const list = items
    .map((item, index) => {
      const last = index === items.length - 1;
      const inner = last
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
      item: pageUrl(site, item.href),
    })),
  };
}

function pager(site, basePath, page, pages) {
  if (pages < 2) return "";
  const href = (number) => sitePath(site, number === 1 ? basePath : `${basePath}page/${number}/`);
  const newer = page > 1 ? `<a href="${href(page - 1)}" rel="prev">Newer</a>` : "<span>Newer</span>";
  const older = page < pages ? `<a href="${href(page + 1)}" rel="next">Older</a>` : "<span>Older</span>";
  return `<nav class="pager" aria-label="Articles"><p>${newer}<span>Page ${page} of ${pages}</span>${older}</p></nav>`;
}

function postCard(site, post) {
  const href = sitePath(site, `/blog/${post.slug}/`);
  const media = post.hero
    ? `<a class="card-media" href="${href}"><img src="${sitePath(site, post.hero)}" width="1280" height="720" alt="${escapeHtml(post.heroAlt)}" loading="lazy"></a>`
    : "";
  return `<article class="card">
    ${media}
    <div class="card-body">
      <p class="kicker">${escapeHtml(post.category)}</p>
      <h3><a href="${href}">${escapeHtml(post.title)}</a></h3>
      <p class="card-meta"><time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time> · ${post.readingMinutes} min read</p>
      <p>${escapeHtml(post.description)}</p>
    </div>
  </article>`;
}

export function latestArticlesHtml(site, posts) {
  if (!posts.length) return "";
  return `<section class="latest-articles" aria-labelledby="latest-articles-heading">
    <div class="section-head">
      <span class="accent-bar" aria-hidden="true"></span>
      <p class="pill">From the journal</p>
      <div class="list-head">
        <h2 id="latest-articles-heading">Latest articles</h2>
        <p><a class="text-link" href="${sitePath(site, "/blog/")}">All articles</a></p>
      </div>
    </div>
    <div class="grid">${posts.slice(0, 3).map((post) => postCard(site, post)).join("")}</div>
  </section>`;
}

function categoryNav(site, active) {
  const cats = ["Recipes", "Nutrition", "Guides", "Lifestyle", "Ingredients"];
  const all = `<li><a href="${sitePath(site, "/blog/")}"${active === "all" ? ' aria-current="page"' : ""}>All</a></li>`;
  const rest = cats
    .map((name) => {
      const current = active === name ? ' aria-current="page"' : "";
      return `<li><a href="${sitePath(site, `/blog/category/${tagSlug(name)}/`)}"${current}>${escapeHtml(name)}</a></li>`;
    })
    .join("");
  return `<nav class="tag-nav" aria-label="Blog categories"><ul class="tag-list">${all}${rest}</ul></nav>`;
}

export function renderBlogIndex(site, { posts, page, pages, heading, lede, path, activeCategory }) {
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/" },
  ];
  if (path !== "/blog/") crumbItems.push({ label: heading, href: path });
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        name: heading,
        description: lede,
        url: pageUrl(site, path),
      },
      {
        "@type": "ItemList",
        itemListElement: posts.map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: pageUrl(site, `/blog/${post.slug}/`),
          name: post.title,
        })),
      },
      breadcrumbLd(site, crumbItems),
    ],
  };
  const image = posts.find((post) => post.hero)?.hero || site.defaultImage;
  const imageAlt = posts.find((post) => post.hero)?.heroAlt || site.defaultImageAlt;
  const main = `<div class="wrap">
    ${crumbs(site, crumbItems)}
    <header class="page-head">
      <p class="eyebrow">Journal</p>
      <h1>${escapeHtml(heading)}</h1>
      <p class="lede">${escapeHtml(lede)}</p>
    </header>
    ${categoryNav(site, activeCategory)}
    <div class="grid blog-list">
      ${posts.map((post) => postCard(site, post)).join("") || "<p>No articles in this list yet.</p>"}
    </div>
    ${pager(site, path, page, pages)}
  </div>`;
  return documentHtml({
    site,
    title: page > 1 ? `${heading}, page ${page} | ${site.name}` : `${heading} | ${site.name}`,
    description: lede,
    canonicalPath: page > 1 ? `${path}page/${page}/` : path,
    image,
    imageAlt,
    ogType: "website",
    jsonLd,
    main,
    current: "blog",
  });
}

function youtubeBlock(id, recipes) {
  const match = recipes.find((recipe) => recipe.video?.id === id);
  const title = match ? match.video.title : "GLP1 Recipes on YouTube";
  return `<div class="video-block no-print">
    <div class="video-frame">
      <iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(id)}" title="${escapeHtml(`YouTube video: ${title}`)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <p class="video-caption"><a href="https://www.youtube.com/watch?v=${escapeHtml(id)}" target="_blank" rel="noopener noreferrer">Watch “${escapeHtml(title)}” on YouTube<span class="sr-only"> (opens in a new tab)</span></a></p>
  </div>`;
}

function linkedRecipeCard(site, recipe) {
  const estimate = recipe.nutrition
    ? `<span class="card-meta">${escapeHtml(recipe.nutrition.proteinLabel)} · ${escapeHtml(recipe.nutrition.caloriesLabel)}</span>`
    : "";
  return `<a class="recipe-link-card" href="${sitePath(site, `/recipes/${recipe.slug}/`)}">
    <img src="${sitePath(site, recipe.image)}" width="${recipe.imageWidth}" height="${recipe.imageHeight}" alt="${escapeHtml(recipe.imageAlt)}">
    <span>
      <span class="kicker">Recipe</span>
      <strong>${escapeHtml(recipe.title)}</strong>
      <span class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yieldLabel)}</span>
      ${estimate}
    </span>
  </a>`;
}

function linkList(title, items) {
  if (!items.length) return "";
  const rows = items
    .map((item) => `<li><a href="${escapeHtml(item.url)}" target="_blank" rel="sponsored nofollow noopener">${escapeHtml(item.name)}<span class="sr-only"> (opens in a new tab)</span></a>${item.note ? `<span class="card-meta">${escapeHtml(item.note)}</span>` : ""}</li>`)
    .join("");
  return `<section class="shop-list"><h2>${escapeHtml(title)}</h2><ul>${rows}</ul></section>`;
}

function embeddedRecipeHtml(recipe) {
  const groups = new Map();
  for (const ingredient of recipe.ingredients) {
    const name = ingredient.group || "";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(ingredient);
  }
  const lists = [...groups.entries()]
    .map(([name, items]) => {
      const heading = name ? `<h3>${escapeHtml(name)}</h3>` : "";
      const rows = items
        .map((item) => `<li><span class="amount">${escapeHtml(item.amount || "")}</span> <span class="item">${escapeHtml(item.item)}</span></li>`)
        .join("");
      return `${heading}<ul class="ingredients">${rows}</ul>`;
    })
    .join("");
  const steps = recipe.steps.map((step, index) => `<li id="post-step-${index + 1}">${escapeHtml(step)}</li>`).join("");
  return `<section class="embedded-recipe" id="recipe">
    <h2>${escapeHtml(recipe.title)}</h2>
    <p>${escapeHtml(recipe.description)}</p>
    <p class="card-meta">${escapeHtml(recipe.totalLabel)} · ${escapeHtml(recipe.yield)}</p>
    <h3>Ingredients</h3>
    ${lists}
    <h3>Steps</h3>
    <ol class="steps">${steps}</ol>
  </section>`;
}

function recipeJsonLd(site, post, recipe) {
  const url = pageUrl(site, `/blog/${post.slug}/`);
  const image = post.hero ? `${site.url}${post.hero}` : `${site.url}${site.defaultImage}`;
  return {
    "@type": "Recipe",
    "@id": `${url}#recipe`,
    name: recipe.title,
    description: recipe.description,
    image: [image],
    author: { "@type": "Organization", name: site.name, url: site.channelUrl, logo: siteLogo(site) },
    datePublished: post.date,
    recipeYield: recipe.yieldCount ? [String(recipe.yieldCount), recipe.yield] : recipe.yield,
    recipeIngredient: recipe.ingredients.map((item) => ingredientLine(item)),
    recipeInstructions: recipe.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text: step,
    })),
    totalTime: recipe.totalTime,
    mainEntityOfPage: url,
  };
}

function sourcesHtml(sources) {
  if (!sources?.length) return "";
  const items = sources
    .map((source) => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)}<span class="sr-only"> (opens in a new tab)</span></a></li>`)
    .join("");
  return `<section class="notes" id="sources"><h2>Sources</h2><ul>${items}</ul></section>`;
}

export function renderPost(site, post, recipes, related) {
  const path = `/blog/${post.slug}/`;
  const url = pageUrl(site, path);
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/" },
    { label: post.title, href: path },
  ];
  const image = post.hero || site.defaultImage;
  const imageAlt = post.heroAlt || site.defaultImageAlt;
  const graph = [
    {
      "@type": ["BlogPosting", "Article"],
      "@id": `${url}#article`,
      headline: post.title,
      description: post.description,
      image: [`${site.url}${image}`],
      datePublished: post.date,
      author: { "@type": "Organization", name: "GLP1 Recipes", url: `${site.url}/`, logo: siteLogo(site) },
      publisher: { "@type": "Organization", name: site.name, url: `${site.url}/`, logo: siteLogo(site) },
      mainEntityOfPage: url,
      articleSection: post.category,
      keywords: post.tags.join(", "),
      inLanguage: "en",
    },
    breadcrumbLd(site, crumbItems),
  ];
  if (post.recipe?.totalTime) graph.push(recipeJsonLd(site, post, post.recipe));
  const linked = post.recipes
    .map((slug) => recipes.find((recipe) => recipe.slug === slug))
    .filter(Boolean);
  const relatedHtml = related.length
    ? `<section><h2>More articles</h2><div class="grid">${related.map((item) => postCard(site, item)).join("")}</div></section>`
    : "";
  const hero = post.hero
    ? `<figure class="hero-photo">
      <img src="${sitePath(site, post.hero)}" width="1280" height="720" alt="${escapeHtml(post.heroAlt)}" fetchpriority="high">
      ${post.heroCredit ? `<figcaption class="photo-credit">${escapeHtml(post.heroCredit)}</figcaption>` : ""}
    </figure>`
    : "";
  const main = `<article class="post wrap">
    ${crumbs(site, crumbItems)}
    ${post.affiliate ? `<p class="affiliate-note">${escapeHtml(AFFILIATE_NOTE)}</p>` : ""}
    <header class="recipe-head">
      <p class="kicker"><a href="${sitePath(site, `/blog/category/${tagSlug(post.category)}/`)}">${escapeHtml(post.category)}</a></p>
      <h1>${escapeHtml(post.title)}</h1>
      <p class="byline">GLP1 Recipes · <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time> · ${post.readingMinutes} min read</p>
      <p class="lede">${escapeHtml(post.description)}</p>
    </header>
    ${hero}
    ${post.youtube.map((id) => youtubeBlock(id, recipes)).join("")}
    <div class="post-body">${post.html}</div>
    ${linked.length ? `<section class="related-recipes"><h2>Recipes from the channel</h2><div class="recipe-link-list">${linked.map((recipe) => linkedRecipeCard(site, recipe)).join("")}</div></section>` : ""}
    ${post.recipe ? embeddedRecipeHtml(post.recipe) : ""}
    ${linkList("Kitchen tools", post.tools)}
    ${linkList("Shop this post", post.products)}
    ${sourcesHtml(post.healthSources)}
    <p class="medical-note">${escapeHtml(MEDICAL_NOTE)}</p>
    ${relatedHtml}
    <p class="back-link"><a class="text-link" href="${sitePath(site, "/blog/")}">Back to the blog</a></p>
  </article>`;
  return documentHtml({
    site,
    title: `${post.title} | ${site.name}`,
    description: post.description,
    canonicalPath: path,
    image,
    imageAlt,
    ogType: "article",
    jsonLd: { "@context": "https://schema.org", "@graph": graph },
    main,
    current: "blog",
  });
}

export function renderDisclosure(site) {
  const path = "/disclosure/";
  const description = "GLP1 Recipes participates in the Amazon Services LLC Associates Program.";
  const crumbItems = [
    { label: "Home", href: "/" },
    { label: "Affiliate disclosure", href: path },
  ];
  const main = `<article class="prose wrap">
    ${crumbs(site, crumbItems)}
    <header class="page-head">
      <h1>Affiliate disclosure</h1>
    </header>
    <p>GLP1 Recipes participates in the Amazon Services LLC Associates Program, an affiliate advertising program designed to provide a means for sites to earn advertising fees by advertising and linking to Amazon.com.</p>
    <p>When a link on this site is an affiliate link, GLP1 Recipes may earn a commission if you buy through it. That does not change the price you pay.</p>
    <p>As an Amazon Associate I earn from qualifying purchases.</p>
    <p class="disclaimer-note">General info, not medical advice; talk to your doctor.</p>
  </article>`;
  return documentHtml({
    site,
    title: `Affiliate disclosure | ${site.name}`,
    description,
    canonicalPath: path,
    image: site.defaultImage,
    imageAlt: site.defaultImageAlt,
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebPage", name: "Affiliate disclosure", url: pageUrl(site, path), description },
        breadcrumbLd(site, crumbItems),
      ],
    },
    main,
    current: "disclosure",
  });
}

function rfc822(iso) {
  return new Date(`${iso}T00:00:00Z`).toUTCString();
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderFeed(site, posts) {
  const items = posts.slice(0, 50).map((post) => `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${pageUrl(site, `/blog/${post.slug}/`)}</link>
      <guid>${pageUrl(site, `/blog/${post.slug}/`)}</guid>
      <pubDate>${rfc822(post.date)}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(site.name)}</title>
    <link>${site.url}/blog/</link>
    <description>${escapeXml("Articles from GLP1 Recipes.")}</description>
${items}
  </channel>
</rss>
`;
}
