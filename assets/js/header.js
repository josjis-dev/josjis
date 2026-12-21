
import {
    configReady,
    getConfig
} from "../../config/config-loader.js";

const HEADER_ID = "josjis-shared-header";
const HEADER_STYLE_ID = "josjis-shared-dropdown-style";
const HEADER_INIT_KEY = "__josjisSharedHeaderInitialized";
const SHARED_STYLE_ATTRIBUTE = "data-josjis-shared-layout";

const NAVIGATION = [
    { label: "Home", path: "/" },
    { label: "How to Buy", path: "/buy-jjs.html" },
    { label: "About", path: "/about.html" },
    {
        label: "Token",
        children: [
            { label: "Tokenomics", path: "/tokenomics.html" },
            { label: "Utility", path: "/utility.html" }
        ]
    },
    {
        label: "Ecosystem",
        children: [
            { label: "Ecosystem Overview", path: "/ecosystem.html" },
            { label: "Liquidity Center", path: "/liquidity/" },
            { label: "Community LP", path: "/community-lp.html" },
            { label: "Community Builders", path: "/community-builders.html" }
        ]
    },
    { label: "Dashboard", path: "/dashboard.html" },
    { label: "TxCard", path: "/txcard.html" },
    { label: "Member Area", path: "/member.html" },
    {
        label: "Community",
        children: [
            { label: "Donate", path: "/crypto-donations.html" },
            { label: "Roadmap", path: "/roadmap.html" },
            { label: "Contact", path: "/contact.html" }
        ]
    }
];

let headerRenderPromise = null;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function normalizeWebsiteURL(value) {
    let url;

    try {
        url = new URL(value);
    } catch {
        throw new Error("Invalid website URL in central configuration.");
    }

    if (!["https:", "http:"].includes(url.protocol)) {
        throw new Error("Unsupported website URL protocol.");
    }

    if (url.username || url.password) {
        throw new Error("Website URL must not contain credentials.");
    }

    url.search = "";
    url.hash = "";

    if (!url.pathname.endsWith("/")) {
        url.pathname += "/";
    }

    return url;
}

async function loadHeaderConfig() {
    await configReady;

    const config = getConfig();
    const appName = config?.app?.name;
    const websiteUrl = config?.app?.websiteUrl;

    if (
        typeof appName !== "string" ||
        !appName.trim() ||
        typeof websiteUrl !== "string" ||
        !websiteUrl.trim()
    ) {
        throw new Error("Required header configuration is missing.");
    }

    const baseURL = normalizeWebsiteURL(websiteUrl);

    return {
        appName: appName.trim(),
        websiteUrl: baseURL.href,
        sharedStyleURL: new URL(
            "assets/css/shared-layout.css",
            baseURL
        ).href
    };
}

function createPageURL(path, websiteUrl) {
    return new URL(
        String(path ?? "").replace(/^\/+/, ""),
        websiteUrl
    ).href;
}

function normalizePath(path) {
    if (!path || path === "/") {
        return "/";
    }

    const normalized = path.replace(/\/+$/, "");

    return normalized || "/";
}

async function loadSharedStyles(styleURL) {
    const existingStyle = document.querySelector(
        `link[${SHARED_STYLE_ATTRIBUTE}]`
    );

    if (existingStyle) {
        if (existingStyle.sheet) {
            return;
        }

        await new Promise((resolve, reject) => {
            existingStyle.addEventListener("load", resolve, { once: true });
            existingStyle.addEventListener(
                "error",
                () => reject(
                    new Error("Shared layout stylesheet failed to load.")
                ),
                { once: true }
            );
        });

        return;
    }

    const stylesheet = document.createElement("link");

    stylesheet.rel = "stylesheet";
    stylesheet.href = styleURL;
    stylesheet.setAttribute(SHARED_STYLE_ATTRIBUTE, "true");

    const loadingPromise = new Promise((resolve, reject) => {
        stylesheet.onload = resolve;

        stylesheet.onerror = () => {
            stylesheet.remove();
            reject(
                new Error("Unable to load shared layout stylesheet.")
            );
        };
    });

    document.head.appendChild(stylesheet);

    await loadingPromise;
}

function loadDropdownStyles() {
    if (document.getElementById(HEADER_STYLE_ID)) {
        return;
    }

    const style = document.createElement("style");

    style.id = HEADER_STYLE_ID;

    style.textContent = `
        #${HEADER_ID} .nav-dropdown {
            position: relative;
        }

        #${HEADER_ID} .nav-dropdown .dropdown-menu {
            display: none;
        }

        #${HEADER_ID} .nav-dropdown.open .dropdown-menu {
            display: block;
        }

        #${HEADER_ID} .dropdown-arrow {
            display: inline-block;
            font-size: 20px;
            margin-left: 5px;
            line-height: 1;
            transition: transform 0.25s ease;
        }

        #${HEADER_ID} .nav-dropdown.open .dropdown-arrow {
            transform: rotate(180deg);
        }

        #${HEADER_ID} .nav-dropdown.has-active > .dropdown-toggle {
            color: var(--josjis-primary, inherit);
        }
    `;

    document.head.appendChild(style);
}

