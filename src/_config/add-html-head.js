/* this plugin adds a (paired) nunjucks shortcode to replace and/or add new head html tags, with provided head html */

import { parse } from "node-html-parser";

const options = {
    "comment": true,
    "headPath": "src/_includes/component/head.njk"
}

const afterSelectors = [
    "meta[charset='utf-8']",
    "meta[name='viewport']",
    "base"
]

// get lowest selector in head from given selectors
function lowestSelector(head, selectors, maxIndex = 5) {
    let bestElement = null;
    let bestIndex = -1;

    const headChildren = head.childNodes;

    for (const selector of selectors) {
        const elements = head.querySelectorAll(selector);

        for (const element of elements) {
            const index = headChildren.indexOf(element);

            if (index > bestIndex && index <= maxIndex) {
                bestIndex = index;
                bestElement = element;
            }
        }
    }

    return bestElement;
}

// extract title and meta selectors from given html
function getSelectors(html) {
    const root = parse(html);
    const selectors = [];

    for (const element of root.querySelectorAll("*")) {
        const tag = element.tagName.toLocaleLowerCase();

        if (tag === "title") {
            selectors.push("title");
        } else if (tag === "meta") {
            for (const attr of ["name", "property"]) {
                const value = element.getAttribute(attr);

                if (value) {
                    selectors.push(`${tag}[${attr}="${value}"]`);
                    break;
                }
            }
        }
    }

    return selectors;
}

// comment out elements
function commentElements(root, elements) {
    for (const element of elements) {
        const outer = element.outerHTML;
        const escaped = outer.replace(/--/g, "__");
        
        element.replaceWith(`<!-- replaced: ${escaped} -->`);
    }
}

// plugin function
export default function pluginAddHtmlHead(eleventyConfig) {
    eleventyConfig.addPairedNunjucksAsyncShortcode("addHtmlHead", async function(headHtml, content) {
        const root = parse(content, { comment: true });
        const head = root.querySelector("head");

        // return unmodified if head isn't found
        if (!head) return content;

        const context = this.ctx;
        const removeSelectors = getSelectors(headHtml);

        // remove elements
        for (const selector of removeSelectors) {
            const elements = head.querySelectorAll(selector);

            if (!elements) continue;

            if (options.comment) {
                commentElements(root, elements);
            } else {
                for (const element of elements) {
                    // remove the element
                    head.removeChild(element);
                }
            }
        }

        // get lowest selector, max 5 elements low
        const afterElement = lowestSelector(head, afterSelectors, 5);
        
        // insert html either after the found selector or as first child of the head
        if (afterElement) {
            afterElement.after(headHtml);
        } else {
            head.insertAdjacentHTML("beforeend", headHtml);
        }
        
        return root.toString();
    });
}