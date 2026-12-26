import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DISCLAIMER, ingredientLine, loadAll, pageUrl, stripTemperatures, tagSlug } from "./content.mjs";
import { loadPosts, MEDICAL_NOTE, parseFrontMatter, tagSlug as blogTag } from "./blog.mjs";
import { renderPost } from "./blog-render.mjs";
import { seedLock } from "./seed-lock.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const errors = [];

function fail(message) {
  errors.push(message);
}

function decode(html) {
  return html
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function read(relativePath) {
  const file = join(out, relativePath);
  if (!existsSync(file)) {
    fail(`missing ${relativePath}`);
    return "";
  }
  return readFileSync(file, "utf8");
}

function pageText(html) {
  const withoutJson = html.replace(/<script[\s\S]*?<\/script>/g, " ");
  const withoutSr = withoutJson.replaceAll('<span class="sr-only"> (opens in a new tab)</span>', "");
  return decode(withoutSr.replace(/<[^>]+>/g, ""));
}

function extractJsonLd(html) {
  const blocks = [];
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let match;
  while ((match = re.exec(html))) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch (error) {
      fail(`JSON-LD did not parse: ${error.message}`);
    }
  }
  return blocks;
}

function nodesOf(data, type) {
  if (!data) return [];
  const graph = data["@graph"] || [data];
  return graph.filter((node) => node["@type"] === type);
}

function walkStrings(value, fn) {
  if (typeof value === "string") fn(value);
  else if (Array.isArray(value)) value.forEach((item) => walkStrings(item, fn));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => walkStrings(item, fn));
}

function allowedHosts(site) {
  return new Set([
    new URL(site.url).hostname,
    "www.youtube.com",
    "www.youtube-nocookie.com",
    "fdc.nal.usda.gov",
    "www.fsis.usda.gov",
    "www.foodsafety.gov",
    "www.niddk.nih.gov",
    "www.pexels.com",
    "www.mayoclinic.org",
    "my.clevelandclinic.org",
    "www.myplate.gov",
    "www.fda.gov",
    "www.accessdata.fda.gov",
    "medlineplus.gov",
    "www.amazon.com",
    "schema.org",
    "www.googletagmanager.com",
  ]);
}

function assertUrls(html, where, hosts) {
  const found = new Set();
  for (const match of html.matchAll(/(?:href|src|content)="(https?:\/\/[^"]+)"/g)) found.add(match[1]);
  for (const block of extractJsonLd(html)) {
    walkStrings(block, (value) => {
      if (value.startsWith("http://") || value.startsWith("https://")) found.add(value);
    });
  }
  for (const url of found) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      fail(`${where} has an unparseable URL ${url}`);
      continue;
    }
    if (parsed.protocol !== "https:") fail(`${where} uses a non-HTTPS URL ${url}`);
    if (!hosts.has(parsed.hostname)) fail(`${where} links to unexpected host ${parsed.hostname} (${url})`);
  }
}

function assertTemps(text, where) {
  const leftover = stripTemperatures(text);
  if (leftover.includes("°F") || leftover.includes("°C")) {
    fail(`${where} has a temperature that is not Fahrenheit then Celsius`);
  }
}

const BANNED = [
  "our own recipe",
  "our version",
  "house recipe",
  "weight loss",
  "lose weight",
  "clinically proven",
];

if (!existsSync(out)) fail("_site is missing. Run node scripts/build.mjs first.");

const { site, recipes, collections } = loadAll(root);
const hosts = allowedHosts(site);
const recipeBySlug = new Map(recipes.map((recipe) => [recipe.slug, recipe]));

for (const slug of Object.keys(seedLock)) {
  if (!recipeBySlug.has(slug)) fail(`seed recipe ${slug} is missing from recipes/`);
}
if (Object.keys(seedLock).length !== 26) fail("seed lock should cover the 26 imported recipes");

const home = read("index.html");
const recipesIndex = read("recipes/index.html");
const about = read("about/index.html");
const robots = read("robots.txt");
const sitemap = read("sitemap.xml");
const css = read("css/site.css");
const homeText = pageText(home);
const aboutText = pageText(about);

