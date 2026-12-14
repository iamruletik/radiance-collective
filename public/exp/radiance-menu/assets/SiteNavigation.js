import setupSiteMenuMotion from "./SiteMenuMotion.js";
import { setupMenuHover } from "./SiteMenuSettings.js";

export default function setupSiteNavigation(scrollTo) {
    const button = document.querySelector(".header__menu");
    const menu = document.querySelector("#site-menu");
    const showMenu = setupSiteMenuMotion(button, menu);
    setupMenuHover();
    const isOpen = () => button.getAttribute("aria-expanded") === "true";
    const setMenu = open => {
        showMenu(open);
        button.setAttribute("aria-expanded", String(open));
        button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    const closeMenu = () => setMenu(false);

    button.addEventListener("click", () => setMenu(!isOpen()));
    document.addEventListener("click", event => {
        if (isOpen() && !event.target.closest(".site-menu, .header__menu")) closeMenu();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && isOpen()) {
            closeMenu();
            button.focus();
        }
    });

    if (!scrollTo) return closeMenu;
    for (const link of document.querySelectorAll("[data-story-link]")) {
        link.addEventListener("click", event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const target = document.getElementById(link.hash.slice(1));
            if (!target) return;
            event.preventDefault();
            closeMenu();
            scrollTo(target);
        });
    }
    return closeMenu;
}
