import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ISO_DURATION = /^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(\d+H)?(\d+M)?(\d+S)?)?$/;
const TEMPERATURE = /^\d+°F \(\d+°C\)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const DISCLAIMER = "General info, not medical advice; talk to your doctor.";

const BANNED_PHRASES = [
  "our own recipe",
  "our version",
  "house recipe",
  "weight loss",
  "lose weight",
  "clinically proven",
  "builds muscle",
  "complete protein",
];

const BANNED_HOSTS = [
  "allrecipes.com",
  "seriouseats.com",
  "bbcgoodfood.com",
  "bonappetit.com",
  "eatingwell.com",
  "skinnytaste.com",
  "budgetbytes.com",
];

const PUBLIC_HOSTS = new Set([
  "fdc.nal.usda.gov",
  "www.fsis.usda.gov",
  "www.foodsafety.gov",
  "www.niddk.nih.gov",
  "www.pexels.com",
  "www.youtube.com",
  "www.youtube-nocookie.com",
]);

export const RECIPE_KEYS = new Set([
  "slug",
  "title",
  "description",
  "datePublished",
  "yield",
  "yieldLabel",
  "yieldCount",
  "serving",
  "prepTime",
  "prepLabel",
  "cookTime",
  "cookLabel",
  "totalTime",
  "totalLabel",
  "timeSummary",
  "temperatures",
  "tags",
  "cuisine",
  "category",
  "keywords",
  "ingredients",
  "steps",
  "notes",
  "nutrition",
  "video",
  "collection",
  "seriesOrder",
  "image",
  "imageAlt",
  "imageWidth",
  "imageHeight",
  "photoCredit",
]);

const VIDEO_KEYS = new Set([
  "id",
  "title",
  "url",
  "uploadDate",
  "duration",
  "type",
  "description",
  "pendingReplacement",
]);
const INGREDIENT_KEYS = new Set(["group", "amount", "item", "note"]);
const NUTRITION_KEYS = new Set([
  "proteinLabel",
  "proteinContent",
  "caloriesLabel",
  "calorieContent",
  "scope",
  "caveat",
  "sources",
  "attribution",
  "sourceUrl",
  "servings",
]);
const SOURCE_KEYS = new Set(["fdcId", "name", "amount", "url"]);
const COLLECTION_KEYS = new Set([
  "slug",
  "title",
  "description",
  "datePublished",
  "timeSummary",
  "sortOrder",
  "image",
  "imageAlt",
  "photoCredit",
  "video",
  "recipes",
  "proteinNote",
  "generalNote",
  "generalNoteUrl",
  "generalNoteLinkLabel",
  "photoCredits",
  "prepOrder",
  "storageNotes",
]);
const PHOTO_CREDIT_KEYS = new Set(["dish", "photographer", "url", "source"]);
const STORAGE_KEYS = new Set(["title", "text", "source", "url", "also"]);

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function jsonLdScript(data) {
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

export function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[month - 1]} ${day}, ${year}`;
}

export function tagSlug(name) {
  return name
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function pageUrl(site, path) {
  if (path === "/" || path === "") return `${site.url}/`;
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (/\.[a-z0-9]+$/i.test(clean)) return `${site.url}${clean}`;
  return `${site.url}${clean.endsWith("/") ? clean : `${clean}/`}`;
}

export function sitePath(site, path) {
  const base = site.base || "";
  if (!path || path === "/") return `${base}/`;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}${clean}`;
}

export function siteLogo(site) {
  return {
    "@type": "ImageObject",
    url: `${site.url}/images/channel-avatar.png`,
    width: 1254,
    height: 1254,
  };
}

export function loadPublicVideos(root) {
  const data = JSON.parse(readFileSync(join(root, "public-videos.json"), "utf8"));
  if (!Array.isArray(data.publicLongs) || !Array.isArray(data.publicShorts)) {
    fail("public-videos.json needs publicLongs and publicShorts");
  }
  return data;
}

export function ingredientLine(ingredient) {
  return [ingredient.amount, ingredient.item].filter(Boolean).join(" ");
}

export function stripTemperatures(text) {
  return String(text)
    .replace(/\d+°F \(\d+°C\)/g, "")
    .replace(/\d+°F \/ \d+°C/g, "");
}