if (!home.includes('href="/blog/"') || !home.includes("Latest articles")) fail("home page is missing the blog");
if (!recipesIndex.includes("All recipes")) fail("recipes index is missing its heading");
for (const recipe of recipes) {
  if (!recipesIndex.includes(`/recipes/${recipe.slug}/`)) fail(`recipes index is missing ${recipe.slug}`);
}
if (!home.includes("As an Amazon Associate I earn from qualifying purchases.")) {
  fail("footer is missing the Amazon Associate line");
}
if (!home.includes('href="/disclosure/"')) fail("footer is missing the disclosure link");
if (!home.includes(site.channelUrl)) fail("home page is missing the YouTube channel link");
if (!about.includes(site.channelUrl)) fail("about page is missing the YouTube channel link");
if (!aboutText.includes("AI-generated")) fail("about page must say the voiceovers are AI-generated");
if (!aboutText.includes(DISCLAIMER)) fail("about page is missing the medical disclaimer");
if (!aboutText.includes("USDA FoodData Central")) fail("about page must call nutrition an estimate from USDA FoodData Central");
if (!robots.includes(`Sitemap: ${site.url}/sitemap.xml`) || !robots.includes("Allow: /")) {
  fail("robots.txt must allow crawling and point at the sitemap");
}
if (site.domain) {
  const rootCname = existsSync(join(root, "CNAME")) ? readFileSync(join(root, "CNAME"), "utf8").trim() : "";
  if (rootCname !== site.domain) fail(`repository CNAME must be exactly ${site.domain}`);
  const cnameFile = join(out, "CNAME");
  const cname = existsSync(cnameFile) ? readFileSync(cnameFile, "utf8").trim() : "";
  if (cname !== site.domain) fail(`built CNAME must be ${site.domain}`);
} else if (existsSync(join(out, "CNAME")) || existsSync(join(root, "CNAME"))) {
  fail("CNAME should be omitted until site.json url uses a custom domain");
}
if (!css.includes("@media print") || !css.includes(".video-block") || !css.includes("prefers-reduced-motion")) {
  fail("stylesheet is missing print or reduced-motion rules");
}
if (!existsSync(join(out, "js/home.js"))) fail("home script was not copied");
for (const file of ["favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png", "images/logo.png", "images/channel-avatar.png"]) {
  if (!existsSync(join(out, file))) fail(`missing ${file}`);
}
if (!home.includes('src="/images/logo.png"') || !about.includes('src="/images/logo.png"')) {
  fail("header, footer, or about is missing the channel logo");
}
if (!home.includes('href="/favicon.ico"') || !home.includes("apple-touch-icon") || !home.includes("favicon-32x32.png")) {
  fail("homepage is missing the favicon links");
}
if (!home.includes(`${site.url}/images/channel-avatar.png`)) fail("homepage JSON-LD is missing the channel logo");
for (const font of ["newsreader-600.woff2", "newsreader-700.woff2", "nunito-sans-400.woff2", "nunito-sans-600.woff2", "nunito-sans-700.woff2"]) {
  if (!existsSync(join(out, "fonts", font))) fail(`missing font ${font}`);
}

