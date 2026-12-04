import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { escapeHtml } from "./content.mjs";

export const BLOG_CATEGORIES = ["Recipes", "Nutrition", "Guides", "Lifestyle", "Ingredients"];
export const POSTS_PER_PAGE = 12;
export const MEDICAL_NOTE = "This article is general information, not medical advice. Talk to your doctor or a registered dietitian about your own needs.";
export const AFFILIATE_NOTE = "This post contains affiliate links. As an Amazon Associate I earn from qualifying purchases.";

const BANNED = [
  "our own recipe",
  "our version",
  "house recipe",
  "weight loss",
  "lose weight",
  "clinically proven",
  "allrecipes.com",
  "seriouseats.com",
  "bbcgoodfood.com",
  "bonappetit.com",
];

function fail(message) {
  throw new Error(message);
}

function unquote(value) {
  const text = String(value ?? "").trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1);
  }
  return text;
}

function parseBlock(lines, start, indent) {
  const obj = {};
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      i += 1;
      continue;
    }
    const currentIndent = line.match(/^ */)[0].length;
    if (currentIndent < indent) break;
    if (currentIndent !== indent) fail(`Blog front matter is indented unexpectedly: ${line}`);
    const match = line.slice(indent).match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
    if (!match) fail(`Blog front matter could not be read: ${line}`);
    const key = match[1];
    const rest = match[2].trim();
    if (rest === "") {
      const next = lines[i + 1] ?? "";
      if (next.slice(indent).trim().startsWith("- ")) {
        const items = [];
        i += 1;
        while (i < lines.length && lines[i].slice(indent).trim().startsWith("- ")) {
          const itemText = lines[i].slice(indent).replace(/^\s*-\s*/, "");
          const following = lines[i + 1] ?? "";
          const followingIndent = following.match(/^ */)[0].length;
          if (following.trim() && followingIndent > indent + 2 && !following.trim().startsWith("- ")) {
            const item = {};
            const first = itemText.match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
            if (!first) fail(`Blog list item needs a key: ${lines[i]}`);
            item[first[1]] = unquote(first[2]);
            i += 1;
            while (i < lines.length) {
              const child = lines[i];
              if (!child.trim()) {
                i += 1;
                continue;
              }
              const childIndent = child.match(/^ */)[0].length;
              if (childIndent <= indent + 2 || child.trim().startsWith("- ")) break;
              const childMatch = child.trim().match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
              if (!childMatch) fail(`Blog front matter could not be read: ${child}`);
              item[childMatch[1]] = unquote(childMatch[2]);
              i += 1;
            }
            items.push(item);
          } else {
            items.push(unquote(itemText));
            i += 1;
          }
        }
        obj[key] = items;
        continue;
      }
      const nested = parseBlock(lines, i + 1, indent + 2);
      obj[key] = nested.obj;
      i = nested.i;
      continue;
    }
    if (rest.startsWith("[") && rest.endsWith("]")) {
      obj[key] = rest.slice(1, -1).split(",").map((part) => unquote(part)).filter(Boolean);
    } else {
      obj[key] = unquote(rest);
    }
    i += 1;
  }
  return { obj, i };
}

export function parseFrontMatter(raw) {
  const text = raw.replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) fail("Blog post must start with --- front matter");
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) fail("Blog post front matter is missing the closing ---");
  const parsed = parseBlock(text.slice(4, end).split("\n"), 0, 0);
  return { data: parsed.obj, body: text.slice(end + 5).trim() };
}

export function isAffiliateUrl(url) {
  try {
    const host = new URL(url, "https://glp1recipe.com").hostname.toLowerCase();
    return host === "amzn.to" || /(^|\.)amazon\.[a-z.]+$/.test(host);
  } catch {
    return false;
  }
}

