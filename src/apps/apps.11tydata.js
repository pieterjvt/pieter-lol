/* this script defines the default settings for the apps */

import path from "path";

export default {
    layout: "app.njk",
    tags: ["app"],
    date: "Last Modified",

    overlayEnabled: true,
    setFavicon: true,

    permalink(data) {
        const { filePathStem } = data.page;
        const appsDir = data.site.dir.apps;
        
        // normalize app dir and remove leading slash
        const normalizedApps = "/" + data.site.dir.apps.replaceAll("\\", "/").replace(/^\/+/, "");
        const stem = filePathStem.replace(new RegExp(`^${normalizedApps}`), "");

        const isIndex = stem.endsWith("/index");
        return isIndex ? `${stem}.html` : `${stem}/index.html`;
    }
};