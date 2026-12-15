// Copy the start/end images for the stretches the app shows into
// assets/stretches/, from free-exercise-db (public domain, Unlicense).
//
// Only stretches matching a test's related_muscles are copied, so re-run this
// after changing related_muscles in data/tests/mobility_tests.json:
//
//   npm run fetch:images
//
// Needs Node 18+. Existing files are skipped; pass --force to download again.

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "assets", "stretches");
const force = process.argv.includes("--force");

const readJSON = async (path) => JSON.parse(await readFile(join(ROOT, path), "utf8"));
const exists = (path) => stat(path).then(() => true, () => false);

const stretches = await readJSON("data/exercises/stretches.json");
const { tests } = await readJSON("data/tests/mobility_tests.json");
const muscles = new Set(tests.flatMap((t) => t.related_muscles ?? []));
const wanted = stretches.exercises.filter((e) => e.primaryMuscles.some((m) => muscles.has(m)));

let downloaded = 0;
let skipped = 0;
for (const exercise of wanted) {
  for (const image of exercise.images) {
    // Image paths come from the dataset; refuse anything that could escape OUT.
    if (!/^[\w-]+\/\d+\.jpg$/.test(image)) throw new Error(`Unexpected image path: ${image}`);
    const target = join(OUT, image);
    if (!force && (await exists(target))) {
      skipped += 1;
      continue;
    }
    const response = await fetch(stretches.image_base_url + image);
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) {
      throw new Error(`${image}: HTTP ${response.status} ${type}`);
    }
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(await response.arrayBuffer()));
    downloaded += 1;
  }
}
console.log(`${wanted.length} stretches: ${downloaded} images downloaded, ${skipped} already there.`);
