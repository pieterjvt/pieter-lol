const html = document.documentElement;
const body = document.body;

const navbar = document.querySelector(".navbar");
const content = document.querySelector(".content");
const footer = document.querySelector(".footer");

const navbarBrand = navbar.querySelector(".navbar-brand");
const cardContainer = document.querySelector(".card-container");
const footerYear = footer.querySelector(".footer-year");

const cards = document.querySelectorAll(".card");
let cardState = new Map();

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function loadTheme() {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = prefersDark ? "dark" : "light";

    html.setAttribute("data-bs-theme", theme);
}

function scrollToTop(e) {
    e.preventDefault();
    document.body.scrollTo({top: 0, behavior: "smooth"});
}

function handleScroll() {
    const top = body.scrollTop;
    const bodyHeight = body.scrollHeight;
    const windowHeight = window.innerHeight;

    // set navbar classes
    navbar.classList.toggle("fixed", top > 0);
    navbar.classList.toggle("shrink", top > windowHeight * 0.3);

    const maxScroll = bodyHeight - windowHeight;
    const scrollProgress = Math.round(Math.min(top / (maxScroll || 1), 1) * 100);

    // set scroll progress
    html.style.setProperty("--scroll-progress", `${scrollProgress}%`);
}

function cardHover(e) {
    const card = e.target.closest(".card");
    if (!card) return;
    card.addEventListener("mousemove", cardMove);
}

function cardMove(e) {
    const card = e.target.closest(".card");
    if (!card) return;
    const rect = card.getBoundingClientRect();

    const state = cardState.get(card);
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    state.tx = (px - 0.5) * 2;
    state.ty = (py - 0.5) * 2;
}

function cardReset(e) {
    const card = e.target.closest(".card");
    if (!card) return;

    card.removeEventListener("mousemove", cardHover);
    const state = cardState.get(card);

    state.tx = 0;
    state.ty = 0;
}

function rotateCards() {
    for (const card of cards) {
        const state = cardState.get(card);

        state.x += Math.round((state.tx - state.x) * 0.05 * 1000) / 1000;
        state.y += Math.round((state.ty - state.y) * 0.05 * 1000) / 1000;

        if (Math.abs(state.x) < 0.01) state.x = 0;
        if (Math.abs(state.y) < 0.01) state.y = 0;

        let rotateX = state.y * 10;
        let rotateY = -state.x * 10;

        rotateX = clamp(rotateX, -30, 30);
        rotateY = clamp(rotateY, -30, 30);

        card.style.transform = `
            perspective(1000px)
            rotateX(${rotateX}deg)
            rotateY(${rotateY}deg)
            translateZ(0)
        `;
    }

    requestAnimationFrame(rotateCards);
}

/* test */
function setYear(year) {
    footerYear.textContent = year;
    requestAnimationFrame(() => { footerYear.classList.add("year-set"); });
}

function init() {
    // set footer year
    const currentYear = new Date().getFullYear();
    setYear(currentYear);

    // https://stackoverflow.com/q/3885018
    // iOS fix for :active
    document.addEventListener("touchstart", () => { }, true);

    // // https://stackoverflow.com/a/57795495
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", loadTheme);
    // loadTheme();

    body.addEventListener("scroll", handleScroll);
    handleScroll();

    navbarBrand.addEventListener("click", scrollToTop);

    // (prefers-reduced-motion: no-preference) ?
    if (window.matchMedia("(hover: hover)").matches) {
        for (const card of cards) {
            cardState.set(card, { x: 0, y: 0, tx: 0, ty: 0 });

            card.addEventListener("mouseenter", cardHover);
            card.addEventListener("mouseleave", cardReset);
        }
        rotateCards();
    }
}

document.addEventListener("DOMContentLoaded", init);