export function compareRecipes(a, b) {
  if (a.datePublished !== b.datePublished) return b.datePublished.localeCompare(a.datePublished);
  const aGroup = a.collection || "";
  const bGroup = b.collection || "";
  if (aGroup !== bGroup) return aGroup.localeCompare(bGroup);
  const aOrder = a.seriesOrder ?? 0;
  const bOrder = b.seriesOrder ?? 0;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.title.localeCompare(b.title);
}

function fail(message) {
  throw new Error(message);
}

function assertKeys(object, allowed, where) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) fail(`${where} has unknown field "${key}"`);
  }
}

function walkStrings(value, fn) {
  if (typeof value === "string") fn(value);
  else if (Array.isArray(value)) value.forEach((item) => walkStrings(item, fn));
  else if (value && typeof value === "object") {
    for (const item of Object.values(value)) walkStrings(item, fn);
  }
}

function assertPublicCopy(value, where) {
  walkStrings(value, (text) => {
    const lower = text.toLowerCase();
    for (const phrase of BANNED_PHRASES) {
      if (lower.includes(phrase)) fail(`${where} contains the banned phrase "${phrase}"`);
    }
    for (const host of BANNED_HOSTS) {
      if (lower.includes(host)) fail(`${where} links or names ${host}`);
    }
    if (text.includes("/workspace/") || lower.includes("recipe_lock")) {
      fail(`${where} contains internal source material`);
    }
  });
}

function assertAllowedUrls(value, where) {
  walkStrings(value, (text) => {
    for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
      const raw = match[0].replace(/[),.;]+$/, "");
      let parsed;
      try {
        parsed = new URL(raw);
      } catch {
        fail(`${where} has an unparseable URL ${raw}`);
      }
      if (parsed.protocol !== "https:") fail(`${where} uses a non-HTTPS URL ${raw}`);
      if (!PUBLIC_HOSTS.has(parsed.hostname)) {
        fail(`${where} links to unexpected host ${parsed.hostname}`);
      }
    }
  });
}

export function assertTemperatureText(text, where) {
  const leftover = stripTemperatures(text);
  if (leftover.includes("°F") || leftover.includes("°C")) {
    fail(`${where} has a temperature that is not written as Fahrenheit then Celsius, like 400°F (200°C)`);
  }
}

function assertIso(value, where) {
  if (!ISO_DURATION.test(value)) fail(`${where} must be an ISO 8601 duration, got ${value}`);
}

function readJsonFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .sort()
    .map((name) => ({ name, data: JSON.parse(readFileSync(join(directory, name), "utf8")) }));
}

function normalizeVideo(video, where) {
  if (video == null) return null;
  if (typeof video !== "object") fail(`${where} video must be an object or null`);
  assertKeys(video, VIDEO_KEYS, where);
  for (const key of ["title", "uploadDate", "type", "description"]) {
    if (typeof video[key] !== "string" || !video[key].trim()) fail(`${where}.${key} is required`);
  }
  if (!DATE.test(video.uploadDate)) fail(`${where}.uploadDate must be YYYY-MM-DD`);
  if (video.type !== "short" && video.type !== "long") fail(`${where}.type must be "short" or "long"`);
  const id = video.id ?? null;
  const url = video.url ?? null;
  if (id == null || url == null) {
    if (id != null || url != null) fail(`${where} id and url must both be set, or both be null until the upload`);
    if (video.pendingReplacement) fail(`${where} cannot be marked pending replacement without a current video id`);
  } else {
    if (!VIDEO_ID.test(id)) fail(`${where}.id must be an 11-character YouTube id`);
    if (url !== `https://www.youtube.com/watch?v=${id}`) {
      fail(`${where}.url must be the YouTube watch URL for ${id}`);
    }
  }
  if (video.duration != null) assertIso(video.duration, `${where}.duration`);
  return {
    id,
    title: video.title,
    url,
    uploadDate: video.uploadDate,
    duration: video.duration ?? null,
    type: video.type,
    description: video.description,
    pendingReplacement: video.pendingReplacement === true,
  };
}