const htmlFiles = [];
function collectHtml(dir, prefix = "") {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${name.name}` : name.name;
    if (name.isDirectory()) collectHtml(join(dir, name.name), relative);
    else if (name.name.endsWith(".html")) htmlFiles.push(relative);
  }
}
collectHtml(out);

const GA_ID = "G-DPD6RYDHQY";
const gaSnippet = `<!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
  <script>window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', '${GA_ID}');</script>`;
for (const file of htmlFiles) {
  if (!read(file).includes(gaSnippet)) fail(`${file} is missing the Google tag ${GA_ID}`);
}
const rawSite = htmlFiles.map((file) => read(file)).join("\n") + css;
for (const id of ["G-09VE7E6WWZ", "GTM-PKR9ZFGX"]) {
  if (rawSite.includes(id)) fail(`published output includes forbidden analytics id ${id}`);
}
const withoutApproved = rawSite.replaceAll(gaSnippet, "");
if (/googletagmanager|google-analytics|gtag\/js|gtag\(|GTM-/i.test(withoutApproved)) {
  fail("unexpected analytics snippet found");
}
const bannedScan = htmlFiles.map((file) => pageText(read(file))).join("\n");
for (const phrase of BANNED) {
  if (bannedScan.toLowerCase().includes(phrase)) fail(`published HTML contains "${phrase}"`);
}
for (const file of htmlFiles) {
  const text = pageText(read(file));
  if (!text.includes(DISCLAIMER)) fail(`${file} is missing the medical disclaimer`);
}

for (const recipe of recipes) {
  const lock = seedLock[recipe.slug];
  if (lock) {
    if (recipe.title !== lock.title) fail(`${recipe.slug} title drifted from the seed lock`);
    if (recipe.description !== lock.description) fail(`${recipe.slug} description drifted from the seed lock`);
    if (recipe.yield !== lock.yield || recipe.yieldCount !== lock.yieldCount) fail(`${recipe.slug} yield drifted from the seed lock`);
    if ((recipe.serving || null) !== (lock.serving || null)) fail(`${recipe.slug} serving drifted from the seed lock`);
    if (recipe.timeSummary !== lock.timeSummary || recipe.totalTime !== lock.totalTime) {
      fail(`${recipe.slug} time drifted from the seed lock`);
    }
    if (JSON.stringify(recipe.temperatures) !== JSON.stringify(lock.temperatures)) {
      fail(`${recipe.slug} temperatures drifted from the seed lock`);
    }
    if (JSON.stringify(recipe.ingredients.map(ingredientLine)) !== JSON.stringify(lock.ingredients)) {
      fail(`${recipe.slug} ingredients drifted from the seed lock`);
    }
    if (JSON.stringify(recipe.steps) !== JSON.stringify(lock.steps)) fail(`${recipe.slug} steps drifted from the seed lock`);
    if (JSON.stringify(recipe.notes) !== JSON.stringify(lock.notes)) fail(`${recipe.slug} notes drifted from the seed lock`);
    if (recipe.nutrition?.proteinLabel !== lock.proteinLabel || recipe.nutrition?.caloriesLabel !== lock.caloriesLabel) {
      fail(`${recipe.slug} nutrition labels drifted from the seed lock`);
    }
    if (recipe.nutrition?.scope !== lock.scope) fail(`${recipe.slug} nutrition scope drifted from the seed lock`);
    if (JSON.stringify(recipe.nutrition?.sources.map((source) => source.fdcId)) !== JSON.stringify(lock.fdcIds)) {
      fail(`${recipe.slug} FDC ids drifted from the seed lock`);
    }
    if ((recipe.photoCredit || null) !== (lock.photoCredit || null)) fail(`${recipe.slug} photo credit drifted from the seed lock`);
  }

  const relative = `recipes/${recipe.slug}/index.html`;
  const html = read(relative);
  const text = pageText(html);
  if (!html.includes(`<link rel="canonical" href="${pageUrl(site, `/recipes/${recipe.slug}/`)}">`)) {
    fail(`${recipe.slug} is missing its canonical URL`);
  }
  for (const key of ["og:title", "og:description", "og:image", "og:url", "og:type", "twitter:card"]) {
    if (!html.includes(`property="${key}"`) && !html.includes(`name="${key}"`)) {
      fail(`${recipe.slug} is missing ${key}`);
    }
  }
  if (!html.includes('onclick="window.print()"')) fail(`${recipe.slug} is missing a print button`);
  if (!html.includes(">Ingredients<") || !html.includes(">Steps<")) fail(`${recipe.slug} is missing ingredients or steps`);
  if (!text.includes(recipe.title)) fail(`${recipe.slug} is missing its title`);
  if (!text.includes(recipe.description)) fail(`${recipe.slug} is missing its intro`);
  if (!text.includes(recipe.yield)) fail(`${recipe.slug} is missing its yield`);
  if (!text.includes(recipe.timeSummary)) fail(`${recipe.slug} is missing its time summary`);
  for (const line of recipe.ingredients.map(ingredientLine)) {
    if (!text.includes(line)) fail(`${recipe.slug} page is missing ingredient "${line}"`);
  }
  recipe.steps.forEach((step, index) => {
    if (!text.includes(step)) fail(`${recipe.slug} page is missing step ${index + 1}`);
  });
  for (const note of recipe.notes) {
    if (!text.includes(note)) fail(`${recipe.slug} page is missing a note`);
  }
  for (const temperature of recipe.temperatures) {
    if (!text.includes(temperature)) fail(`${recipe.slug} page is missing temperature ${temperature}`);
  }
  if (recipe.photoCredit && !text.includes(recipe.photoCredit)) fail(`${recipe.slug} is missing its photo credit`);
  if (recipe.nutrition) {
    if (!text.includes(recipe.nutrition.proteinLabel) || !text.includes(recipe.nutrition.caloriesLabel)) {
      fail(`${recipe.slug} is missing its protein or calorie estimate`);
    }
    if (!text.includes("Nutrition estimate from USDA FoodData Central")) {
      fail(`${recipe.slug} does not label nutrition as a USDA FoodData Central estimate`);
    }
    for (const source of recipe.nutrition.sources) {
      if (!text.includes(`FDC ${source.fdcId}`)) fail(`${recipe.slug} is missing FDC ${source.fdcId}`);
      if (!text.includes(source.amount)) fail(`${recipe.slug} is missing USDA amount "${source.amount}"`);
    }
  }
  assertTemps(text, recipe.slug);
  assertUrls(html, recipe.slug, hosts);

  const blocks = extractJsonLd(html);
  if (blocks.length !== 1) fail(`${recipe.slug} should have one JSON-LD block`);
  const block = blocks[0];
  if (block?.["@context"] !== "https://schema.org") fail(`${recipe.slug} JSON-LD @context is wrong`);
  const recipeNodes = block ? nodesOf(block, "Recipe") : [];
  const crumbs = block ? nodesOf(block, "BreadcrumbList") : [];
  if (recipeNodes.length !== 1) fail(`${recipe.slug} JSON-LD needs one Recipe`);
  if (crumbs.length !== 1) fail(`${recipe.slug} JSON-LD needs one BreadcrumbList`);
  const node = recipeNodes[0] || {};
  if (node.name !== recipe.title) fail(`${recipe.slug} JSON-LD name mismatch`);
  if (node.description !== recipe.description) fail(`${recipe.slug} JSON-LD description mismatch`);
  if (node.datePublished !== recipe.datePublished) fail(`${recipe.slug} JSON-LD date mismatch`);
  if (node.totalTime !== recipe.totalTime) fail(`${recipe.slug} JSON-LD totalTime mismatch`);
  if (node["@type"] !== "Recipe") fail(`${recipe.slug} JSON-LD type mismatch`);
  const hasPrep = Object.hasOwn(node, "prepTime");
  const hasCook = Object.hasOwn(node, "cookTime");
  if (hasPrep !== hasCook) fail(`${recipe.slug} JSON-LD sets prepTime and cookTime separately`);
  if (recipe.prepTime || recipe.cookTime) {
    if (node.prepTime !== recipe.prepTime || node.cookTime !== recipe.cookTime) {
      fail(`${recipe.slug} JSON-LD prep/cook times do not match`);
    }
  } else if (hasPrep || hasCook) {
    fail(`${recipe.slug} JSON-LD includes a prep or cook time that was not paired in the data`);
  }
  const yieldValues = Array.isArray(node.recipeYield) ? node.recipeYield : [node.recipeYield];
  if (!yieldValues.includes(recipe.yield) || !yieldValues.includes(String(recipe.yieldCount))) {
    fail(`${recipe.slug} JSON-LD recipeYield is missing the count or the yield text`);
  }
  if (recipe.serving && !yieldValues.includes(recipe.serving)) fail(`${recipe.slug} JSON-LD is missing the serving text`);
  const expectedLines = recipe.ingredients.map(ingredientLine);
  if (JSON.stringify(node.recipeIngredient) !== JSON.stringify(expectedLines)) {
    fail(`${recipe.slug} JSON-LD ingredients do not match the page data`);
  }
  const instructionText = (node.recipeInstructions || []).map((step) => step.text);
  if (JSON.stringify(instructionText) !== JSON.stringify(recipe.steps)) {
    fail(`${recipe.slug} JSON-LD steps do not match the page data`);
  }
  if ((node.recipeInstructions || []).some((step, index) => step["@type"] !== "HowToStep" || step.position !== index + 1)) {
    fail(`${recipe.slug} JSON-LD steps are not numbered HowToStep items`);
  }
  if ((node.recipeInstructions || []).some((step) => /^\s*(step\s*)?\d+[\).\s]/i.test(step.text || ""))) {
    fail(`${recipe.slug} JSON-LD steps include a step number`);
  }
  const imageUrl = node.image?.[0]?.url;
  if (imageUrl !== `${site.url}${recipe.image}`) fail(`${recipe.slug} JSON-LD image URL is wrong`);
  if (node.image?.[0]?.["@type"] !== "ImageObject") fail(`${recipe.slug} JSON-LD image is not an ImageObject`);
  if (node.author?.name !== site.name) fail(`${recipe.slug} JSON-LD author mismatch`);
  if (node.suitableForDiet) fail(`${recipe.slug} JSON-LD must not claim a diet type`);
  const videoNodes = [];
  walkStrings(block, () => {});
  const graph = block["@graph"] || [];
  for (const item of graph) {
    if (item.video?.["@type"] === "VideoObject") videoNodes.push(item.video);
    if (item["@type"] === "VideoObject") videoNodes.push(item);
  }
  if (recipe.video?.id) {
    if (!html.includes(`youtube-nocookie.com/embed/${recipe.video.id}`)) fail(`${recipe.slug} does not embed its video`);
    if (!html.includes(recipe.video.url)) fail(`${recipe.slug} does not link to its YouTube video`);
    if (videoNodes.length !== 1) fail(`${recipe.slug} JSON-LD needs one VideoObject`);
    const videoNode = videoNodes[0] || {};
    if (videoNode.embedUrl !== `https://www.youtube.com/embed/${recipe.video.id}`) {
      fail(`${recipe.slug} JSON-LD embedUrl is wrong`);
    }
    if (videoNode.name !== recipe.video.title) fail(`${recipe.slug} JSON-LD video name mismatch`);
    if (videoNode.description !== recipe.video.description) fail(`${recipe.slug} JSON-LD video description mismatch`);
    if (videoNode.uploadDate !== recipe.video.uploadDate) fail(`${recipe.slug} JSON-LD uploadDate mismatch`);
    if (!Array.isArray(videoNode.thumbnailUrl) || videoNode.thumbnailUrl[0] !== imageUrl) {
      fail(`${recipe.slug} JSON-LD video thumbnail is wrong`);
    }
    if (recipe.video.duration && videoNode.duration !== recipe.video.duration) {
      fail(`${recipe.slug} JSON-LD video duration mismatch`);
    }
  } else {
    if (html.includes("youtube-nocookie.com/embed/")) fail(`${recipe.slug} embeds a video before an id is set`);
    if (videoNodes.length !== 0) fail(`${recipe.slug} JSON-LD includes VideoObject before an id is set`);
  }
  if (recipe.nutrition) {
    if (node.nutrition?.["@type"] !== "NutritionInformation") fail(`${recipe.slug} JSON-LD nutrition type is wrong`);
    if (node.nutrition?.proteinContent !== recipe.nutrition.proteinContent) fail(`${recipe.slug} JSON-LD proteinContent mismatch`);
    if (node.nutrition?.calories !== recipe.nutrition.calorieContent) fail(`${recipe.slug} JSON-LD calories mismatch`);
    for (const extra of ["fatContent", "carbohydrateContent", "sugarContent", "sodiumContent", "fiberContent"]) {
      if (node.nutrition?.[extra]) fail(`${recipe.slug} JSON-LD includes ${extra}, which was not in the seed`);
    }
  } else if (node.nutrition) {
    fail(`${recipe.slug} JSON-LD has nutrition that the recipe does not`);
  }
}

for (const slug of [
  "5-high-protein-breakfasts-small-appetites",
  "easy-high-protein-meal-prep-week",
  "7-high-protein-snacks-under-300-calories",
]) {
  if (!collections.some((collection) => collection.slug === slug)) fail(`missing collection ${slug}`);
}
for (const collection of collections) {
  const relative = `collections/${collection.slug}/index.html`;
  const html = read(relative);
  const text = pageText(html);
  if (!text.includes(collection.title) || !text.includes(collection.description)) {
    fail(`${collection.slug} is missing its title or description`);
  }
  if (!text.includes(collection.proteinNote)) fail(`${collection.slug} is missing its nutrition note`);
  if (!text.includes(collection.generalNote)) fail(`${collection.slug} is missing its cited note`);
  if (collection.timeSummary && !text.includes(collection.timeSummary)) fail(`${collection.slug} is missing its time summary`);
  for (const line of collection.prepOrder ?? []) {
    if (!text.includes(line)) fail(`${collection.slug} is missing a prep-order line`);
  }
  for (const note of collection.storageNotes ?? []) {
    if (!text.includes(note.title) || !text.includes(note.text)) fail(`${collection.slug} is missing storage note ${note.title}`);
  }
  for (const credit of collection.photoCredits) {
    if (!text.includes(credit.photographer) || !html.includes(credit.url)) {
      fail(`${collection.slug} is missing photo credit for ${credit.dish}`);
    }
  }
  if (collection.photoCredit && !text.includes(collection.photoCredit)) fail(`${collection.slug} is missing the thumbnail credit`);
  for (const slug of collection.recipes) {
    if (!html.includes(`/recipes/${slug}/`)) fail(`collection page does not link to ${slug}`);
  }
  const blocks = extractJsonLd(html);
  if (blocks.length !== 1 || blocks[0]?.["@context"] !== "https://schema.org") {
    fail(`${collection.slug} JSON-LD did not parse as schema.org`);
  }
  const page = blocks[0] ? nodesOf(blocks[0], "CollectionPage") : [];
  const list = blocks[0] ? nodesOf(blocks[0], "ItemList") : [];
  if (page.length !== 1 || list.length !== 1) fail(`${collection.slug} JSON-LD needs CollectionPage and ItemList`);
  if (list[0]?.itemListElement?.length !== collection.recipes.length) {
    fail(`${collection.slug} ItemList length does not match the recipes`);
  }
  if (collection.video?.id) {
    if (!html.includes(`youtube-nocookie.com/embed/${collection.video.id}`)) {
      fail(`${collection.slug} does not embed its video`);
    }
    if (page[0]?.video?.["@type"] !== "VideoObject") fail(`${collection.slug} JSON-LD is missing VideoObject`);
    if (page[0]?.video?.embedUrl !== `https://www.youtube.com/embed/${collection.video.id}`) {
      fail(`${collection.slug} JSON-LD embedUrl is wrong`);
    }
    if (page[0]?.video?.name !== collection.video.title) fail(`${collection.slug} JSON-LD video name mismatch`);
  } else if (page[0]?.video) {
    fail(`${collection.slug} JSON-LD includes a video before an id is set`);
  }
  assertUrls(html, collection.slug, hosts);
  assertTemps(text, collection.slug);
}

const homeBlocks = extractJsonLd(home);
if (homeBlocks.length !== 1 || homeBlocks[0]?.["@context"] !== "https://schema.org") fail("home JSON-LD did not parse");
const homeList = homeBlocks[0] ? nodesOf(homeBlocks[0], "ItemList") : [];
const homeSite = homeBlocks[0] ? nodesOf(homeBlocks[0], "WebSite") : [];
if (homeSite.length !== 1) fail("home JSON-LD needs a WebSite");
if (homeSite[0]?.name !== site.name) fail("home WebSite name mismatch");
if (homeList[0]?.itemListElement?.length !== recipes.length) fail("home ItemList does not list every recipe");
if (!home.includes('id="q"') || !home.includes('type="search"')) fail("home page is missing search");
for (const tag of site.tags) {
  const path = `tags/${tagSlug(tag.name)}/index.html`;
  const html = read(path);
  const text = pageText(html);
  if (!text.includes(tag.name)) fail(`tag page ${tag.name} is missing its heading`);
  if (!text.includes(tag.description)) fail(`tag page ${tag.name} is missing its description`);
  const blocks = extractJsonLd(html);
  if (blocks.length !== 1 || blocks[0]?.["@context"] !== "https://schema.org") fail(`${tag.name} JSON-LD did not parse`);
  const list = blocks[0] ? nodesOf(blocks[0], "ItemList") : [];
  const members = recipes.filter((recipe) => recipe.tags.includes(tag.name));
  if (list[0]?.itemListElement?.length !== members.length) fail(`${tag.name} ItemList length is wrong`);
}

const aboutBlocks = extractJsonLd(about);
if (aboutBlocks.length !== 1 || nodesOf(aboutBlocks[0], "AboutPage").length !== 1) {
  fail("about JSON-LD needs an AboutPage");
}

const posts = loadPosts(root, new Set(recipes.map((recipe) => recipe.slug)));
if (posts.length < 1) fail("no blog posts were loaded");
const disclosure = read("disclosure/index.html");
if (!disclosure.includes("Amazon Services LLC Associates Program")) fail("disclosure page is incomplete");
if (!disclosure.includes("GLP1 Recipes participates")) fail("disclosure page is missing the site name");
const blogIndex = read("blog/index.html");
const blogPageTwo = read("blog/page/2/index.html");
const feed = read("blog/feed.xml");
const starterOnBlog = blogIndex.includes("Easy High-Protein Meals")
  || readdirSync(join(out, "blog", "page"), { withFileTypes: true }).some((entry) => {
    if (!entry.isDirectory()) return false;
    const file = join(out, "blog", "page", entry.name, "index.html");
    return existsSync(file) && readFileSync(file, "utf8").includes("Easy High-Protein Meals");
  });
if (!starterOnBlog) fail("blog index is missing the starter post");
if (!blogPageTwo.includes("<article")) fail("blog page 2 is missing articles");
if (!feed.includes("<rss") || !feed.includes(posts[0].slug)) fail("blog feed is missing posts");
for (const post of posts) {
  const html = read(`blog/${post.slug}/index.html`);
  const text = pageText(html);
  if (!text.includes(MEDICAL_NOTE)) fail(`${post.slug} is missing the medical note`);
  if (!text.includes("GLP1 Recipes")) fail(`${post.slug} is missing the byline`);
  if (!html.includes('rel="canonical"') || !html.includes(`https://glp1recipe.com/blog/${post.slug}/`)) {
    fail(`${post.slug} is missing its canonical URL`);
  }
  if (!html.includes("BlogPosting") || !html.includes("Article")) fail(`${post.slug} is missing Article JSON-LD`);
  if (post.words < 800 || post.words > 1200) fail(`${post.slug} is ${post.words} words; aim for 800 to 1,200`);
  for (const source of post.healthSources) {
    if (!html.includes(source.url) || !text.includes(source.title)) fail(`${post.slug} is missing source ${source.title}`);
  }
  for (const slug of post.recipes) {
    if (!html.includes(`/recipes/${slug}/`)) fail(`${post.slug} is missing recipe link ${slug}`);
  }
  for (const id of post.youtube) {
    if (!html.includes(`youtube-nocookie.com/embed/${id}`)) fail(`${post.slug} is missing the YouTube embed ${id}`);
    if (!html.includes(`https://www.youtube.com/watch?v=${id}`)) fail(`${post.slug} is missing the YouTube link ${id}`);
  }
  if (post.products.length && !html.includes("Shop this post")) fail(`${post.slug} is missing Shop this post`);
  if (post.affiliate && !text.includes("This post contains affiliate links.")) fail(`${post.slug} is missing the affiliate note`);
  if (post.heroCredit && !text.includes(post.heroCredit)) fail(`${post.slug} is missing the photo credit`);
  assertUrls(html, post.slug, hosts);
  assertTemps(text, post.slug);
}
const templateRaw = readFileSync(join(root, "content", "blog", "_template.md"), "utf8");
const template = parseFrontMatter(templateRaw);
if (!template.data.products?.length || !template.data.tools?.length || !template.data.recipe?.title || !template.data.health_sources?.length) {
  fail("blog template is missing products, tools, sources, or an embedded recipe");
}
const fixtureHtml = renderPost(site, {
  ...posts[0],
  affiliate: true,
  products: [{ name: "Example skillet", url: "https://www.amazon.com/dp/EXAMPLE?tag=247deals0390-20", note: "A note" }],
  tools: [{ name: "Example thermometer", url: "https://www.amazon.com/dp/EXAMPLE2?tag=247deals0390-20", note: "" }],
  recipe: {
    ...template.data.recipe,
    ingredients: template.data.recipe.ingredients,
    steps: template.data.recipe.steps,
  },
  youtube: posts.find((post) => post.youtube.length)?.youtube.slice(0, 1) || ["QSyCzFjbTV4"],
  healthSources: posts[0].healthSources,
}, recipes, []);
if (!fixtureHtml.includes('rel="sponsored nofollow noopener"')) fail("affiliate links are missing sponsored rel");
if (!fixtureHtml.includes("Shop this post") || !fixtureHtml.includes("Kitchen tools")) fail("product sections are missing");
if (!fixtureHtml.includes("This post contains affiliate links.")) fail("affiliate disclosure is missing on a post with products");
if (!fixtureHtml.includes('"@type":"Recipe"') && !fixtureHtml.includes('"@type": "Recipe"')) {
  fail("embedded recipe is missing Recipe JSON-LD");
}
if (!fixtureHtml.includes(MEDICAL_NOTE)) fail("embedded fixture is missing the medical note");

const sitemapLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const usedTagPaths = site.tags
  .filter((tag) => recipes.some((recipe) => recipe.tags.includes(tag.name)))
  .map((tag) => pageUrl(site, `/tags/${tagSlug(tag.name)}/`));
const expectedLocs = new Set([
  pageUrl(site, "/"),
  pageUrl(site, "/about/"),
  pageUrl(site, "/disclosure/"),
  pageUrl(site, "/blog/"),
  pageUrl(site, "/recipes/"),
  ...posts.map((post) => pageUrl(site, `/blog/${post.slug}/`)),
  ...[...new Set(posts.map((post) => post.category))].map((category) => pageUrl(site, `/blog/category/${blogTag(category)}/`)),
  ...[...new Set(posts.flatMap((post) => post.tags))].map((tag) => pageUrl(site, `/blog/tag/${blogTag(tag)}/`)),
  ...recipes.map((recipe) => pageUrl(site, `/recipes/${recipe.slug}/`)),
  ...collections.map((collection) => pageUrl(site, `/collections/${collection.slug}/`)),
  ...usedTagPaths,
]);
for (const loc of expectedLocs) {
  if (!sitemapLocs.includes(loc)) fail(`sitemap is missing ${loc}`);
}
if (sitemapLocs.length !== expectedLocs.size) fail(`sitemap has ${sitemapLocs.length} URLs, expected ${expectedLocs.size}`);
if (!sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) fail("sitemap is missing the urlset namespace");

for (const recipe of recipes) {
  const imageName = recipe.image.replace(/^\/images\//, "");
  if (!existsSync(join(out, "images", imageName))) fail(`built image missing for ${recipe.slug}: ${recipe.image}`);
}

if (htmlFiles.length === 0) fail("no HTML pages were built");

if (errors.length) {
  console.error(`Check failed with ${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Checked ${recipes.length} recipe pages, ${posts.length} articles, ${collections.length} collections, ${site.tags.length} categories, and JSON-LD.`);
