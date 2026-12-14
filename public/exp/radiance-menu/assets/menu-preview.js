import setupSiteNavigation from "./SiteNavigation.js";

const closeMenu = setupSiteNavigation();
const links = [...document.querySelectorAll("#site-menu a")];

function markCurrentPage() {
    const selected = links.find(link => link.hash === location.hash) ?? links[0];
    for (const link of links) {
        if (link === selected) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
}

for (const link of links) {
    link.addEventListener("click", event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        closeMenu();
        document.querySelector(".header__menu").focus();
    });
}
addEventListener("hashchange", markCurrentPage);
markCurrentPage();