function normalizeNutrition(nutrition, where) {
  if (nutrition == null) return null;
  assertKeys(nutrition, NUTRITION_KEYS, where);
  for (const key of ["proteinLabel", "proteinContent", "caloriesLabel", "calorieContent", "scope", "caveat"]) {
    if (typeof nutrition[key] !== "string" || !nutrition[key].trim()) fail(`${where}.${key} is required`);
  }
  const protein = nutrition.proteinLabel.match(/^about (\d+) g protein$/);
  if (!protein) fail(`${where}.proteinLabel must look like "about 26 g protein"`);
  if (nutrition.proteinContent !== `${protein[1]} g`) {
    fail(`${where}.proteinContent must be the gram value from proteinLabel`);
  }
  const calories = nutrition.caloriesLabel.match(/^about (\d+) calories$/);
  if (!calories) fail(`${where}.caloriesLabel must look like "about 280 calories"`);
  if (nutrition.calorieContent !== `${calories[1]} calories`) {
    fail(`${where}.calorieContent must be the calorie value from caloriesLabel`);
  }
  if (!nutrition.caveat.includes("Nutrition estimate from USDA FoodData Central")) {
    fail(`${where}.caveat must call the figure a Nutrition estimate from USDA FoodData Central`);
  }
  if (nutrition.attribution != null && !nutrition.attribution.includes("USDA FoodData Central")) {
    fail(`${where}.attribution must name USDA FoodData Central`);
  }
  if (nutrition.sourceUrl != null && nutrition.sourceUrl !== "https://fdc.nal.usda.gov/") {
    fail(`${where}.sourceUrl must be https://fdc.nal.usda.gov/`);
  }
  if (nutrition.servings != null && (!Number.isInteger(nutrition.servings) || nutrition.servings < 1)) {
    fail(`${where}.servings must be a positive integer`);
  }
  if (!Array.isArray(nutrition.sources) || nutrition.sources.length === 0) {
    fail(`${where}.sources must list the USDA records`);
  }
  for (const source of nutrition.sources) {
    assertKeys(source, SOURCE_KEYS, `${where}.sources`);
    for (const key of SOURCE_KEYS) {
      if (typeof source[key] !== "string" || !source[key].trim()) fail(`${where} source ${key} is required`);
    }
    if (!/^\d+$/.test(source.fdcId)) fail(`${where} FDC id must be numeric`);
    const expected = `https://fdc.nal.usda.gov/fdc-app.html#/food-details/${source.fdcId}/nutrients`;
    if (source.url !== expected) fail(`${where} USDA URL does not match FDC ${source.fdcId}`);
  }
  return nutrition;
}

function assertImagePath(image, where, root) {
  if (typeof image !== "string" || !/^\/images\/[a-z0-9][a-z0-9.-]*\.jpg$/.test(image)) {
    fail(`${where} image must be a path like /images/dish.jpg`);
  }
  const imageFile = join(root, "assets", image.slice(1));
  if (!existsSync(imageFile)) fail(`${where} is missing ${imageFile}`);
}

function temperaturesIn(text) {
  return [...String(text).matchAll(/\d+°F \(\d+°C\)/g)].map((match) => match[0]);
}