function renderInline(text, flags) {
  const pattern = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let html = "";
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    html += escapeHtml(text.slice(last, match.index));
    if (match[0].startsWith("!")) {
      html += `<img src="${escapeHtml(match[2])}" alt="${escapeHtml(match[1])}">`;
    } else if (match[3] !== undefined) {
      const url = match[4];
      const affiliate = isAffiliateUrl(url);
      if (affiliate) flags.affiliate = true;
      const external = /^https?:\/\//.test(url);
      const rel = affiliate
        ? ' rel="sponsored nofollow noopener"'
        : external
          ? ' rel="noopener noreferrer"'
          : "";
      const target = external ? ' target="_blank"' : "";
      const extra = external ? '<span class="sr-only"> (opens in a new tab)</span>' : "";
      html += `<a href="${escapeHtml(url)}"${rel}${target}>${escapeHtml(match[3])}${extra}</a>`;
    } else if (match[5] !== undefined) {
      html += `<strong>${escapeHtml(match[5])}</strong>`;
    } else {
      html += `<em>${escapeHtml(match[6])}</em>`;
    }
    last = match.index + match[0].length;
  }
  html += escapeHtml(text.slice(last));
  return html;
}

export function markdownToHtml(markdown) {
  const flags = { affiliate: false };
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  const isList = (line) => line.startsWith("- ") || /^\d+\.\s/.test(line);
  const isHeading = (line) => line.startsWith("#");
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(`<h3>${renderInline(line.slice(4), flags)}</h3>`);
      i += 1;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(`<h2>${renderInline(line.slice(3), flags)}</h2>`);
      i += 1;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push(`<h2>${renderInline(line.slice(2), flags)}</h2>`);
      i += 1;
      continue;
    }
    if (line.startsWith("- ")) {
      const items = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        items.push(`<li>${renderInline(lines[i].slice(2), flags)}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\d+\.\s/, ""), flags)}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join("")}</ol>`);
      continue;
    }
    const paragraph = [];
    while (i < lines.length && lines[i].trim() && !isHeading(lines[i]) && !isList(lines[i])) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${renderInline(paragraph.join(" "), flags)}</p>`);
  }
  return { html: blocks.join("\n"), affiliate: flags.affiliate };
}

function asArray(value) {
  if (value == null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

export function wordCount(markdown) {
  const plain = markdown
    .replace(/!\[([^\]]*)]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[#*_`>-]/g, " ");
  return plain.split(/\s+/).filter(Boolean).length;
}

function assertPublic(value, where) {
  const text = JSON.stringify(value).toLowerCase();
  for (const phrase of BANNED) {
    if (text.includes(phrase)) fail(`${where} contains "${phrase}"`);
  }
}

