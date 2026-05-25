import fs from "node:fs";
import { join } from "node:path";
import { directories } from "../eleventy.config.js";

const ROOT = join(import.meta.dirname, "..");
const OUTPUT_DIR = join(ROOT, directories.eleventy.output);

if (fs.existsSync(OUTPUT_DIR)) {
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
}
fs.mkdirSync(OUTPUT_DIR, { recursive: true });