/* This script adds an overlay to a corner and redirects to the home page */

(function () {
    const logoHeight = "50px";
    const logoWidth = "50px";
    const logoUrl = "/";
    const logoImage = "/assets/img/logo.150.png";

    const data = document.currentScript.dataset;
    
    const corner = data?.corner || "right";
    const width = data?.width || "1000px";

    const logo = document.createElement("a");
    logo.id = "pieter-overlay-" + Math.random().toString(36).slice(2, 7);
    logo.title = "Home";
    logo.href = logoUrl;

    // styling
    logo.style.position = "fixed";
    logo.style.top = 0;
    logo.style[corner] = `max(0px, calc((100vw - ${width}) / 2))`;

    logo.style.height = logoHeight;
    logo.style.width = logoWidth;

    logo.style.margin = "10px";
    
    logo.style.opacity = 0.5;
    logo.style.cursor = "pointer";
    logo.style.background = `url("${logoImage}") center / contain no-repeat`;

    logo.style.transition = "transition: opacity 0.2s ease-out, transform 0.2s ease-out";
    logo.style.zIndex = 9999;
    
    let addHover = !window.matchMedia || window.matchMedia("(hover: hover)").matches;

    logo.addEventListener("mouseenter", () => {
        logo.style.transform = "scale(1.05)";
        logo.style.opacity = 1;
    });
    logo.addEventListener("mouseleave", () => {
        logo.style.transform = "scale(1)";
        logo.style.opacity = 0.5;
    });

    function appendLogo() {
        document.body.appendChild(logo);
    }

    if (document.body) {
        appendLogo();
    } else {
        document.addEventListener("DOMContentLoaded", appendLogo)
    }
})();