function linkItems(value, where) {
  return asArray(value).map((item, index) => {
    if (!item || typeof item !== "object") fail(`${where} item ${index + 1} must have name and url`);
    if (!item.name || !item.url) fail(`${where} item ${index + 1} needs name and url`);
    if (!/^https:\/\//.test(item.url)) fail(`${where} item ${index + 1} url must start with https://`);
    return { name: String(item.name), url: String(item.url), note: item.note ? String(item.note) : "" };
  });
}

function sourceItems(value, where) {
  return asArray(value).map((item, index) => {
    if (!item || typeof item !== "object") fail(`${where} source ${index + 1} must have title and url`);
    if (!item.title || !item.url) fail(`${where} source ${index + 1} needs title and url`);
    if (!/^https:\/\//.test(item.url)) fail(`${where} source ${index + 1} url must start with https://`);
    return { title: String(item.title), url: String(item.url) };
  });
}

function assertHero(data, fileName, root) {
  if (!data.hero) return;
  const hero = String(data.hero);
  if (hero.includes("..")) fail(`${fileName} hero path is invalid`);
  if (!data.heroAlt) fail(`${fileName} heroAlt is required when hero is set`);
  let file;
  if (hero.startsWith("/blog/images/")) {
    file = join(root, "content", "blog", "images", hero.slice("/blog/images/".length));
  } else if (hero.startsWith("/images/")) {
    file = join(root, "assets", hero.slice(1));
  } else {
    fail(`${fileName} hero must be under /blog/images/ or /images/`);
  }
  if (!existsSync(file)) fail(`${fileName} is missing ${file}`);
}

export function normalizePost(data, body, fileName, root, recipeSlugs) {
  const required = ["title", "slug", "date", "description", "category"];
  for (const key of required) {
    if (!data[key]) fail(`${fileName} is missing ${key}`);
  }
  if (data.slug !== fileName.replace(/\.md$/, "")) fail(`${fileName} slug must match the file name`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)) fail(`${fileName} slug must be lowercase words and hyphens`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) fail(`${fileName} date must be YYYY-MM-DD`);
  let time = "00:00";
  if (data.time != null && data.time !== "") {
    time = String(data.time);
    if (!/^\d{2}:\d{2}$/.test(time)) fail(`${fileName} time must be HH:MM`);
    const [hour, minute] = time.split(":").map(Number);
    if (hour > 23 || minute > 59) fail(`${fileName} time is not a real clock time`);
  }
  if (!BLOG_CATEGORIES.includes(data.category)) {
    fail(`${fileName} category must be one of: ${BLOG_CATEGORIES.join(", ")}`);
  }
  assertHero(data, fileName, root);
  const tags = asArray(data.tags).map(String);
  const youtube = asArray(data.youtube).map(String);
  for (const id of youtube) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) fail(`${fileName} has a YouTube id that is not 11 characters: ${id}`);
  }
  const recipes = asArray(data.recipes).map(String);
  for (const slug of recipes) {
    if (!recipeSlugs.has(slug)) fail(`${fileName} links to unknown recipe ${slug}`);
  }
  let recipe = null;
  if (data.recipe && typeof data.recipe === "object" && !Array.isArray(data.recipe)) {
    recipe = data.recipe;
    for (const key of ["title", "description", "yield", "totalTime", "totalLabel"]) {
      if (!recipe[key]) fail(`${fileName} embedded recipe is missing ${key}`);
    }
    recipe = {
      ...recipe,
      ingredients: asArray(recipe.ingredients),
      steps: asArray(recipe.steps).map(String),
    };
    if (recipe.ingredients.length === 0 || recipe.steps.length === 0) {
      fail(`${fileName} embedded recipe needs ingredients and steps`);
    }
  }
  const products = linkItems(data.products, `${fileName} products`);
  const tools = linkItems(data.tools, `${fileName} tools`);
  const healthSources = sourceItems(data.health_sources, `${fileName} health_sources`);
  if (healthSources.length === 0) fail(`${fileName} needs at least one health_sources entry`);
  const rendered = markdownToHtml(body);
  const affiliate = rendered.affiliate || products.length > 0 || tools.length > 0 || products.concat(tools).some((item) => isAffiliateUrl(item.url));
  const words = wordCount(body);
  assertPublic({ ...data, body }, fileName);
  return {
    title: String(data.title),
    slug: String(data.slug),
    date: String(data.date),
    time,
    description: String(data.description),
    category: String(data.category),
    tags,
    hero: data.hero ? String(data.hero) : "",
    heroAlt: data.heroAlt ? String(data.heroAlt) : "",
    heroCredit: data.heroCredit ? String(data.heroCredit) : "",
    youtube,
    recipes,
    recipe,
    products,
    tools,
    healthSources,
    html: rendered.html,
    affiliate,
    words,
    readingMinutes: Math.max(1, Math.round(words / 200)),
  };
}

export function loadPosts(root, recipeSlugs) {
  const dir = join(root, "content", "blog");
  if (!existsSync(dir)) return [];
  const posts = readdirSync(dir)
    .filter((name) => name.endsWith(".md") && !name.startsWith("_"))
    .sort()
    .map((name) => {
      const raw = readFileSync(join(dir, name), "utf8");
      const { data, body } = parseFrontMatter(raw);
      return normalizePost(data, body, name, root, recipeSlugs);
    });
  posts.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || a.title.localeCompare(b.title));
  const slugs = new Set();
  for (const post of posts) {
    if (slugs.has(post.slug)) fail(`duplicate blog slug ${post.slug}`);
    slugs.add(post.slug);
  }
  const today = pacificDate();
  return posts.filter((post) => post.date <= today);
}

export function pacificDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function paginate(posts, page, perPage = POSTS_PER_PAGE) {
  const pages = Math.max(1, Math.ceil(posts.length / perPage));
  const current = Math.min(Math.max(page, 1), pages);
  const start = (current - 1) * perPage;
  return { page: current, pages, posts: posts.slice(start, start + perPage) };
}

export function tagSlug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
