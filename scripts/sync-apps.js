import { rename, readdir, mkdtemp, rm, access, constants, readFile, writeFile } from "node:fs/promises";
import { execFile as execFileCallback } from 'node:child_process';
import { basename, relative, join, dirname, extname } from "node:path";
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';

import { root, site } from "./util/site.js";
import { normalizeSlashes } from "./util/normalize.js";

const inputDir = normalizeSlashes(join(root, site.dir.input));
const appsDir = normalizeSlashes(join(inputDir, site.dir.apps));

// make execFile async
const execFile = promisify(execFileCallback);

// file check helper
async function checkExists(path) {
    try {
        await access(path, constants.F_OK);
        return true;
    } catch {
        return false;
    }
}

// git helper
async function git(args, cwd) {
    const { stdout } = await execFile("git", args, { cwd: cwd });
    return stdout.toString().trim();
}

// write .gitignore for an app
async function writeGitignore(appName, appDir) {
    const path = join(appDir, ".gitignore");

    // ignore: everything but <app>.11tydata.json
    const content = `*
!${appName}.11tydata.json
.gitignore`;

    await writeFile(path, content, "utf8");
}

// moves file(s) to a created temp dir, and returns it
async function moveToTemp(appDir, files = null) {
    const tempDir = await mkdtemp(join(dirname(appDir), ".tmp-"));

    const appFiles = files ?? await readdir(appDir);
    for (const file of appFiles) {
        const oldPath = join(appDir, file);
        const newPath = join(tempDir, file);

        await rename(oldPath, newPath);
    }

    return tempDir;
}

// moves file(s) from a temp dir
async function moveFromTemp(tempDir, appDir, files = null) {
    const tempFiles = files ?? await readdir(tempDir);

    for (const file of tempFiles) {
        const oldPath = join(tempDir, file);
        const newPath = join(appDir, file);

        await rename(oldPath, newPath);
    }
}

// removes temp dir
async function removeTemp(tempDir) {
    await rm(tempDir, { recursive: true });
}

// reads and returns the <app>.11tydata.json file content
async function readAppData(appDir, appName) {
    const dataFile = join(appDir, `${appName}.11tydata.json`);
    const fileExists = await checkExists(dataFile);

    if (!fileExists) {
        throw new Error(`${dataFile} does not exist`);
    }

    const content = await readFile(dataFile, "utf-8");
    const data = JSON.parse(content);

    return { dataFile, data: data };
}

// reads only the length of the date check and returns if found
async function hasFrontMatterDate(filePath) {
    const check = "---\ndate:";
    const buffer = await readFile(filePath, {
        encoding: "utf8",
        length: check.length
    });

    return buffer.startsWith(check);
}

// prepends front matter date to file content
async function injectFrontMatterDate(filePath, isoDate) {
    const original = await readFile(filePath, "utf8");
    const updated = `---\ndate: ${isoDate}\n---\n${original}`;

    await writeFile(filePath, updated, "utf-8");
}

// git clone app
async function cloneApp(appDir, repo, branch) {
    const args = ["clone", "--depth", "1"];

    if (branch) {
        args.push("--branch", branch);
    }
    args.push(repo, appDir);

    await git(args);
}

// git pull app
async function pullApp(appDir) {
    await git(["pull"], appDir);
}

// git log, last modified date of a file
async function getLastModified(appDir, filePath) {
    // filePath is relative to appDir
    return await git(["log", "-1", "--format=%cI", "--", filePath], appDir)
}

