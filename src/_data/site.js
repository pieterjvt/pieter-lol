/* this script defines env variables in eleventy */

const isProduction = process.env.ELEVENTY_ENV === "production";
export default {
    isProduction: isProduction,
    url: isProduction ? process.env.PROD_SITE_URL : process.env.DEV_SITE_URL,

    umamiScriptUrl: process.env.UMAMI_SCRIPT_URL,
    umamiWebsiteId: process.env.UMAMI_WEBSITE_ID
};