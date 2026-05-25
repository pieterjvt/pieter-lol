/* this script defines the default settings for the apps */

export default {
    layout: "app.njk",
    tags: ["app"],
    overlayEnabled: true,
    setFavicon: true,
    date: "Last Modified",

    // rewrite: .../app/index.html -> /app/, .../app/file.html -> /app/file/index.html
    permalink(data) {
        const stem = data.page.filePathStem.replace(/^\/apps/, "");
        const isIndex = stem.endsWith("/index");
        return isIndex ? `${stem}.html` : `${stem}/index.html`;
    }
};