function normalizeRecipe(raw, fileName, site, root) {
  assertKeys(raw, RECIPE_KEYS, fileName);
  const required = [
    "slug", "title", "description", "datePublished", "yield", "yieldCount",
    "totalTime", "totalLabel", "timeSummary", "tags", "category", "keywords",
    "ingredients", "steps", "image", "imageAlt",
  ];
  for (const key of required) {
    if (raw[key] == null || raw[key] === "") fail(`${fileName} is missing ${key}`);
  }
  if (raw.slug !== fileName.replace(/\.json$/, "")) fail(`${fileName} slug must match the file name`);
  if (!SLUG.test(raw.slug)) fail(`${fileName} slug must be lowercase words separated by hyphens`);
  if (!DATE.test(raw.datePublished)) fail(`${fileName} datePublished must be YYYY-MM-DD`);
  if (!Number.isInteger(raw.yieldCount) || raw.yieldCount < 1) fail(`${fileName} yieldCount must be a positive integer`);
  assertIso(raw.totalTime, `${fileName} totalTime`);
  if (Boolean(raw.prepTime) !== Boolean(raw.cookTime)) {
    fail(`${fileName} must set both prepTime and cookTime, or neither.`);
  }
  if (raw.prepTime) assertIso(raw.prepTime, `${fileName} prepTime`);
  if (raw.cookTime) assertIso(raw.cookTime, `${fileName} cookTime`);
  for (const label of ["prepLabel", "cookLabel", "totalLabel", "yieldLabel", "serving"]) {
    if (raw[label] != null && (typeof raw[label] !== "string" || !raw[label].trim())) {
      fail(`${fileName} ${label} must be a non-empty string when set`);
    }
  }

  const tagNames = new Set(site.tags.map((tag) => tag.name));
  if (!Array.isArray(raw.tags) || raw.tags.length === 0) fail(`${fileName} needs at least one tag`);
  for (const tag of raw.tags) {
    if (!tagNames.has(tag)) fail(`${fileName} has unknown tag "${tag}". Add it to site.json to create a category.`);
  }

  if (!Array.isArray(raw.keywords) || raw.keywords.length === 0) fail(`${fileName} needs keywords`);
  for (const keyword of raw.keywords) {
    if (typeof keyword !== "string" || !keyword.trim()) fail(`${fileName} has an empty keyword`);
    if (keyword.toLowerCase() === raw.category.toLowerCase()) {
      fail(`${fileName} keyword "${keyword}" repeats recipeCategory`);
    }
    if (raw.cuisine && keyword.toLowerCase() === raw.cuisine.toLowerCase()) {
      fail(`${fileName} keyword "${keyword}" repeats recipeCuisine`);
    }
  }

  if (!Array.isArray(raw.ingredients) || raw.ingredients.length === 0) fail(`${fileName} needs ingredients`);
  for (const ingredient of raw.ingredients) {
    assertKeys(ingredient, INGREDIENT_KEYS, `${fileName} ingredient`);
    if (typeof ingredient.amount !== "string") fail(`${fileName} ingredient amount must be a string`);
    if (typeof ingredient.item !== "string" || !ingredient.item.trim()) fail(`${fileName} ingredient item is required`);
    if (ingredient.note != null && typeof ingredient.note !== "string") fail(`${fileName} ingredient note must be a string`);
    if (ingredient.group != null && typeof ingredient.group !== "string") fail(`${fileName} ingredient group must be a string`);
  }
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) fail(`${fileName} needs steps`);
  raw.steps.forEach((step, index) => {
    if (typeof step !== "string" || !step.trim()) fail(`${fileName} step ${index + 1} is empty`);
    if (/^\s*(step\s*)?\d+[\).\s]/i.test(step)) fail(`${fileName} step ${index + 1} should not start with a step number`);
  });
  const notes = raw.notes ?? [];
  if (!Array.isArray(notes)) fail(`${fileName} notes must be an array`);
  notes.forEach((note, index) => {
    if (typeof note !== "string" || !note.trim()) fail(`${fileName} note ${index + 1} is empty`);
  });

  const temperatures = raw.temperatures ?? [];
  if (!Array.isArray(temperatures)) fail(`${fileName} temperatures must be an array`);
  for (const temperature of temperatures) {
    if (!TEMPERATURE.test(temperature)) {
      fail(`${fileName} temperature "${temperature}" must look like 400°F (200°C)`);
    }
  }
  const prose = [raw.timeSummary, raw.description, ...raw.steps, ...notes].join("\n");
  for (const found of temperaturesIn(prose)) {
    if (!temperatures.includes(found)) fail(`${fileName} uses ${found} but does not list it in temperatures`);
  }
  assertTemperatureText(prose, fileName);
  assertImagePath(raw.image, fileName, root);

  if (raw.video === undefined) fail(`${fileName} must include video, or null when there is no upload yet`);
  const video = normalizeVideo(raw.video, `${fileName} video`);
  if (Boolean(raw.collection) !== (raw.seriesOrder != null)) {
    fail(`${fileName} collection and seriesOrder must be set together`);
  }
  if (raw.seriesOrder != null && (!Number.isInteger(raw.seriesOrder) || raw.seriesOrder < 1)) {
    fail(`${fileName} seriesOrder must be a positive integer`);
  }

  assertPublicCopy(raw, fileName);
  assertAllowedUrls(raw, fileName);

  return {
    ...raw,
    yieldLabel: raw.yieldLabel || raw.yield,
    serving: raw.serving ?? null,
    temperatures,
    notes,
    cuisine: raw.cuisine ?? null,
    prepTime: raw.prepTime ?? null,
    prepLabel: raw.prepLabel ?? null,
    cookTime: raw.cookTime ?? null,
    cookLabel: raw.cookLabel ?? null,
    collection: raw.collection ?? null,
    seriesOrder: raw.seriesOrder ?? null,
    photoCredit: raw.photoCredit ?? null,
    nutrition: normalizeNutrition(raw.nutrition, `${fileName} nutrition`),
    video,
    imageWidth: raw.imageWidth ?? site.imageWidth,
    imageHeight: raw.imageHeight ?? site.imageHeight,
  };
}

