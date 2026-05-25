# Pieter.lol
![Website Preview](docs/banner.png)

## Features
- Auto-generated social meta tags and social images (OpenGraph, Twitter)
- Auto-generated favicons in different formats and sizes, plus a web manifest
- Image optimization to modern formats (webp, png, svg)
- HTML, CSS, and JS minification (on production builds)
- Asset fingerprinting (on production builds)
- Automatic app syncing from external Git repositories

## Structure
```
.
├── _site/                      # build output
├── src/
│   ├── _config/                # plugins/scripts
│   ├── _data/                  # site data
│   ├── _includes/
│   │   ├── component/          # page components
│   │   ├── layout/             # page layouts
│   │   └── og-image/           # og-image (plugin) files
│   ├── apps/                   # standalone apps (see below)
│   ├── assets/
│   ├── index.html
│   ├── privacy.md
│   ├── robots.njk
│   └── sitemap.njk
├── tasks/
│   ├── clean-output.js
│   ├── minify-output.js
│   └── sync-apps.js            # app syncing script
├── .env                        # environment variables
├── eleventy.config.js          # eleventy config
└── package.json
```

## Setup
**Requirements:** Node.js >= 18, npm, git
```bash
git clone https://github.com/pieterjvt/pieter.lol
cd pieter.lol
npm clean-install
```

### Environment variables
Create a `.env` file in the root:
```ini
PROD_SITE_URL=https://pieter.lol
DEV_SITE_URL=http://local.pieter.lol

UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js
UMAMI_WEBSITE_ID=70696574-6572-2077-6173-206865726521
```

### Eleventy modes
| Mode | Behavior |
|------|----------|
| `development` | Uses a placeholder analytics script; preserves `_site/.vscode` |
| `production` | Minifies output and applies asset fingerprinting post-build |

Set via `ELEVENTY_ENV=development` or `ELEVENTY_ENV=production`.

## Apps
Each directory under `src/apps/` is a standalone app and must contain a `<app>.11tydata.json` file describing the app. Some apps are synced from external repositories, while others are committed directly to this repo.

To add a new app, create a directory under `src/apps/` and add a `<dirname>.11tydata.json` file:
```json
{
    "title": "My App",
    "description": "Does something cool",
    "repo": "https://github.com/you/my-app",
    "branch": "main"
}
```
The `repo` field is optional:
* If repo is set, `npm run sync:apps` will clone or update the app into that directory.
* If repo is omitted, the app is managed directly in this repository and will not be synced.

## Usage
| Command | Description |
|---------|-------------|
| `npm run serve` | Dev server with live reload |
| `npm run build:dev` | Build in development mode |
| `npm run build:prod` | Build in production mode (minified) |
| `npm run sync:apps` | Clone all apps from their repos |
| `npm run sync:apps -- <name>` | Sync a single app by directory name |

Output goes to `_site/`.

## Credits
**Plugins**
* [eleventy-plugin-gen-favicons](https://github.com/NJAldwin/eleventy-plugin-gen-favicons) (Original favicon generator plugin)
* [eleventy-plugin-og-image](https://github.com/KiwiKilian/eleventy-plugin-og-image) (OpenGraph image generator plugin)

**Articles**
* [Create a sitemap for your Eleventy website](https://dev.to/loige/create-a-sitemap-for-your-eleventy-website-25h) (Sitemap/robots.txt)

**Tools**
* [Haikei](https://app.haikei.app/) (Background)

## License
This project is licensed under the [MIT License](LICENSE).