function generateNavigationHTML(items, websiteUrl) {
    return items.map((item, index) => {
        if (item.path) {
            const url = createPageURL(item.path, websiteUrl);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page="${escapeHTML(item.path)}"
                >
                    ${escapeHTML(item.label)}
                </a>
            `;
        }

        if (!Array.isArray(item.children)) {
            return "";
        }

        const submenuId = `josjis-submenu-${index}`;

        const submenuHTML = item.children.map(child => {
            const url = createPageURL(child.path, websiteUrl);

            return `
                <a
                    href="${escapeHTML(url)}"
                    data-page="${escapeHTML(child.path)}"
                >
                    ${escapeHTML(child.label)}
                </a>
            `;
        }).join("");

        return `
            <div class="nav-dropdown">
                <button
                    class="dropdown-toggle"
                    type="button"
                    aria-expanded="false"
                    aria-controls="${submenuId}"
                >
                    ${escapeHTML(item.label)}
                    <span class="dropdown-arrow" aria-hidden="true">▾</span>
                </button>

                <div
                    class="dropdown-menu"
                    id="${submenuId}"
                >
                    ${submenuHTML}
                </div>
            </div>
        `;
    }).join("");
}

function generateHeaderHTML(config) {
    const homeURL = createPageURL("/", config.websiteUrl);

    return `
        <header class="site-header">
            <a
                href="${escapeHTML(homeURL)}"
                class="logo"
                aria-label="${escapeHTML(config.appName)} Home"
            >
                ${escapeHTML(config.appName)}
            </a>

            <button
                class="menu-toggle"
                id="josjis-menu-toggle"
                type="button"
                aria-label="Toggle navigation"
                aria-expanded="false"
                aria-controls="josjis-main-nav"
            >
                <span></span>
                <span></span>
                <span></span>
            </button>

            <nav
                id="josjis-main-nav"
                class="main-nav"
                aria-label="Main navigation"
            >
                ${generateNavigationHTML(
                    NAVIGATION,
                    config.websiteUrl
                )}
            </nav>
        </header>
    `;
}

function initializeActiveNavigation(header) {
    const currentPath = normalizePath(window.location.pathname);

    const navLinks = header.querySelectorAll(".main-nav a");

    navLinks.forEach(link => {
        const targetPath = normalizePath(link.dataset.page);

        if (targetPath !== currentPath) {
            return;
        }

        link.classList.add("active");
        link.setAttribute("aria-current", "page");

        const dropdown = link.closest(".nav-dropdown");

        if (dropdown) {
            dropdown.classList.add("has-active");
        }
    });
}

function initializeHeaderInteractions(header) {
    const menuToggle = header.querySelector(".menu-toggle");
    const mainNav = header.querySelector(".main-nav");
    const dropdowns = header.querySelectorAll(".nav-dropdown");
    const navLinks = header.querySelectorAll(".main-nav a");

    if (!menuToggle || !mainNav) {
        return;
    }

    function closeAllDropdowns() {
        dropdowns.forEach(dropdown => {
            dropdown.classList.remove("open");

            const button = dropdown.querySelector(".dropdown-toggle");

            if (button) {
                button.setAttribute("aria-expanded", "false");
            }
        });
    }

    function closeMainMenu() {
        mainNav.classList.remove("open");
        menuToggle.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");

        closeAllDropdowns();
    }

    menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");

        menuToggle.classList.toggle("active", isOpen);
        menuToggle.setAttribute("aria-expanded", String(isOpen));

        if (!isOpen) {
            closeAllDropdowns();
        }
    });

    dropdowns.forEach(dropdown => {
        const button = dropdown.querySelector(".dropdown-toggle");

        if (!button) {
            return;
        }

        button.addEventListener("click", () => {
            const isCurrentlyOpen = dropdown.classList.contains("open");

            closeAllDropdowns();

            if (!isCurrentlyOpen) {
                dropdown.classList.add("open");
                button.setAttribute("aria-expanded", "true");
            }
        });
    });

    navLinks.forEach(link => {
        link.addEventListener("click", closeMainMenu);
    });

    document.addEventListener("click", event => {
        if (!header.contains(event.target)) {
            closeAllDropdowns();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMainMenu();
        }
    });
}

export async function renderHeader(target = "body") {
    const existingHeader = document.getElementById(HEADER_ID);

    if (existingHeader) {
        return existingHeader.querySelector(".site-header");
    }

    if (headerRenderPromise) {
        return headerRenderPromise;
    }

    headerRenderPromise = (async () => {
        const container = typeof target === "string"
            ? document.querySelector(target)
            : target;

        if (!container || !container.appendChild) {
            throw new Error("Header target element was not found.");
        }

        const config = await loadHeaderConfig();

        await loadSharedStyles(config.sharedStyleURL);

        loadDropdownStyles();

        const existingAfterLoad = document.getElementById(HEADER_ID);

        if (existingAfterLoad) {
            return existingAfterLoad.querySelector(".site-header");
        }

        const wrapper = document.createElement("div");

        wrapper.id = HEADER_ID;
        wrapper.innerHTML = generateHeaderHTML(config);

        if (container === document.body) {
            container.insertBefore(wrapper, container.firstChild);
        } else {
            container.appendChild(wrapper);
        }

        const header = wrapper.querySelector(".site-header");

        initializeActiveNavigation(wrapper);
        initializeHeaderInteractions(wrapper);

        return header;
    })();

    try {
        return await headerRenderPromise;
    } finally {
        headerRenderPromise = null;
    }
}

async function initializeAutomaticHeader() {
    if (window[HEADER_INIT_KEY]) {
        return;
    }

    window[HEADER_INIT_KEY] = true;

    try {
        const target = document.querySelector("[data-josjis-header]");

        await renderHeader(target || "body");
    } catch (error) {
        window[HEADER_INIT_KEY] = false;

        console.error(
            "JosJis shared header initialization failed:",
            error
        );
    }
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAutomaticHeader,
        { once: true }
    );
} else {
    initializeAutomaticHeader();
}

export default renderHeader;
