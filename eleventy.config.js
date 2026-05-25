import "dotenv/config";

import * as fs from "fs";
import path from "path";
import { hash } from "crypto";
import { deleteAsync } from "del";

import { HtmlBasePlugin } from "@11ty/eleventy";
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import EleventyPluginOgImage from 'eleventy-plugin-og-image';

import pluginAddHtmlHead from "./src/_config/add-html-head.js";
import pluginBase64Image from "./src/_config/base64-image.js";
import pluginGenFavicons from "./src/_config/gen-favicons.js";
import CustomOgImage from "./src/_config/custom-og-image.js";

import site from "./src/_data/site.js";

// TODO: remove hardcoded directories from templates
const eleventySettings = {
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",

    templateFormats: [
        "html",
        "njk",
        "md",
        "11ty.js"
    ],

    dir: {
        includes: "_includes",
        layouts: "_includes/layout",
        data: "_data",


        input: "src",
        output: "_site"
    }
};

// delete all files in output dir
async function cleanOutput() {
    const outputDir = eleventySettings?.dir?.output || "_site";

    const deleteOptions  = [
        `./${outputDir}/*`
    ];

    // don't delete vscode files (if development)
    if (!site.isProduction) {
        deleteOptions.push(
            `!./${outputDir}/.vscode`,
            `!./${outputDir}/.vscode/**`
        );
    }

    await deleteAsync(deleteOptions, { dot: true });
}

// convert an url-safe base64 hash to hex
function base64HashToHex(hash) {
    // replace urlsafe characters
    let base64 = hash
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    // restore padding
    while (base64.length % 4 !== 0) {
        base64 += "=";
    }
    
    const binary = atob(base64);

    // convert to hex
    return Array.from(binary, c =>
        c.charCodeAt(0).toString(16).padStart(2, "0")
    ).join("");
}

// main config function
export default async function (eleventyConfig) {
    // may help during development, but will remove old fingerprinted assets:
    // await cleanOutput();

    // this breaks image plugin (cache) and favicons plugin:
    // eleventyConfig.on("eleventy.beforeWatch", async () => { await cleanOutput(); });

    // add .env as a watch target during development
    if (!site.isProduction) eleventyConfig.addWatchTarget(".env");

    // process files in .gitignore
    eleventyConfig.setUseGitIgnore(false);

    // keep track of the apps
    const appPaths = new Set();

    eleventyConfig.addCollection("apps", (collectionApi) => {
        const items = collectionApi.getFilteredByTag("app");
        
        for (const item of items) {
            appPaths.add(item.inputPath);
        }

        return items;
    });

    // always set  date to last modified of file
    eleventyConfig.addGlobalData("eleventyComputed", {
        date: () => "git Last Modified"
    });

    // passthrough files
    eleventyConfig.addPassthroughCopy("src/assets");

    // TODO: add app-specific configuration
    eleventyConfig.addPassthroughCopy({ "src/apps": "./" }, {
        filter: (path) => ![
            ".11tydata.",
            ".git",
            "LICENSE"
        ].some((s) => path.includes(s)) && !path.endsWith(".html") && !path.endsWith(".md")
    });

    // custom plugins
    eleventyConfig.addPlugin(pluginBase64Image);
    eleventyConfig.addPlugin(pluginAddHtmlHead);
    eleventyConfig.addPlugin(pluginGenFavicons);
    
    // hack: this post-html plugin sets eleventy:ignore to images that should not be processed
    eleventyConfig.htmlTransformer.addPosthtmlPlugin(
        "html",
        (data) => (tree) => {
            const inputPath = data?.inputPath;
            if (!appPaths.has(inputPath)) return tree;

            tree.match({ tag: "img" }, (node) => {
                const src = node.attrs?.src;
                if (src) {
                    node.attrs["eleventy:ignore"] = "";
                }
                return node;
            });
            return tree;
        },
        { priority: 1 } // run before the image transform (priority: -1)
    );
    
    // plugins
    eleventyConfig.addPlugin(HtmlBasePlugin);
    eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
        formats: ["svg", "webp", "png"],
        urlPath: "/assets/img",
        hashLength: 43, // always 43 characters long: 32 (sha256) -> 44 (base64 encoded) -> 43 (stripped "=")
        // this reverses the processed id back to the sha256 hash, to keep consistency with other files
        filenameFormat: function (id, src, width, format, options) {
            // turn the base64 encoded hash to hex
            const hashHex = base64HashToHex(id);
            const truncated = hashHex.substring(0, 8);

            return `${truncated}.${width}.${format}`
        },
        transformOnRequest: false
    });
    eleventyConfig.addPlugin(EleventyPluginOgImage, {
        OgImage: CustomOgImage,
        satoriOptions: {
            fonts: [
                {
                    name: "Vera Mono",
                    data: fs.readFileSync("./src/_includes/og-image/BitstreamVera/VeraMono.ttf"),
                    weight: 400,
                    style: "normal",
                },
            ],
        },
        shortcodeOutput: async (ogImage) => await ogImage.outputUrl(),
        outputDir: "assets/img/social",
        previewMode: false
    });

    return eleventySettings;
}