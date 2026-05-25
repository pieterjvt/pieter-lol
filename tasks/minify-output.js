/* this script minfies and fingerprints html, css and js files */

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

import esbuild from "esbuild";
import fg from "fast-glob";
import { minify } from "html-minifier-terser";

import { directories } from "../eleventy.config.js";

const ROOT = path.join(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(ROOT, directories.eleventy.output).replaceAll("\\", "/");

const COMMENT = `Minified at: ${new Date().toISOString()}, source: https://github.com/pieterjvt/pieter.lol/`;

let totalBefore = 0;
let totalAfter = 0;

const manifest = {};

function bytes(n) {
    if (n < 1024) return `${n} B`;
    if (n < 1024 ** 2) return `${(n / 1024).toFixed(2)} KB`;
    return `${(n / 1024 ** 2).toFixed(2)} MB`;
}

function logFile(file, before, after) {
    const saved = before - after;
    const pct = before ? ((saved / before) * 100).toFixed(1) : "0.0";

    console.log(
        `  ${file}: ${bytes(before)} -> ${bytes(after)} (saved ${bytes(saved)}, ${pct}%)`
    );
}

function hashContent(content) {
    return crypto
        .createHash("sha256")
        .update(content)
        .digest("hex")
        .slice(0, 8);
}

function addComment(type, content) {
    let commentCode;

    switch(type) {
        case "js":
        case "css": {
            commentCode = `/* ${COMMENT.replace(/\/\*/g, '\\/\\*')} */`;
            break;
        }
        case "html": {
            commentCode = `<!-- ${COMMENT.replace(/\-\-\>/g, "\\-\\-\\>")} -->`;
            break;
        }
    }

    return `${commentCode}\n${content}`;
}

function normalizeSlashes(p) {
    return p.replaceAll("\\", "/");
}

function registerFingerprint(file, hash) {
    const ext = path.extname(file);
    const newPath = normalizeSlashes(path.join(
        path.dirname(file),
        `${path.basename(file, ext)}.${hash}${ext}`
    ));

    const relOld = normalizeSlashes(path.relative(OUTPUT_DIR, file));
    const relNew = normalizeSlashes(path.relative(OUTPUT_DIR, newPath));

    manifest[relOld] = relNew;
    manifest[`/${relOld}`] = `/${relNew}`;
    manifest[`./${relOld}`] = `./${relNew}`;

    return newPath;
}

async function minifyJs() {
    const files = await fg(`${OUTPUT_DIR}/**/*.js`);

    for (const file of files) {
        const src = await fs.readFile(file, "utf8");
        const before = Buffer.byteLength(src);

        let { code } = await esbuild.transform(src, {
            loader: "js",
            minify: true,
        });

        const hash = hashContent(code);
        const newPath = registerFingerprint(file, hash);

        if (COMMENT) code = addComment("js", code);

        await fs.writeFile(newPath, code);
        if (newPath !== file) await fs.unlink(file);

        const after = Buffer.byteLength(code);
        totalBefore += before;
        totalAfter += after;

        logFile(newPath, before, after);
    }
}

async function minifyCss() {
    const files = await fg(`${OUTPUT_DIR}/**/*.css`);

    for (const file of files) {
        const src = await fs.readFile(file, "utf8");
        const before = Buffer.byteLength(src);

        let { code } = await esbuild.transform(src, {
            loader: "css",
            minify: true,
        });

        const hash = hashContent(code);
        const newPath = registerFingerprint(file, hash);

        if (COMMENT) code = addComment("css", code);

        await fs.writeFile(newPath, code);
        if (newPath !== file) await fs.unlink(file);

        const after = Buffer.byteLength(code);
        totalBefore += before;
        totalAfter += after;

        logFile(newPath, before, after);
    }
}

async function minifyHtml() {
    const files = await fg(`${OUTPUT_DIR}/**/*.html`);

    for (const file of files) {
        const src = await fs.readFile(file, "utf8");
        const before = Buffer.byteLength(src);

        let result = await minify(src, {
            collapseWhitespace: true,
            removeComments: true,
            useShortDoctype: true,
            removeRedundantAttributes: true,
            removeEmptyAttributes: true,
            minifyCSS: true,
            minifyJS: true,
        });
        if (COMMENT) result = addComment("html", result);

        await fs.writeFile(file, result);

        const after = Buffer.byteLength(result);
        totalBefore += before;
        totalAfter += after;

        logFile(file, before, after);
    }
}

async function rewriteHtmlReferences() {
    const files = await fg(`${OUTPUT_DIR}/**/*.html`);

    for (const file of files) {
        let html = await fs.readFile(file, "utf8");

        const entries = Object.entries(manifest).sort(
            (a, b) => b[0].length - a[0].length
        );

        for (const [from, to] of entries) {
            html = html.replace(
                new RegExp(
                    `((?:src|href)=["'])${escapeRegex(from)}(["'])`,
                    "g"
                ),
                `$1${to}$2`
            );
        }

        await fs.writeFile(file, html);

        console.log(`  ${file}`);
    }
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function main() {
    console.log("minifying js");
    await minifyJs();

    console.log("\nminifying css");
    await minifyCss();

    console.log("\nminifying html");
    await minifyHtml();

    console.log("\nrewriting html references");
    await rewriteHtmlReferences();

    const saved = totalBefore - totalAfter;
    const pct = totalBefore
        ? ((saved / totalBefore) * 100).toFixed(1)
        : "0.0";

    console.log("\nsummary");
    console.log(
        `  ${bytes(totalBefore)} -> ${bytes(totalAfter)} (saved ${bytes(saved)}, ${pct}%)`
    );
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});