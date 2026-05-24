import { execSync } from "child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { basename, join } from "path";

const APPS_DIR = "src/apps";

function run(cmd, cwd = ".") {
    execSync(cmd, { cwd, stdio: "inherit" });
}

function checkGit() {
    try {
        execSync("git --version", { stdio: "ignore" });
    } catch {
        console.error("git could not be found");
        process.exit(1);
    }
}

// read and parse 11tydata.json files of apps
function readAppData(appDir) {
    const name = basename(appDir);
    const dataFile = join(appDir, `${name}.11tydata.json`);
    if (!existsSync(dataFile)) {
        console.warn(`  ${name}: no 11tydata.json found, skipping`);
        return null;
    }
    try {
        return { dataFile, data: JSON.parse(readFileSync(dataFile, "utf8")) };
    } catch (err) {
        console.error(`  ${name}: couldn't parse 11tydata.json — ${err.message}`);
        return null;
    }
}

// write .gitignore, ignore everything but 11ty files
function writeGitignore(appDir) {
    const gitignorePath = join(appDir, ".gitignore");

    const content = `*
!*.11tydata.js
!*.11tydata.json
.gitignore
`;

    writeFileSync(gitignorePath, content, "utf8");
}

// git pull
function pull(appDir, branch) {
    console.log(`  pulling ${appDir}`);
    if (branch) {
        run(`git fetch origin`, appDir);
        run(`git checkout ${branch}`, appDir);
    }
    run(`git pull`, appDir);
}

// git clone
function clone(repo, branch, appDir) {
    console.log(`  cloning ${repo}`);
    rmSync(appDir, { recursive: true, force: true });
    const branchFlag = branch ? `--branch ${branch}` : "";
    run(`git clone --depth 1 ${branchFlag} ${repo} "${appDir}"`);
}

async function syncApp(appDir) {
    const name = basename(appDir);
    console.log(`\n  ${name}`);

    const result = readAppData(appDir);
    if (!result) return;

    const { dataFile, data } = result;

    if (!data.repo) {
        console.warn(`  no "repo" field, skipping`);
        return;
    }

    const { repo, branch } = data;
    const savedData = readFileSync(dataFile, "utf8");

    try {
        if (existsSync(join(appDir, ".git"))) {
            pull(appDir, branch);
        } else {
            clone(repo, branch, appDir);
        }
    } catch (err) {
        console.error(`  sync failed: ${err.message}`);
        return;
    }

    writeFileSync(dataFile, savedData, "utf8");
    writeGitignore(appDir);
}

async function main() {
    checkGit();

    const [, , targetApp] = process.argv;

    if (!existsSync(APPS_DIR)) {
        console.error(`${APPS_DIR} doesn't exist`);
        process.exit(1);
    }

    const entries = readdirSync(APPS_DIR, { withFileTypes: true });
    const appDirs = entries
        .filter((d) => d.isDirectory())
        .map((d) => join(APPS_DIR, d.name))
        .filter((dir) => !targetApp || basename(dir) === targetApp);

    if (appDirs.length === 0) {
        console.error(targetApp ? `no app named "${targetApp}"` : "no apps found");
        process.exit(1);
    }

    console.log(`syncing ${appDirs.length} app(s)`);
    for (const dir of appDirs) await syncApp(dir);
    console.log("\ndone.");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});