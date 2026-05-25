import { deleteSync } from "del";
import { join } from "node:path";
import { directories } from "../eleventy.config.js";

const ROOT = join(import.meta.dirname, "..");
const OUTPUT_DIR = join(ROOT, directories.eleventy.output).replaceAll("\\", "/");

deleteSync(`${OUTPUT_DIR}/*`, { dot: true, force: true });