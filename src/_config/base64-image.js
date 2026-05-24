/* this plugin adds the "imageToBase64" filter, which converts image paths to the full base64 encoded image data (uri). Required for the og-image card logo */

import { readFile } from "fs/promises";
import path from "path";

export default function pluginBase64Image(eleventyConfig) {
    eleventyConfig.addAsyncFilter("imageToBase64", async function (imagePath) {
        const fullPath = path.resolve(imagePath);
        const imageBuffer = await readFile(fullPath);
        const base64 = imageBuffer.toString("base64");
        const ext = path.extname(imagePath).slice(1).toLowerCase();

        const mimeTypes = {
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            png: "image/png",
            gif: "image/gif",
            webp: "image/webp",
            svg: "image/svg+xml",
            avif: "image/avif",
        };

        const mime = mimeTypes[ext] ?? "application/octet-stream";
        return `data:${mime};base64,${base64}`;
    });
}