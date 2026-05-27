import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { root, site } from "./util/site.js";
import { normalizeSlashes } from "./util/normalize.js";

const outputDir = normalizeSlashes(join(root, site.dir.output));

if (existsSync(outputDir)) {
    try {
        rmSync(outputDir, { recursive: true, force: true });

        console.log(`clean successful - deleted ${outputDir}`);
    } catch (err) {
        console.error(`clean failed - error occurred while deleting ${outputDir}:`, err.message);
        process.exit(1);
    }
} else {
    console.warn(`clean failed - ${outputDir} does not exist`);
}