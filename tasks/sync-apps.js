import { execSync } from "child_process";
import { existsSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "fs";
import { basename, join } from "path";

const APPS_DIR = "src/apps";

// checks if git exists and print version, returns true/false
function checkGit() {
    try {
        const stdout = execSync("git --version");
        const version = stdout.toString().trim().replace("git version ", "");
        console.log("git found, version:", version);
        
        return true;
    } catch (error) {
        if (error.code === "ENOENT" || error.message.includes("not found")) {
            console.error("git could not be found");
        } else {
            console.error("an error occurred while checking git:", error.message);
        }
        return false;
    }
}

// reads and parses the 11tydata.json file of an app
function readAppData(appName, appDir) {
    const dataFile = join(appDir, `${appName}.11tydata.json`);
    if (!existsSync(dataFile)) {
        console.warn(`  ${appName}: no 11tydata.json was found`);
        return null;
    }

    try {
        const content = readFileSync(dataFile, "utf8");
        const data = JSON.parse(content);

        return { dataFile, content, data: data };
    } catch (error) {
        console.error(`  ${appName}: an error occured while parsing data file:`, error.message);
        return null;
    }
}

// write .gitignore for an app
function writeGitIgnore(appName, appDir) {
    const path = join(appDir, ".gitignore");

    const content = `*
!${appName}.11tydata.json
.gitignore`;

    writeFileSync(path, content, "utf8");
}

function gitClone(repo, branch, appDir) {
    console.log(`  cloning ${repo}`);
    rmSync(appDir, { recursive: true, force: true });

    const branchFlag = branch ? `--branch ${branch}` : "";
    execSync(`git clone --depth 1 ${branchFlag} ${repo} "${appDir}"`);
}

async function syncApp(appDir) {
    const appName = basename(appDir);
    console.log(`\n  ${appName}`);
    const appData = readAppData(appName, appDir);
    if (!appData) return;
    const { dataFile, content, data } = appData;
    if (!data.repo) {
        console.warn(`  no "repo" field, skipping`);
        return;
    }
    const { repo, branch } = data;
    try {
        gitClone(repo, branch, appDir);
    } catch (error) {
        console.error(`  ${appName}: an error occured during cloning:`, error.message);
        return;
    }

    // restore each file's mtime to its last commit date
    try {
        const files = execSync(`git ls-files`, { cwd: appDir }).toString().trim().split("\n");
        for (const file of files) {
            const date = execSync(`git log -1 --format=%cI -- "${file}"`, { cwd: appDir })
                .toString().trim();
            if (!date) continue;
            const ts = new Date(date);
            utimesSync(join(appDir, file), ts, ts);
        }
    } catch (error) {
        console.error(`  ${appName}: an error occured while restoring file dates:`, error.message);
        return;
    }

    // remove .git
    rmSync(join(appDir, ".git"), { recursive: true, force: true });

    writeGitIgnore(appName, appDir);
    writeFileSync(dataFile, content, "utf8");
}

async function main() {
    const gitExists = checkGit();

    if (!gitExists) {
        process.exit(1);
    }

    const [, , targetApp] = process.argv;

    if (!existsSync(APPS_DIR)) {
        console.error(`${APPS_DIR} doesn't exist`);
        process.exit(1);
    }

    const appDirs = readdirSync(APPS_DIR, { withFileTypes: true })
        .filter((item) => item.isDirectory())
        .map((dir) => join(APPS_DIR, dir.name));
    
    let targets = targetApp ? appDirs.filter((dir) => basename(dir) === targetApp) : appDirs;
    if (targets.length === 0) {
        console.error(targetApp ? `no app named "${targetApp}"` : "no apps found");
        process.exit(1);
    }

    console.log(`syncing ${targets.length} app(s)`);
    for (const dir of targets) await syncApp(dir);
    console.log("\ndone");
}

await main();