import { join } from "node:path";
import { normalizeSlashes } from "./normalize.js"

import { site } from "../../eleventy.config.js";

const root = normalizeSlashes(join(import.meta.dirname, "../../"));

export { root, site };