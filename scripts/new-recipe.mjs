import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const slug = process.argv[2];

if (!slug || slug === "--help") {
  console.log("Usage: node scripts/new-recipe.mjs <slug>");
  console.log("Creates recipes/<slug>.json from recipes/_template.json.");
  process.exit(slug ? 0 : 1);
}

if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  console.error("Slug must be lowercase words separated by hyphens.");
  process.exit(1);
}

const destination = join(root, "recipes", `${slug}.json`);
if (existsSync(destination)) {
  console.error(`${destination} already exists.`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
const template = readFileSync(join(root, "recipes", "_template.json"), "utf8");
const recipe = JSON.parse(template);
recipe.slug = slug;
recipe.datePublished = today;
recipe.image = `/images/${slug}.jpg`;
if (recipe.video) recipe.video.uploadDate = today;
writeFileSync(destination, `${JSON.stringify(recipe, null, 2)}\n`);
console.log(`Created recipes/${slug}.json`);
console.log("Next:");
console.log(`1. Fill in the ingredients, amounts, steps, times, temperatures, yield, and USDA estimate. Do not invent nutrition.`);
console.log(`2. Save the picture as assets/images/${slug}.jpg`);
console.log("3. Leave video.id and video.url null until the upload exists.");
console.log("4. Run: node scripts/build.mjs && node scripts/check.mjs");
