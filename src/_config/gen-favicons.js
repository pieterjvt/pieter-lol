/* this is a rewritten version of https://github.com/NJAldwin/eleventy-plugin-gen-favicons and fixes some problems */

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

import sharp from "sharp";
import toIco from "png-to-ico";

const files = {
    svg: "/favicon.svg",
    ico: "/favicon.ico",
    apple: "/apple-touch-icon.png",
    home: "/icon-192.png",
    splash: "/icon-512.png",
    manifest: "/manifest.webmanifest",
};

const sizes = {
    ico: [64, 32, 16],
    apple: 180,
    home: 192,
    splash: 512,
};

const cache = new Map();

const defaults = {
    outputDir: "./_site",
    appleIconBgColor: "white",
    appleIconPadding: 20,
    manifestData: {},
    generateManifest: true,
    skipCache: false,
};

async function hashFile(file) {
    const buf = await fsp.readFile(file);
    return crypto.createHash("sha256").update(buf).digest("hex");
}

async function resize(src, meta, size) {
    const opts = meta.density
        ? { density: (size / meta.width) * meta.density }
        : {};

    return sharp(src, opts)
        .resize(size, size)
        .png();
}

async function makeIco(src, meta) {
    const pngs = [];

    for (const size of sizes.ico) {
        const png = await resize(src, meta, size)
            .then((img) => img.ensureAlpha().toBuffer());

        pngs.push(png);
    }

    return toIco(pngs);
}

async function makeAppleIcon(src, meta, bg, padding) {
    return resize(
        src,
        meta,
        sizes.apple - padding * 2,
    ).then((img) =>
        img.flatten({ background: bg }) // flatten to allow background for transparent image
           .extend({
               top: padding,
               bottom: padding,
               left: padding,
               right: padding,
               background: bg,
           }).toBuffer(),
    );
}

export async function genFavicons(src, outDir, opts = {}) {
    const config = {
        ...defaults,
        ...opts,
    };

    const {
        appleIconBgColor,
        appleIconPadding,
        manifestData,
        generateManifest,
        skipCache,
    } = config;

    if (!fs.existsSync(outDir)) {
        await fsp.mkdir(outDir, { recursive: true });
    }

    const meta = await sharp(src).metadata();

    if (meta.width !== meta.height) {
        throw new Error("favicon source must be square");
    }

    if (
        appleIconPadding < 0 ||
        appleIconPadding * 2 >= sizes.apple
    ) {
        throw new Error("invalid apple icon padding");
    }

    const fileHash = await hashFile(src);
    const configHash = JSON.stringify(config);
    const cacheKey = `${src}|${outDir}`;
    const currentHash = `${fileHash}|${configHash}`;

    const prev = cache.get(cacheKey);
    const cachedHash = prev?.hash;

    const changed = skipCache || cachedHash !== currentHash;

    if (changed) {
        if (meta.format === "svg") {
            await fsp.copyFile(
                src,
                path.join(outDir, files.svg),
            );
        }

        const outputs = [
            [files.ico, makeIco(src, meta)],
            [
                files.apple,
                makeAppleIcon(
                    src,
                    meta,
                    appleIconBgColor,
                    appleIconPadding,
                ),
            ],
            [
                files.home,
                resize(src, meta, sizes.home).then((i) =>
                    i.toBuffer(),
                ),
            ],
            [
                files.splash,
                resize(src, meta, sizes.splash).then((i) =>
                    i.toBuffer(),
                ),
            ],
        ];

        for (const [file, promise] of outputs) {
            const buffer = await promise;
            await fsp.writeFile(
                path.join(outDir, file),
                buffer,
            );
        }

        if (generateManifest) {
            const manifest = {
                ...manifestData,
                icons: [
                    {
                        src: files.home,
                        type: "image/png",
                        sizes: `${sizes.home}x${sizes.home}`,
                    },
                    {
                        src: files.splash,
                        type: "image/png",
                        sizes: `${sizes.splash}x${sizes.splash}`,
                    },
                ],
            };

            await fsp.writeFile(
                path.join(outDir, files.manifest),
                JSON.stringify(manifest),
                "utf8",
            );
        }

        cache.set(cacheKey, {
            hash: currentHash,
        });
    }

    return {
        ...(meta.format === "svg" && {
            svg: files.svg,
        }),
        ...(generateManifest && {
            manifest: files.manifest,
        }),
        ico: files.ico,
        apple: files.apple,
        googleHome: files.home,
        googleLoading: files.splash,
    };
}

export default function pluginGenFavicons(eleventyConfig, opts = {}) {
    const config = {
        ...defaults,
        ...opts,
    };

    eleventyConfig.addAsyncShortcode(
        "favicons",
        async (src, shortcodeOpts = {}) => {
            const generated = await genFavicons(
                src,
                config.outputDir,
                {
                    ...config,
                    ...shortcodeOpts,
                },
            );

            let html = "";

            if (generated.svg) {
                html += `<link rel="icon" href="${generated.svg}" type="image/svg+xml">\n`;
            }

            html += `<link rel="icon" href="${generated.ico}" sizes="any">\n`;
            html += `<link rel="apple-touch-icon" href="${generated.apple}">\n`;

            if (generated.manifest) {
                html += `<link rel="manifest" href="${generated.manifest}">\n`;
            }

            return html.trim();
        },
    );
}