function normalizeCollection(raw, fileName, recipes, root) {
  assertKeys(raw, COLLECTION_KEYS, fileName);
  const required = [
    "slug", "title", "description", "datePublished", "image", "imageAlt", "video",
    "recipes", "proteinNote", "generalNote", "generalNoteUrl", "generalNoteLinkLabel", "photoCredits",
  ];
  for (const key of required) {
    if (raw[key] == null || raw[key] === "") fail(`${fileName} is missing ${key}`);
  }
  if (raw.slug !== fileName.replace(/\.json$/, "")) fail(`${fileName} slug must match the file name`);
  if (!SLUG.test(raw.slug)) fail(`${fileName} slug is invalid`);
  if (!DATE.test(raw.datePublished)) fail(`${fileName} datePublished must be YYYY-MM-DD`);
  const video = normalizeVideo(raw.video, `${fileName} video`);
  if (!video) fail(`${fileName} is missing video`);
  if (video.type !== "long") fail(`${fileName} is a multi-recipe video and should use video type "long"`);
  assertImagePath(raw.image, fileName, root);
  if (!Array.isArray(raw.recipes) || raw.recipes.length < 2) {
    fail(`${fileName} must list at least two recipe slugs`);
  }
  raw.recipes.forEach((slug, index) => {
    const recipe = recipes.find((item) => item.slug === slug);
    if (!recipe) fail(`${fileName} lists unknown recipe ${slug}`);
    if (recipe.collection !== raw.slug) fail(`${slug} must set collection to ${raw.slug}`);
    if (recipe.seriesOrder !== index + 1) fail(`${slug} seriesOrder must be ${index + 1} to match ${fileName}`);
    for (const key of ["id", "title", "url", "uploadDate", "type", "description", "pendingReplacement"]) {
      if (recipe.video?.[key] !== video[key]) fail(`${slug} video.${key} must match the collection`);
    }
  });
  const members = recipes.filter((recipe) => recipe.collection === raw.slug).map((recipe) => recipe.slug);
  for (const slug of members) {
    if (!raw.recipes.includes(slug)) fail(`${fileName} is missing recipe ${slug}`);
  }
  if (!Array.isArray(raw.photoCredits) || raw.photoCredits.length === 0) fail(`${fileName} needs photoCredits`);
  for (const credit of raw.photoCredits) {
    assertKeys(credit, PHOTO_CREDIT_KEYS, `${fileName} photoCredits`);
    for (const key of ["dish", "photographer", "url", "source"]) {
      if (typeof credit[key] !== "string" || !credit[key].trim()) fail(`${fileName} photo credit is missing ${key}`);
    }
  }
  if (raw.prepOrder != null) {
    if (!Array.isArray(raw.prepOrder) || raw.prepOrder.some((line) => typeof line !== "string" || !line.trim())) {
      fail(`${fileName} prepOrder must be an array of sentences`);
    }
  }
  if (raw.storageNotes != null) {
    if (!Array.isArray(raw.storageNotes) || raw.storageNotes.length === 0) fail(`${fileName} storageNotes must be a non-empty array`);
    for (const note of raw.storageNotes) {
      assertKeys(note, STORAGE_KEYS, `${fileName} storageNotes`);
      for (const key of ["title", "text", "source", "url"]) {
        if (typeof note[key] !== "string" || !note[key].trim()) fail(`${fileName} storage note is missing ${key}`);
      }
      if (note.also != null && typeof note.also !== "string") fail(`${fileName} storage note also must be a URL string`);
    }
  }
  if (raw.sortOrder != null && (!Number.isInteger(raw.sortOrder) || raw.sortOrder < 1)) {
    fail(`${fileName} sortOrder must be a positive integer`);
  }
  const prose = [
    raw.description,
    raw.proteinNote,
    raw.generalNote,
    raw.timeSummary || "",
    ...(raw.prepOrder ?? []),
    ...(raw.storageNotes ?? []).flatMap((note) => [note.title, note.text]),
  ].join("\n");
  assertPublicCopy(raw, fileName);
  assertAllowedUrls(raw, fileName);
  assertTemperatureText(prose, fileName);
  if (!raw.proteinNote.includes("USDA FoodData Central")) {
    fail(`${fileName} proteinNote must name USDA FoodData Central`);
  }
  return {
    ...raw,
    photoCredit: raw.photoCredit ?? null,
    timeSummary: raw.timeSummary ?? null,
    sortOrder: raw.sortOrder ?? 0,
    prepOrder: raw.prepOrder ?? null,
    storageNotes: raw.storageNotes ?? null,
    video,
  };
}