// sync function
async function syncApp(appDir, clone = false) {
    const appName = basename(appDir);
    console.log(`[${appName}] syncing app`);

    // read data
    let appData;
    try {
        appData = await readAppData(appDir, appName);

        if (!appData) {
            console.warn(`[${appName}] skipping app - no data could be extracted`);
            return;
        }
    } catch (err) {
        console.error(`[${appName}] skipping app - failed to read app data:`, err.message);
        return;
    }

    // check if repo is set
    const { dataFile, data } = appData;
    if (!data?.repo) {
        console.warn(`[${appName}] skipping app - no "repo" field`);
        return;
    }

    const dataFilename = basename(dataFile);
    const { repo, branch } = data;

    // if git exists and not force cloning, try pulling
    const hasGit = await checkExists(join(appDir, ".git"))
    const doClone = clone || !hasGit;

    // move file(s) to temp dir
    let tempDir;
    try {
        // only move data file when pulling
        tempDir = await moveToTemp(appDir, doClone ? undefined : [dataFilename]);

        const tempRelative = relative(process.cwd(), tempDir);
        console.log(`[${appName}] moved ${doClone ? "files" : "data file"} to temp dir: ${tempRelative}`);
    } catch (err) {
        console.error(`[${appName}] skipping app - failed to move ${doClone ? "files" : "data file"} to temp dir:`, err.message);
        return;
    }

    // do clone/pull
    let gitSuccess = false;
    try {
        if (doClone) {
            await cloneApp(appDir, repo, branch);
        } else {
            await pullApp(appDir);
        }

        gitSuccess = true;
    } catch (err) {
        console.error(`[${appName}] skipping app - failed to ${doClone ? "clone" : "pull"}:`, err.message);
    }

    // move back files from temp dir
    if (!gitSuccess) {
        try {
            // try moving the file(s) back
            await moveFromTemp(tempDir, appDir, doClone ? null : [dataFilename]);

            // remove the temp dir
            await removeTemp(tempDir);
        } catch (err) {
            console.error(`[${appName}] error occured while restoring files:`, err.message);
        }

        return;
    } else {
        console.log(`[${appName}] app was ${doClone ? "cloned" : "pulled"} successfully`);
    }

    // all files are checked, even when pulling
    const htmlFiles = (await readdir(appDir))
        .filter((file) => extname(file).toLowerCase() === ".html")
    
    // inject front matter date in html files
    let dateSuccess = true;
    for (const file of htmlFiles) {
        const fullPath = join(appDir, file);

        try {
            const hasDate = await hasFrontMatterDate(fullPath);
            if (hasDate) continue;

            const date = await getLastModified(appDir, file);
            await injectFrontMatterDate(fullPath, date);
        } catch (err) {
            console.error(`[${appName}] skipping file - failed to write front matter date to ${fullPath}:`, err.message);
            dateSuccess = false;
        }
    }

    if (dateSuccess) {
        console.log(`[${appName}] front matter dates were injected successfully`);
    }

    try {
        // write the .gitignore
        await writeGitignore(appName, appDir);

        console.log(`[${appName}] .gitignore was written successfully`);
    } catch (err) {
        console.error(`[${appName}] skipping .gitignore - failed to write:`, err.message);
    }

    try {
        // move data file back
        await moveFromTemp(tempDir, appDir, [dataFilename]);

        // remove temp dir
        await removeTemp(tempDir, appDir);

        console.log(`[${appName}] moved data file back from temp dir successfully`);
    } catch (err) {
        console.error(`[${appName}] an error occured while moving data file back:`, err.message);
    }
}

// checks if git exists and returns version
async function checkGit() {
    try {
        const stdout = await git(["version"]);
        const version = stdout.replace("git version ", "");

        return version;
    } catch (err) {
        if (err.code === "ENOENT" || err.message.includes("not found")) {
            throw new Error("git was not found");
        }

        throw err;
    }
}

async function main() {
    try {
        const gitVersion = await checkGit();

        console.log(`git was found, version: ${gitVersion}`);
    } catch (err) {
        console.error("unable to start, error occured while checking git:", err.message);
        return;
    }

    const args = process.argv.slice(2);
    const force = args.includes("--force");
    const targetApp = args.find((arg) => !arg.startsWith("--"));

    const appsExist = await checkExists(appsDir);
    if (!appsExist) {
        console.error(`unable to start, apps dir does not exist: ${appsDir}`);
        return;
    }

    // all apps
    const entries = await readdir(appsDir, { withFileTypes: true });
    const appDirs = entries
        .filter((item) => item.isDirectory())
        .map((dir) => join(appsDir, dir.name));
    
    // filter if target app is provided
    const targets = targetApp
        ? appDirs.filter((dir) => basename(dir) === targetApp)
        : appDirs;

    if (targets.length === 0) {
        console.error(targetApp ? `no app named "${targetApp}"` : "no apps found");
        return;
    }

    console.log(`syncing ${targets.length} app(s)${force ? " (forced)" : ""}`);

    await Promise.all(
        targets.map((dir) => syncApp(dir, force))
    );

    console.log("\ndone");
}

await main();