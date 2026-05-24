/* this file defines a custom class for the eleventy-plugin-og-image, which allows overwriting width/height from the shortcode */

import EleventyPluginOgImage from "eleventy-plugin-og-image";
import { OgImage } from "eleventy-plugin-og-image/og-image";

export default class CustomOgImage extends OgImage {
    constructor(args) {
        super(args);

        this.options.satoriOptions = {
            ...this.options.satoriOptions,
            width: args.data?.width ?? this.options.satoriOptions.width,
            height: args.data?.height ?? this.options.satoriOptions.height,
        };
    }
}