export function loadSite(root) {
  const site = JSON.parse(readFileSync(join(root, "site.json"), "utf8"));
  if (!site.name || !site.url || !site.channelUrl || !site.handle) {
    fail("site.json needs name, url, handle, and channelUrl");
  }
  let parsed;
  try {
    parsed = new URL(site.url);
  } catch {
    fail("site.json url must be an absolute URL");
  }
  if (parsed.protocol !== "https:") fail("site.json url must use https");
  if (parsed.search || parsed.hash) fail("site.json url must not include a query or hash");
  site.url = site.url.replace(/\/$/, "");
  site.base = parsed.pathname.replace(/\/$/, "");
  const githubHost = parsed.hostname === "github.io" || parsed.hostname.endsWith(".github.io");
  site.domain = githubHost ? "" : parsed.hostname;
  if (!site.tags?.length) fail("site.json needs tags");
  const slugs = new Set();
  for (const tag of site.tags) {
    if (!tag.name || !tag.description) fail("each tag needs a name and description");
    const slug = tagSlug(tag.name);
    if (slugs.has(slug)) fail(`tag slug collision for ${tag.name}`);
    slugs.add(slug);
  }
  assertPublicCopy(site, "site.json");
  return site;
}

export function loadAll(root) {
  const site = loadSite(root);
  const recipes = readJsonFiles(join(root, "recipes")).map(({ name, data }) =>
    normalizeRecipe(data, name, site, root),
  );
  const slugs = new Set();
  for (const recipe of recipes) {
    if (slugs.has(recipe.slug)) fail(`duplicate recipe slug ${recipe.slug}`);
    slugs.add(recipe.slug);
  }
  const byVideo = new Map();
  for (const recipe of recipes) {
    if (!recipe.video?.id) continue;
    const group = byVideo.get(recipe.video.id) ?? [];
    group.push(recipe);
    byVideo.set(recipe.video.id, group);
  }
  for (const [videoId, group] of byVideo) {
    if (group.length > 1) {
      const collection = group[0].collection;
      if (!collection || group.some((recipe) => recipe.collection !== collection)) {
        fail(`video ${videoId} is shared, so those recipes need the same collection`);
      }
    }
  }
  const collections = readJsonFiles(join(root, "collections")).map(({ name, data }) =>
    normalizeCollection(data, name, recipes, root),
  );
  for (const recipe of recipes) {
    if (recipe.collection && !collections.some((collection) => collection.slug === recipe.collection)) {
      fail(`${recipe.slug} points at missing collection ${recipe.collection}`);
    }
  }
  return {
    site,
    recipes: recipes.sort(compareRecipes),
    collections: collections.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title)),
  };
}
