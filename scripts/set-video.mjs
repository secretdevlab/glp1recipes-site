import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeJson(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

const positional = [];
let date = null;
const args = process.argv.slice(2);
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--date") {
    date = args[index + 1];
    index += 1;
    if (!date || !DATE.test(date)) fail("--date must be YYYY-MM-DD");
  } else if (args[index] === "--help") {
    console.log("Usage: node scripts/set-video.mjs <slug> <videoId> [--date YYYY-MM-DD]");
    console.log("Fills in or replaces the YouTube id on a recipe, or on every recipe in a collection.");
    process.exit(0);
  } else {
    positional.push(args[index]);
  }
}

const [slug, videoId] = positional;
if (!slug || !videoId) fail("Usage: node scripts/set-video.mjs <slug> <videoId> [--date YYYY-MM-DD]");
if (!VIDEO_ID.test(videoId)) fail("videoId must be an 11-character YouTube id");

const recipePath = join(root, "recipes", `${slug}.json`);
const collectionPath = join(root, "collections", `${slug}.json`);
let collectionSlug = null;

if (existsFile(collectionPath)) {
  collectionSlug = slug;
} else if (existsFile(recipePath)) {
  const recipe = readJson(recipePath);
  collectionSlug = recipe.collection || null;
} else {
  fail(`No recipe or collection named ${slug}`);
}

function existsFile(path) {
  try {
    readFileSync(path);
    return true;
  } catch {
    return false;
  }
}

function apply(video) {
  if (!video || typeof video !== "object") {
    fail("That file has no video object to update. Add one before setting an id.");
  }
  video.id = videoId;
  video.url = `https://www.youtube.com/watch?v=${videoId}`;
  if (date) video.uploadDate = date;
  delete video.pendingReplacement;
}

const changed = [];

if (collectionSlug) {
  const path = join(root, "collections", `${collectionSlug}.json`);
  const collection = readJson(path);
  apply(collection.video);
  writeJson(path, collection);
  changed.push(`collections/${collectionSlug}.json`);
  for (const member of collection.recipes) {
    const memberPath = join(root, "recipes", `${member}.json`);
    const recipe = readJson(memberPath);
    apply(recipe.video);
    writeJson(memberPath, recipe);
    changed.push(`recipes/${member}.json`);
  }
} else {
  const recipe = readJson(recipePath);
  apply(recipe.video);
  writeJson(recipePath, recipe);
  changed.push(`recipes/${slug}.json`);
}

console.log(`Set video ${videoId} in:`);
for (const file of changed) console.log(`- ${file}`);
console.log("Run node scripts/build.mjs && node scripts/check.mjs, then commit the JSON files.");
